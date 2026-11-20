const { AtividadeTarefa } = require('../models/mongo');

async function registrar(dados) {
  try {
    await AtividadeTarefa.create(dados);
  } catch (err) {
    console.error('[historico] falha ao registrar:', err.message);
  }
}

async function listar(usuarioId, { tarefaId, limite }) {
  const filtro = { usuarioId };
  if (tarefaId) filtro.tarefaId = tarefaId;

  const atividades = await AtividadeTarefa.find(filtro)
    .sort({ criadoEm: -1 })
    .limit(limite)
    .lean();

  return atividades.map((atividade) => ({
    id: atividade._id.toString(),
    tarefaId: atividade.tarefaId ?? null,
    tipo: atividade.tipo,
    statusAnterior: atividade.statusAnterior ?? null,
    statusNovo: atividade.statusNovo ?? null,
    detalhes: atividade.detalhes ?? null,
    criadoEm: atividade.criadoEm,
  }));
}

module.exports = { registrar, listar };
