const historicoService = require('../services/historico.service');

async function listar(req, res) {
  const atividades = await historicoService.listar(req.usuarioId, req.dados.query);
  res.json(atividades);
}

module.exports = { listar };
