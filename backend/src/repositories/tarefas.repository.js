const pool = require('../config/postgres');

const SELECT_COM_DETALHES = `
  SELECT t.*,
         p.total_subtarefas,
         p.subtarefas_concluidas,
         p.percentual_concluido,
         COALESCE(
           json_agg(json_build_object('id', e.id, 'nome', e.nome, 'cor', e.cor))
             FILTER (WHERE e.id IS NOT NULL),
           '[]'
         ) AS etiquetas
  FROM tarefas t
  JOIN v_progresso_tarefas p ON p.id = t.id
  LEFT JOIN tarefa_etiqueta te ON te.tarefa_id = t.id
  LEFT JOIN etiquetas e ON e.id = te.etiqueta_id
`;

const GROUP_COM_DETALHES = `
  GROUP BY t.id, p.total_subtarefas, p.subtarefas_concluidas, p.percentual_concluido
`;

async function listarPrincipais(usuarioId, filtros) {
  const condicoes = ['t.usuario_id = $1', 't.tarefa_pai_id IS NULL'];
  const valores = [usuarioId];

  condicoes.push(filtros.arquivadas ? 't.arquivada_em IS NOT NULL' : 't.arquivada_em IS NULL');

  if (filtros.status) {
    valores.push(filtros.status);
    condicoes.push(`t.status = $${valores.length}::status_tarefa`);
  }

  if (filtros.prioridade) {
    valores.push(filtros.prioridade);
    condicoes.push(`t.prioridade = $${valores.length}::prioridade_tarefa`);
  }

  if (filtros.etiquetaId) {
    valores.push(filtros.etiquetaId);
    condicoes.push(
      `EXISTS (SELECT 1 FROM tarefa_etiqueta x WHERE x.tarefa_id = t.id AND x.etiqueta_id = $${valores.length})`
    );
  }

  if (filtros.busca) {
    valores.push(filtros.busca);
    condicoes.push(`t.titulo ILIKE '%' || $${valores.length} || '%'`);
  }

  const { rows } = await pool.query(
    `${SELECT_COM_DETALHES}
     WHERE ${condicoes.join(' AND ')}
     ${GROUP_COM_DETALHES}
     ORDER BY t.posicao, t.id`,
    valores
  );

  return rows;
}

async function buscarComDetalhes(usuarioId, id) {
  const { rows } = await pool.query(
    `${SELECT_COM_DETALHES}
     WHERE t.usuario_id = $1 AND t.id = $2
     ${GROUP_COM_DETALHES}`,
    [usuarioId, id]
  );

  return rows[0];
}

async function buscarArvore(usuarioId, id) {
  const { rows } = await pool.query(
    `SELECT t.*, a.profundidade
     FROM fn_arvore_tarefa($1, $2) a
     JOIN tarefas t ON t.id = a.id
     ORDER BY a.caminho`,
    [id, usuarioId]
  );

  return rows;
}

async function buscarStatusPai(client, paiId, usuarioId) {
  const { rows } = await client.query(
    'SELECT status FROM tarefas WHERE id = $1 AND usuario_id = $2',
    [paiId, usuarioId]
  );

  return rows[0];
}

async function profundidadeDoPai(client, paiId) {
  const { rows } = await client.query(
    `WITH RECURSIVE ancestrais AS (
       SELECT id, tarefa_pai_id, 1 AS nivel FROM tarefas WHERE id = $1
       UNION ALL
       SELECT t.id, t.tarefa_pai_id, a.nivel + 1
       FROM tarefas t JOIN ancestrais a ON t.id = a.tarefa_pai_id
     )
     SELECT MAX(nivel) AS profundidade FROM ancestrais`,
    [paiId]
  );

  return rows[0].profundidade;
}

async function proximaPosicao(client, usuarioId, tarefaPaiId) {
  const { rows } = await client.query(
    `SELECT COALESCE(MAX(posicao), -1) + 1 AS proxima
     FROM tarefas
     WHERE usuario_id = $1 AND status = 'a_fazer' AND tarefa_pai_id IS NOT DISTINCT FROM $2::int`,
    [usuarioId, tarefaPaiId]
  );

  return rows[0].proxima;
}

