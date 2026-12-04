const pool = require('../config/postgres');
const HttpError = require('../utils/HttpError');
const { mapear } = require('../utils/mapear');
const repo = require('../repositories/tarefas.repository');
const historico = require('./historico.service');
const gamificacao = require('./gamificacao.service');
const { COLUNAS_USUARIO, montarUsuario } = require('./auth.service');
const { Anotacao, ConfigQuadro } = require('../models/mongo');

const PROFUNDIDADE_MAXIMA = 3;
const CAMPOS_EDITAVEIS = ['titulo', 'descricao', 'prioridade', 'prazo'];

function montarTarefaComProgresso(linha) {
  const { totalSubtarefas, subtarefasConcluidas, percentualConcluido, ...tarefa } = mapear(linha);

  return {
    ...tarefa,
    etiquetas: tarefa.etiquetas || [],
    progresso: {
      totalSubtarefas,
      subtarefasConcluidas,
      percentual: percentualConcluido,
    },
  };
}

function montarNo(linha) {
  const { profundidade, ...dados } = mapear(linha);
  return { ...dados, profundidade, subtarefas: [] };
}

async function arquivarAutomaticas(usuarioId) {
  try {
    const config = await ConfigQuadro.findOne({ usuarioId }).select('diasParaArquivar').lean();
    const dias = config?.diasParaArquivar;

    if (!dias) return;

    const total = await repo.arquivarConcluidasAntigas(usuarioId, dias);

    if (total > 0) {
      console.log(`[arquivamento] ${total} tarefa(s) arquivada(s) automaticamente.`);
    }
  } catch (err) {
    console.error('[arquivamento] falha ao arquivar automaticamente:', err.message);
  }
}

async function listar(usuarioId, filtros) {
  if (!filtros.arquivadas) {
    await arquivarAutomaticas(usuarioId);
  }

  const linhas = await repo.listarPrincipais(usuarioId, filtros);
  return linhas.map(montarTarefaComProgresso);
}

async function detalhar(usuarioId, id) {
  const linha = await repo.buscarComDetalhes(usuarioId, id);
  if (!linha) throw new HttpError(404, 'Tarefa não encontrada.');

  const raiz = montarTarefaComProgresso(linha);
  raiz.subtarefas = [];

  const nos = new Map();
  for (const item of await repo.buscarArvore(usuarioId, id)) {
    nos.set(item.id, montarNo(item));
  }

  for (const [noId, no] of nos) {
    if (noId === id) continue;
    const pai = nos.get(no.tarefaPaiId);
    if (pai) pai.subtarefas.push(no);
  }

  raiz.subtarefas = nos.get(id)?.subtarefas || [];
  return raiz;
}

