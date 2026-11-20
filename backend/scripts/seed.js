const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const pool = require('../src/config/postgres');
const { conectarMongo } = require('../src/config/mongo');
const {
  AtividadeTarefa,
  EventoGamificacao,
  PerfilGamificacao,
  Anotacao,
  ConfigQuadro,
  semearConquistas,
} = require('../src/models/mongo');
const gamificacao = require('../src/services/gamificacao.service');
const { mapear } = require('../src/utils/mapear');

const EMAIL = 'teste@exemplo.com';
const SENHA = 'Senha@123';
const NOME = 'Usuário Demo';
const DIA = 24 * 60 * 60 * 1000;

async function obterUsuario() {
  const hash = await bcrypt.hash(SENHA, 10);
  const { rows } = await pool.query('SELECT id FROM usuarios WHERE lower(email) = lower($1)', [
    EMAIL,
  ]);

  let usuarioId;

  if (rows[0]) {
    usuarioId = rows[0].id;
    await pool.query(
      `UPDATE usuarios
       SET nome = $2, senha_hash = $3, xp_total = 0, nivel = 1, streak_atual = 0,
           melhor_streak = 0, ultimo_dia_ativo = NULL, atualizado_em = now()
       WHERE id = $1`,
      [usuarioId, NOME, hash]
    );
  } else {
    const { rows: criados } = await pool.query(
      'INSERT INTO usuarios (nome, email, senha_hash) VALUES ($1, lower($2), $3) RETURNING id',
      [NOME, EMAIL, hash]
    );
    usuarioId = criados[0].id;
  }

  return usuarioId;
}

async function limparUsuario(usuarioId) {
  await pool.query('DELETE FROM tarefas WHERE usuario_id = $1', [usuarioId]);
  await pool.query('DELETE FROM etiquetas WHERE usuario_id = $1', [usuarioId]);

  await Promise.all([
    AtividadeTarefa.deleteMany({ usuarioId }),
    EventoGamificacao.deleteMany({ usuarioId }),
    PerfilGamificacao.deleteMany({ usuarioId }),
    Anotacao.deleteMany({ usuarioId }),
    ConfigQuadro.deleteMany({ usuarioId }),
  ]);
}

async function criarEtiquetas(usuarioId) {
  const etiquetas = {};

  for (const [nome, cor] of [
    ['Faculdade', '#6366F1'],
    ['Trabalho', '#F59E0B'],
    ['Pessoal', '#10B981'],
  ]) {
    const { rows } = await pool.query(
      'INSERT INTO etiquetas (usuario_id, nome, cor) VALUES ($1, $2, $3) RETURNING id',
      [usuarioId, nome, cor]
    );
    etiquetas[nome] = rows[0].id;
  }

  return etiquetas;
}