async function inserir(client, dados) {
  const { rows } = await client.query(
    `INSERT INTO tarefas (usuario_id, tarefa_pai_id, titulo, descricao, prioridade, prazo, posicao)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      dados.usuarioId,
      dados.tarefaPaiId,
      dados.titulo,
      dados.descricao,
      dados.prioridade,
      dados.prazo,
      dados.posicao,
    ]
  );

  return rows[0];
}

async function vincularEtiquetas(client, tarefaId, usuarioId, etiquetaIds) {
  await client.query(
    `INSERT INTO tarefa_etiqueta (tarefa_id, etiqueta_id)
     SELECT $1::int, id FROM etiquetas WHERE usuario_id = $2 AND id = ANY($3::int[])`,
    [tarefaId, usuarioId, etiquetaIds]
  );
}

async function substituirEtiquetas(client, tarefaId, usuarioId, etiquetaIds) {
  await client.query('DELETE FROM tarefa_etiqueta WHERE tarefa_id = $1', [tarefaId]);
  if (etiquetaIds.length > 0) {
    await vincularEtiquetas(client, tarefaId, usuarioId, etiquetaIds);
  }
}

async function atualizarCampos(client, id, usuarioId, campos) {
  const colunas = [];
  const valores = [];

  for (const [coluna, valor] of Object.entries(campos)) {
    valores.push(valor);
    colunas.push(`${coluna} = $${valores.length}`);
  }

  valores.push(id, usuarioId);

  const { rows } = await client.query(
    `UPDATE tarefas
     SET ${colunas.join(', ')}
     WHERE id = $${valores.length - 1} AND usuario_id = $${valores.length}
     RETURNING *`,
    valores
  );

  return rows[0];
}

async function excluir(client, id, usuarioId) {
  const { rowCount } = await client.query('DELETE FROM tarefas WHERE id = $1 AND usuario_id = $2', [
    id,
    usuarioId,
  ]);

  return rowCount;
}

async function listarIdsArvore(client, id, usuarioId) {
  const { rows } = await client.query('SELECT id FROM fn_arvore_tarefa($1, $2)', [id, usuarioId]);
  return rows;
}

async function buscarParaMover(client, id, usuarioId) {
  const { rows } = await client.query(
    'SELECT id, status, tarefa_pai_id FROM tarefas WHERE id = $1 AND usuario_id = $2 FOR UPDATE',
    [id, usuarioId]
  );

  return rows[0];
}

async function listarIrmaos(client, usuarioId, tarefaPaiId, status, idExcluido) {
  const { rows } = await client.query(
    `SELECT id FROM tarefas
     WHERE usuario_id = $1 AND status = $2::status_tarefa
       AND tarefa_pai_id IS NOT DISTINCT FROM $3::int
       AND id <> $4
     ORDER BY posicao, id`,
    [usuarioId, status, tarefaPaiId, idExcluido]
  );

  return rows;
}

async function atualizarStatus(client, id, status) {
  await client.query('UPDATE tarefas SET status = $1::status_tarefa WHERE id = $2', [status, id]);
}

async function renumerarPosicoes(client, usuarioId, ids) {
  if (ids.length === 0) return;

  await client.query(
    `UPDATE tarefas t
     SET posicao = v.ord - 1
     FROM unnest($1::int[]) WITH ORDINALITY AS v(id, ord)
     WHERE t.id = v.id AND t.usuario_id = $2`,
    [ids, usuarioId]
  );
}

async function concluirNoBanco(tarefaId, usuarioId) {
  const { rows } = await pool.query('SELECT * FROM concluir_tarefa($1, $2)', [tarefaId, usuarioId]);
  return rows[0];
}

async function buscarParaArquivar(id, usuarioId) {
  const { rows } = await pool.query(
    'SELECT id, status, arquivada_em FROM tarefas WHERE id = $1 AND usuario_id = $2',
    [id, usuarioId]
  );

  return rows[0];
}

async function arquivar(id, usuarioId) {
  const { rows } = await pool.query(
    `UPDATE tarefas
     SET arquivada_em = now(), atualizado_em = now()
     WHERE id = $1 AND usuario_id = $2 AND status = 'concluida' AND arquivada_em IS NULL
     RETURNING *`,
    [id, usuarioId]
  );

  return rows[0];
}

async function desarquivar(id, usuarioId) {
  const { rows } = await pool.query(
    `UPDATE tarefas
     SET arquivada_em = NULL, atualizado_em = now()
     WHERE id = $1 AND usuario_id = $2 AND arquivada_em IS NOT NULL
     RETURNING *`,
    [id, usuarioId]
  );

  return rows[0];
}

async function arquivarConcluidas(usuarioId) {
  const { rowCount } = await pool.query(
    `UPDATE tarefas
     SET arquivada_em = now(), atualizado_em = now()
     WHERE usuario_id = $1 AND status = 'concluida' AND arquivada_em IS NULL`,
    [usuarioId]
  );

  return rowCount;
}

async function arquivarConcluidasAntigas(usuarioId, dias) {
  const { rowCount } = await pool.query(
    `UPDATE tarefas
     SET arquivada_em = now(), atualizado_em = now()
     WHERE usuario_id = $1
       AND status = 'concluida'
       AND arquivada_em IS NULL
       AND concluida_em < now() - make_interval(days => $2::int)`,
    [usuarioId, dias]
  );

  return rowCount;
}

module.exports = {
  listarPrincipais,
  buscarComDetalhes,
  buscarArvore,
  buscarStatusPai,
  profundidadeDoPai,
  proximaPosicao,
  inserir,
  vincularEtiquetas,
  substituirEtiquetas,
  atualizarCampos,
  excluir,
  listarIdsArvore,
  buscarParaMover,
  listarIrmaos,
  atualizarStatus,
  renumerarPosicoes,
  concluirNoBanco,
  buscarParaArquivar,
  arquivar,
  desarquivar,
  arquivarConcluidas,
  arquivarConcluidasAntigas,
};
