const repo = require('../repositories/relatorios.repository');
const { EventoGamificacao, AtividadeTarefa } = require('../models/mongo');

const STATUS = ['a_fazer', 'em_andamento', 'concluida'];
const PRIORIDADES = ['baixa', 'media', 'alta', 'urgente'];

function completarContagens(linhas, chave, valores) {
  const totais = new Map(linhas.map((linha) => [linha[chave], linha.total]));
  return valores.map((valor) => ({ [chave]: valor, total: totais.get(valor) || 0 }));
}

function dataDeInicio(dias) {
  return new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
}

async function resumo(usuarioId) {
  const dados = await repo.resumo(usuarioId);

  return {
    porStatus: completarContagens(dados.status, 'status', STATUS),
    porPrioridade: completarContagens(dados.prioridade, 'prioridade', PRIORIDADES),
    atrasadas: dados.atrasadas,
    concluidasNaSemana: dados.concluidasNaSemana,
  };
}

async function xpPorDia(usuarioId, dias) {
  return EventoGamificacao.aggregate([
    { $match: { usuarioId, tipo: 'xp_ganho', criadoEm: { $gte: dataDeInicio(dias) } } },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$criadoEm', timezone: 'America/Recife' },
        },
        xp: { $sum: '$xp' },
        tarefas: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, data: '$_id', xp: 1, tarefas: 1 } },
  ]);
}

async function atividadesPorTipo(usuarioId, dias) {
  return AtividadeTarefa.aggregate([
    { $match: { usuarioId, criadoEm: { $gte: dataDeInicio(dias) } } },
    { $group: { _id: '$tipo', total: { $sum: 1 } } },
    { $sort: { total: -1 } },
    { $project: { _id: 0, tipo: '$_id', total: 1 } },
  ]);
}

module.exports = { resumo, xpPorDia, atividadesPorTipo };
