const { ZodError } = require('zod');
const HttpError = require('../utils/HttpError');

const responder = (res, status, codigo, mensagem, detalhes = []) =>
  res.status(status).json({ erro: { codigo, mensagem, detalhes } });

function tratarErros(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return responder(res, err.status, err.codigo, err.message, err.detalhes);
  }

  if (err instanceof ZodError) {
    const detalhes = err.issues.map((i) => ({
      campo: i.code === 'unrecognized_keys' ? (i.keys || []).join(', ') : i.path.join('.'),
      mensagem: i.message,
    }));
    return responder(res, 400, 'VALIDACAO', 'Dados inválidos.', detalhes);
  }

  if (err.type === 'entity.parse.failed') {
    return responder(res, 400, 'VALIDACAO', 'JSON inválido.');
  }

  if (err.name === 'ValidationError') {
    const detalhes = Object.values(err.errors || {}).map((e) => ({
      campo: e.path,
      mensagem: e.message,
    }));
    return responder(res, 400, 'VALIDACAO', 'Dados inválidos.', detalhes);
  }

  if (err.name === 'CastError') {
    return responder(res, 400, 'VALIDACAO', 'Identificador inválido.');
  }

  if (err.code === '23505') return responder(res, 409, 'CONFLITO', 'Registro já existe.');
  if (err.code === '23514') return responder(res, 422, 'REGRA_DE_NEGOCIO', err.message);
  if (err.code === '23503') return responder(res, 400, 'VALIDACAO', 'Referência inválida.');
  if (err.code === '22P02') return responder(res, 400, 'VALIDACAO', 'Valor em formato inválido.');
  if (err.code === 'P0002') return responder(res, 404, 'NAO_ENCONTRADO', err.message);
  if (err.code === 'P0001') return responder(res, 409, 'CONFLITO', err.message);
  if (err.code === '40P01')
    return responder(res, 409, 'CONFLITO', 'Conflito de concorrência. Tente novamente.');

  console.error(err);
  return responder(res, 500, 'ERRO_INTERNO', 'Erro interno do servidor.');
}

module.exports = tratarErros;
