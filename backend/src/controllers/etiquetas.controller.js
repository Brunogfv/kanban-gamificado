const etiquetasService = require('../services/etiquetas.service');

async function listar(req, res) {
  const etiquetas = await etiquetasService.listar(req.usuarioId);
  res.json(etiquetas);
}

async function criar(req, res) {
  const etiqueta = await etiquetasService.criar(req.usuarioId, req.dados.body);
  res.status(201).json(etiqueta);
}

async function atualizar(req, res) {
  const etiqueta = await etiquetasService.atualizar(
    req.usuarioId,
    req.dados.params.id,
    req.dados.body
  );
  res.json(etiqueta);
}

async function excluir(req, res) {
  await etiquetasService.excluir(req.usuarioId, req.dados.params.id);
  res.status(204).send();
}

module.exports = { listar, criar, atualizar, excluir };
