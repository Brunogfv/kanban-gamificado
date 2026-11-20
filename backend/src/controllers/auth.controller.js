const authService = require('../services/auth.service');

async function cadastrar(req, res) {
  const { usuario, token } = await authService.cadastrar(req.dados.body);
  res.status(201).json({ usuario, token });
}

async function login(req, res) {
  const { usuario, token } = await authService.login(req.dados.body);
  res.status(200).json({ usuario, token });
}

async function me(req, res) {
  const usuario = await authService.buscarUsuario(req.usuarioId);
  res.json({ usuario });
}

module.exports = { cadastrar, login, me };