async function criarTarefa(usuarioId, dados) {
  const { rows } = await pool.query(
    `INSERT INTO tarefas (usuario_id, tarefa_pai_id, titulo, descricao, prioridade, status, posicao, prazo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      usuarioId,
      dados.tarefaPaiId ?? null,
      dados.titulo,
      dados.descricao ?? null,
      dados.prioridade ?? 'media',
      dados.status ?? 'a_fazer',
      dados.posicao ?? 0,
      dados.prazo ?? null,
    ]
  );

  if (dados.etiquetas?.length) {
    await pool.query(
      'INSERT INTO tarefa_etiqueta (tarefa_id, etiqueta_id) SELECT $1, unnest($2::int[])',
      [rows[0].id, dados.etiquetas]
    );
  }

  return rows[0];
}

async function criarAtividade(usuarioId, tarefaId, tipo, dados = {}) {
  await AtividadeTarefa.create({
    usuarioId,
    tarefaId,
    tipo,
    criadoEm: dados.criadoEm ?? new Date(),
    ...dados,
  });
}

async function concluir(usuarioId, tarefaId, dataAlvo, datasConquistas) {
  const { rows } = await pool.query('SELECT * FROM concluir_tarefa($1, $2)', [tarefaId, usuarioId]);
  const resultado = mapear(rows[0]);

  const { rows: atuais } = await pool.query('SELECT * FROM tarefas WHERE id = $1', [tarefaId]);
  const tarefa = mapear(atuais[0]);

  const desbloqueadas = await gamificacao.registrarConclusao({ usuarioId, tarefa, resultado });

  for (const conquista of desbloqueadas) {
    if (!datasConquistas[conquista.codigo]) {
      datasConquistas[conquista.codigo] = dataAlvo;
    }
  }

  await pool.query('UPDATE tarefas SET concluida_em = $2 WHERE id = $1', [tarefaId, dataAlvo]);
  await EventoGamificacao.updateMany({ usuarioId, tarefaId }, { $set: { criadoEm: dataAlvo } });
  await AtividadeTarefa.updateMany(
    { usuarioId, tarefaId, tipo: 'concluiu' },
    { $set: { criadoEm: dataAlvo } }
  );

  return resultado;
}

async function ajustarStreak(usuarioId, streak) {
  await pool.query(
    'UPDATE usuarios SET ultimo_dia_ativo = CURRENT_DATE - 1, streak_atual = $2 WHERE id = $1',
    [usuarioId, streak]
  );
}

async function main() {
  await pool.query('SELECT 1');
  await conectarMongo();
  await semearConquistas();

  const usuarioId = await obterUsuario();
  await limparUsuario(usuarioId);
  const etiquetas = await criarEtiquetas(usuarioId);

  const agora = new Date();
  const data3 = new Date(agora.getTime() - 3 * DIA);
  const data2 = new Date(agora.getTime() - 2 * DIA);
  const data1 = new Date(agora.getTime() - 1 * DIA);
  const data0 = new Date(agora.getTime());
  const prazo1 = new Date(agora.getTime() + 1 * DIA);
  const prazo2 = new Date(agora.getTime() + 2 * DIA);
  const prazo5 = new Date(agora.getTime() + 5 * DIA);
  const prazoAtrasado = new Date(agora.getTime() - 1 * DIA);

  const projeto = await criarTarefa(usuarioId, {
    titulo: 'Entregar projeto de Web 2',
    descricao: 'Entrega final da disciplina de Programação Web 2 e Banco de Dados 2.',
    prioridade: 'alta',
    status: 'em_andamento',
    posicao: 0,
    prazo: prazo2,
    etiquetas: [etiquetas.Faculdade, etiquetas.Trabalho],
  });

  const modelar = await criarTarefa(usuarioId, {
    titulo: 'Modelar o banco',
    prioridade: 'media',
    tarefaPaiId: projeto.id,
    posicao: 0,
    etiquetas: [etiquetas.Trabalho],
  });

  const api = await criarTarefa(usuarioId, {
    titulo: 'Criar a API',
    prioridade: 'media',
    tarefaPaiId: projeto.id,
    posicao: 1,
    etiquetas: [etiquetas.Trabalho],
  });

  const front = await criarTarefa(usuarioId, {
    titulo: 'Montar o front-end',
    prioridade: 'media',
    status: 'em_andamento',
    tarefaPaiId: projeto.id,
    posicao: 0,
    etiquetas: [etiquetas.Trabalho],
  });

  const apresentacao = await criarTarefa(usuarioId, {
    titulo: 'Preparar a apresentação',
    prioridade: 'alta',
    tarefaPaiId: projeto.id,
    posicao: 2,
    etiquetas: [etiquetas.Faculdade],
  });

  const estudar = await criarTarefa(usuarioId, {
    titulo: 'Estudar para a prova de BD 2',
    prioridade: 'urgente',
    posicao: 0,
    prazo: prazo1,
    etiquetas: [etiquetas.Faculdade],
  });

  const normalizacao = await criarTarefa(usuarioId, {
    titulo: 'Revisar normalização',
    prioridade: 'media',
    tarefaPaiId: estudar.id,
    posicao: 0,
    etiquetas: [etiquetas.Faculdade],
  });

  const cte = await criarTarefa(usuarioId, {
    titulo: 'Fazer exercícios de CTE',
    prioridade: 'media',
    tarefaPaiId: estudar.id,
    posicao: 1,
    etiquetas: [etiquetas.Faculdade],
  });

  const portfolio = await criarTarefa(usuarioId, {
    titulo: 'Atualizar o portfólio',
    prioridade: 'media',
    posicao: 1,
    prazo: prazo5,
    etiquetas: [etiquetas.Pessoal],
  });

  const pullRequest = await criarTarefa(usuarioId, {
    titulo: 'Revisar o pull request do parceiro',
    prioridade: 'baixa',
    posicao: 2,
    prazo: prazoAtrasado,
    etiquetas: [etiquetas.Trabalho],
  });

  const docker = await criarTarefa(usuarioId, {
    titulo: 'Configurar o Docker',
    prioridade: 'media',
    posicao: 0,
    etiquetas: [etiquetas.Trabalho],
  });

  const login = await criarTarefa(usuarioId, {
    titulo: 'Criar as telas de login',
    prioridade: 'alta',
    posicao: 1,
    etiquetas: [etiquetas.Trabalho],
  });

  const quadro = await criarTarefa(usuarioId, {
    titulo: 'Implementar o quadro Kanban',
    prioridade: 'urgente',
    posicao: 2,
    etiquetas: [etiquetas.Trabalho],
  });

  const readme = await criarTarefa(usuarioId, {
    titulo: 'Escrever o README',
    prioridade: 'baixa',
    posicao: 3,
    etiquetas: [etiquetas.Trabalho, etiquetas.Faculdade],
  });

  const gamificacaoTarefa = await criarTarefa(usuarioId, {
    titulo: 'Implementar a gamificação',
    prioridade: 'alta',
    posicao: 4,
    etiquetas: [etiquetas.Trabalho],
  });

  const testes = await criarTarefa(usuarioId, {
    titulo: 'Testar as regras de XP',
    prioridade: 'media',
    posicao: 5,
    etiquetas: [etiquetas.Faculdade],
  });

  const revisao = await criarTarefa(usuarioId, {
    titulo: 'Revisar o código final',
    prioridade: 'alta',
    posicao: 6,
    etiquetas: [etiquetas.Trabalho],
  });

  const layout = await criarTarefa(usuarioId, {
    titulo: 'Ajustar o layout',
    prioridade: 'alta',
    posicao: 7,
    etiquetas: [etiquetas.Trabalho],
  });

  const grupos = [
    { data: data3, tarefas: [docker, login] },
    { data: data2, tarefas: [quadro, readme, modelar] },
    { data: data1, tarefas: [gamificacaoTarefa, api, testes] },
    { data: data0, tarefas: [revisao, layout] },
  ];

  const datasConquistas = {};
  let streak = 0;

  for (let indice = 0; indice < grupos.length; indice += 1) {
    if (indice > 0) await ajustarStreak(usuarioId, streak);

    for (const tarefa of grupos[indice].tarefas) {
      const resultado = await concluir(usuarioId, tarefa.id, grupos[indice].data, datasConquistas);
      streak = resultado.streakNovo;
    }
  }

  await criarAtividade(usuarioId, projeto.id, 'moveu', {
    statusAnterior: 'a_fazer',
    statusNovo: 'em_andamento',
    criadoEm: data1,
  });

  const { rows: todas } = await pool.query(
    'SELECT id, status, concluida_em FROM tarefas WHERE usuario_id = $1 ORDER BY id',
    [usuarioId]
  );

  for (const tarefa of todas) {
    const criadoEm = tarefa.concluida_em
      ? new Date(new Date(tarefa.concluida_em).getTime() - DIA)
      : new Date(agora.getTime() - 2 * DIA);

    await criarAtividade(usuarioId, tarefa.id, 'criou', {
      statusNovo: 'a_fazer',
      criadoEm,
    });
  }

  for (const tarefa of [
    modelar,
    api,
    front,
    apresentacao,
    normalizacao,
    cte,
    portfolio,
    pullRequest,
  ]) {
    await criarAtividade(usuarioId, tarefa.id, 'editou', {
      detalhes: { campos: ['descricao'] },
      criadoEm: new Date(agora.getTime() - 1 * DIA),
    });
  }

  const notaProjeto = await Anotacao.create({
    usuarioId,
    tarefaId: projeto.id,
    texto: 'Checklist da entrega final',
    checklist: [
      { texto: 'Modelar o banco', feito: true },
      { texto: 'Criar a API', feito: true },
      { texto: 'Montar o front-end', feito: false },
      { texto: 'Preparar a apresentação', feito: false },
    ],
    anexos: [{ nome: 'Enunciado', url: 'https://exemplo.com/enunciado.pdf', tipo: 'pdf' }],
  });
  await Anotacao.updateOne(
    { _id: notaProjeto._id },
    { $set: { criadoEm: data1, atualizadoEm: data1 } }
  );

  const notaEstudo = await Anotacao.create({
    usuarioId,
    tarefaId: estudar.id,
    texto: 'Revisar CTE e window functions antes da prova',
    checklist: [
      { texto: 'Ler o resumo de normalização', feito: false },
      { texto: 'Refazer a lista de exercícios', feito: false },
    ],
  });
  await Anotacao.updateOne(
    { _id: notaEstudo._id },
    { $set: { criadoEm: data0, atualizadoEm: data0 } }
  );

  const perfil = await PerfilGamificacao.findOne({ usuarioId });
  if (perfil) {
    for (const conquista of perfil.conquistas) {
      const data = datasConquistas[conquista.codigo];
      if (data) conquista.desbloqueadaEm = data;
    }
    await perfil.save();
  }

  await ConfigQuadro.findOneAndUpdate({ usuarioId }, {}, { upsert: true, returnDocument: 'after' });

  const { rows: usuario } = await pool.query(
    'SELECT nome, email, xp_total, nivel, streak_atual, melhor_streak FROM usuarios WHERE id = $1',
    [usuarioId]
  );
  const { rows: contagem } = await pool.query(
    `SELECT
       (SELECT count(*) FROM tarefas WHERE usuario_id = $1) AS tarefas,
       (SELECT count(*) FROM tarefas WHERE usuario_id = $1 AND status = 'concluida') AS concluidas,
       (SELECT count(*) FROM etiquetas WHERE usuario_id = $1) AS etiquetas`,
    [usuarioId]
  );

  console.log('Seed concluído:', usuario[0]);
  console.log('Contagens:', contagem[0]);
  console.log('Conquistas:', perfil?.conquistas.map((item) => item.codigo).join(', '));

  await pool.end();
  await mongoose.disconnect();
}

main().catch(async (erro) => {
  console.error('Falha no seed:', erro);
  try {
    await pool.end();
    await mongoose.disconnect();
  } catch {
    // ignora falha ao encerrar
  }
  process.exitCode = 1;
});
