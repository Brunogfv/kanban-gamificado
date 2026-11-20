const gamificacaoService = require('../services/gamificacao.service');

async function perfil(req, res) {
  const perfil = await gamificacaoService.obterPerfil(req.usuarioId);
  res.json(perfil);
}

async function eventos(req, res) {
  const eventos = await gamificacaoService.listarEventos(req.usuarioId, req.dados.query.limite);
  res.json(eventos);
}

module.exports = { perfil, eventos };
