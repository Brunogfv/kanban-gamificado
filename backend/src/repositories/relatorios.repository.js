const pool = require('../config/postgres');
const { mapearLista } = require('../utils/mapear');

async function resumo(usuarioId) {
  const [porStatus, porPrioridade, atrasadas, semana] = await Promise.all([
    pool.query(
      'SELECT status, count(*)::int AS total FROM tarefas WHERE usuario_id = $1 GROUP BY status',
      [usuarioId]
    ),
    pool.query(
      'SELECT prioridade, count(*)::int AS total FROM tarefas WHERE usuario_id = $1 GROUP BY prioridade',
      [usuarioId]
    ),
    pool.query(
      `SELECT id, titulo, prazo, prioridade
       FROM tarefas
       WHERE usuario_id = $1 AND status <> 'concluida' AND prazo < now()
       ORDER BY prazo`,
      [usuarioId]
    ),
    pool.query(
      `SELECT count(*)::int AS total
       FROM tarefas
       WHERE usuario_id = $1 AND status = 'concluida' AND concluida_em >= date_trunc('week', now())`,
      [usuarioId]
    ),
  ]);

  return {
    status: porStatus.rows,
    prioridade: porPrioridade.rows,
    atrasadas: mapearLista(atrasadas.rows),
    concluidasNaSemana: semana.rows[0].total,
  };
}

module.exports = { resumo };