async function criar(usuarioId, dados) {
  const {
    titulo,
    descricao = null,
    prioridade = 'media',
    prazo = null,
    tarefaPaiId = null,
  } = dados;
  const etiquetaIds = [...new Set(dados.etiquetaIds || [])];

  const client = await pool.connect();
  let criadaId;

  try {
    await client.query('BEGIN');

    if (tarefaPaiId !== null) {
      const pai = await repo.buscarStatusPai(client, tarefaPaiId, usuarioId);
      if (!pai) throw new HttpError(404, 'Tarefa pai não encontrada.');
      if (pai.status === 'concluida') {
        throw new HttpError(409, 'Não é possível adicionar subtarefa a uma tarefa concluída.');
      }

      const profundidade = await repo.profundidadeDoPai(client, tarefaPaiId);
      if (profundidade >= PROFUNDIDADE_MAXIMA) {
        throw new HttpError(422, 'Profundidade máxima de subtarefas atingida (3 níveis).');
      }
    }

    const proxima = await repo.proximaPosicao(client, usuarioId, tarefaPaiId);
    const tarefa = await repo.inserir(client, {
      usuarioId,
      tarefaPaiId,
      titulo,
      descricao,
      prioridade,
      prazo,
      posicao: proxima,
    });

    if (etiquetaIds.length > 0) {
      await repo.vincularEtiquetas(client, tarefa.id, usuarioId, etiquetaIds);
    }

    await client.query('COMMIT');
    criadaId = tarefa.id;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await historico.registrar({
    usuarioId,
    tarefaId: criadaId,
    tipo: 'criou',
    statusNovo: 'a_fazer',
  });

  const linha = await repo.buscarComDetalhes(usuarioId, criadaId);
  return montarTarefaComProgresso(linha);
}

async function editar(usuarioId, id, dados) {
  const campos = {};
  for (const campo of CAMPOS_EDITAVEIS) {
    if (Object.prototype.hasOwnProperty.call(dados, campo)) campos[campo] = dados[campo];
  }

  const etiquetaIds = dados.etiquetaIds !== undefined ? [...new Set(dados.etiquetaIds)] : null;

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      'SELECT status FROM tarefas WHERE id = $1 AND usuario_id = $2 FOR UPDATE',
      [id, usuarioId]
    );
    const atual = rows[0];

    if (!atual) throw new HttpError(404, 'Tarefa não encontrada.');
    if (atual.status === 'concluida')
      throw new HttpError(409, 'Tarefa concluída não pode ser editada.');

    if (Object.keys(campos).length > 0) {
      await repo.atualizarCampos(client, id, usuarioId, campos);
    } else {
      await client.query(
        'UPDATE tarefas SET atualizado_em = now() WHERE id = $1 AND usuario_id = $2',
        [id, usuarioId]
      );
    }

    if (etiquetaIds !== null) {
      await repo.substituirEtiquetas(client, id, usuarioId, etiquetaIds);
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await historico.registrar({
    usuarioId,
    tarefaId: id,
    tipo: 'editou',
    detalhes: { campos: Object.keys(dados) },
  });

  const linha = await repo.buscarComDetalhes(usuarioId, id);
  return montarTarefaComProgresso(linha);
}

async function excluir(usuarioId, id) {
  const client = await pool.connect();
  let ids;

  try {
    await client.query('BEGIN');

    const arvore = await repo.listarIdsArvore(client, id, usuarioId);
    if (arvore.length === 0) throw new HttpError(404, 'Tarefa não encontrada.');

    ids = arvore.map((linha) => linha.id);
    await repo.excluir(client, id, usuarioId);

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  try {
    await Anotacao.deleteMany({ usuarioId, tarefaId: { $in: ids } });
  } catch (err) {
    console.error('[anotacoes] falha ao excluir anotações da tarefa:', err.message);
  }

  await historico.registrar({ usuarioId, tarefaId: id, tipo: 'excluiu' });
}

async function mover(usuarioId, id, { status, posicao }) {
  const client = await pool.connect();
  let statusAnterior;

  try {
    await client.query('BEGIN');

    const tarefa = await repo.buscarParaMover(client, id, usuarioId);
    if (!tarefa) throw new HttpError(404, 'Tarefa não encontrada.');
    if (tarefa.status === 'concluida')
      throw new HttpError(409, 'Tarefa concluída não pode ser movida.');

    statusAnterior = tarefa.status;

    const destino = await repo.listarIrmaos(client, usuarioId, tarefa.tarefa_pai_id, status, id);
    const indice = Math.min(posicao, destino.length);
    const ordem = destino.map((irmao) => irmao.id);
    ordem.splice(indice, 0, id);

    await repo.atualizarStatus(client, id, status);
    await repo.renumerarPosicoes(client, usuarioId, ordem);

    if (statusAnterior !== status) {
      const origem = await repo.listarIrmaos(
        client,
        usuarioId,
        tarefa.tarefa_pai_id,
        statusAnterior,
        id
      );
      await repo.renumerarPosicoes(
        client,
        usuarioId,
        origem.map((irmao) => irmao.id)
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await historico.registrar({
    usuarioId,
    tarefaId: id,
    tipo: 'moveu',
    statusAnterior,
    statusNovo: status,
  });

  const linha = await repo.buscarComDetalhes(usuarioId, id);
  return montarTarefaComProgresso(linha);
}

async function arquivar(usuarioId, id) {
  const atual = mapear(await repo.buscarParaArquivar(id, usuarioId));

  if (!atual) throw new HttpError(404, 'Tarefa não encontrada.');
  if (atual.status !== 'concluida') {
    throw new HttpError(409, 'Apenas tarefas concluídas podem ser arquivadas.');
  }
  if (atual.arquivadaEm) throw new HttpError(409, 'Tarefa já está arquivada.');

  const linha = await repo.arquivar(id, usuarioId);

  if (!linha) throw new HttpError(409, 'Não foi possível arquivar a tarefa.');

  await historico.registrar({ usuarioId, tarefaId: id, tipo: 'arquivou' });

  return montarTarefaComProgresso(await repo.buscarComDetalhes(usuarioId, id));
}

async function desarquivar(usuarioId, id) {
  const atual = mapear(await repo.buscarParaArquivar(id, usuarioId));

  if (!atual) throw new HttpError(404, 'Tarefa não encontrada.');
  if (!atual.arquivadaEm) throw new HttpError(409, 'Tarefa não está arquivada.');

  const linha = await repo.desarquivar(id, usuarioId);

  if (!linha) throw new HttpError(409, 'Não foi possível desarquivar a tarefa.');

  await historico.registrar({ usuarioId, tarefaId: id, tipo: 'desarquivou' });

  return montarTarefaComProgresso(await repo.buscarComDetalhes(usuarioId, id));
}

async function arquivarConcluidas(usuarioId) {
  const total = await repo.arquivarConcluidas(usuarioId);
  return { total };
}

async function concluir(usuarioId, tarefaId) {
  let resultado;

  try {
    const linha = await repo.concluirNoBanco(tarefaId, usuarioId);
    resultado = mapear(linha);
  } catch (err) {
    if (err.code === 'P0002') throw new HttpError(404, 'Tarefa não encontrada.');
    if (err.code === 'P0001') throw new HttpError(409, err.message);
    throw err;
  }

  const linhaTarefa = await repo.buscarComDetalhes(usuarioId, tarefaId);
  const tarefa = mapear(linhaTarefa);

  let conquistasDesbloqueadas = [];

  try {
    conquistasDesbloqueadas = await gamificacao.registrarConclusao({
      usuarioId,
      tarefa,
      resultado,
    });
  } catch (err) {
    console.error('[gamificacao] falha ao registrar no MongoDB:', err.message);
  }

  const { rows } = await pool.query(`SELECT ${COLUNAS_USUARIO} FROM usuarios WHERE id = $1`, [
    usuarioId,
  ]);
  const usuario = montarUsuario(mapear(rows[0]));

  return {
    tarefa: montarTarefaComProgresso(linhaTarefa),
    gamificacao: {
      xpGanho: resultado.xpGanho,
      xpTotal: usuario.xpTotal,
      nivelAnterior: resultado.nivelAnterior,
      nivelAtual: usuario.nivel,
      streakAtual: usuario.streakAtual,
      conquistasDesbloqueadas,
    },
  };
}

module.exports = {
  listar,
  detalhar,
  criar,
  editar,
  excluir,
  mover,
  arquivar,
  desarquivar,
  arquivarConcluidas,
  concluir,
};
