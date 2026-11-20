const configService = require('../services/config.service');

async function obter(req, res) {
  const config = await configService.obter(req.usuarioId);
  res.json(config);
}

async function salvar(req, res) {
  const config = await configService.salvar(req.usuarioId, req.dados.body);
  res.json(config);
}

module.exports = { obter, salvar };
