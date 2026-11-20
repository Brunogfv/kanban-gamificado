const HttpError = require('../utils/HttpError');
const { mapear } = require('../utils/mapear');
const repo = require('../repositories/etiquetas.repository');

const CAMPOS_EDITAVEIS = ['nome', 'cor'];

async function listar(usuarioId) {
  const linhas = await repo.listar(usuarioId);
  return linhas.map(mapear);
}

async function criar(usuarioId, dados) {
  try {
    return mapear(await repo.criar(usuarioId, dados));
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Já existe uma etiqueta com esse nome.');
    throw err;
  }
}

async function atualizar(usuarioId, id, dados) {
  const campos = {};
  for (const campo of CAMPOS_EDITAVEIS) {
    if (Object.prototype.hasOwnProperty.call(dados, campo)) campos[campo] = dados[campo];
  }

  try {
    const linha = await repo.atualizar(usuarioId, id, campos);
    if (!linha) throw new HttpError(404, 'Etiqueta não encontrada.');
    return mapear(linha);
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Já existe uma etiqueta com esse nome.');
    throw err;
  }
}

async function excluir(usuarioId, id) {
  const removidas = await repo.excluir(usuarioId, id);
  if (removidas === 0) throw new HttpError(404, 'Etiqueta não encontrada.');
}

module.exports = { listar, criar, atualizar, excluir };
