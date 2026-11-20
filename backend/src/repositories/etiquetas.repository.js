const pool = require('../config/postgres');

async function listar(usuarioId) {
  const { rows } = await pool.query(
    'SELECT id, nome, cor FROM etiquetas WHERE usuario_id = $1 ORDER BY lower(nome)',
    [usuarioId]
  );

  return rows;
}

async function buscarPorId(usuarioId, id) {
  const { rows } = await pool.query(
    'SELECT id, nome, cor FROM etiquetas WHERE id = $1 AND usuario_id = $2',
    [id, usuarioId]
  );

  return rows[0];
}

async function criar(usuarioId, { nome, cor }) {
  const { rows } = await pool.query(
    `INSERT INTO etiquetas (usuario_id, nome, cor)
     VALUES ($1, $2, COALESCE($3, '#6366F1'))
     RETURNING id, nome, cor`,
    [usuarioId, nome, cor ?? null]
  );

  return rows[0];
}

async function atualizar(usuarioId, id, campos) {
  const colunas = [];
  const valores = [];

  for (const [coluna, valor] of Object.entries(campos)) {
    valores.push(valor);
    colunas.push(`${coluna} = $${valores.length}`);
  }

  valores.push(id, usuarioId);

  const { rows } = await pool.query(
    `UPDATE etiquetas
     SET ${colunas.join(', ')}
     WHERE id = $${valores.length - 1} AND usuario_id = $${valores.length}
     RETURNING id, nome, cor`,
    valores
  );

  return rows[0];
}

async function excluir(usuarioId, id) {
  const { rowCount } = await pool.query('DELETE FROM etiquetas WHERE id = $1 AND usuario_id = $2', [
    id,
    usuarioId,
  ]);

  return rowCount;
}

module.exports = { listar, buscarPorId, criar, atualizar, excluir };
