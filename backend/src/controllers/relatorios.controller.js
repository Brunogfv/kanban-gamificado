const relatoriosService = require('../services/relatorios.service');

async function resumo(req, res) {
  const dados = await relatoriosService.resumo(req.usuarioId);
  res.json(dados);
}

async function xpPorDia(req, res) {
  const dados = await relatoriosService.xpPorDia(req.usuarioId, req.dados.query.dias);
  res.json(dados);
}

async function atividadesPorTipo(req, res) {
  const dados = await relatoriosService.atividadesPorTipo(req.usuarioId, req.dados.query.dias);
  res.json(dados);
}

module.exports = { resumo, xpPorDia, atividadesPorTipo };
