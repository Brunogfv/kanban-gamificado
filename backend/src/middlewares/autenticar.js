const jwt = require('jsonwebtoken');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');

function autenticar(req, _res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) return next(new HttpError(401, 'Token ausente.'));
  try {
    const { sub } = jwt.verify(token, env.JWT_SECRET);
    req.usuarioId = Number(sub);
    return next();
  } catch {
    return next(new HttpError(401, 'Token inválido ou expirado.'));
  }
}

module.exports = autenticar;
