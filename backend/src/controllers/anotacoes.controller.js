const anotacoesService = require('../services/anotacoes.service');

async function listar(req, res) {
  const anotacoes = await anotacoesService.listar(req.usuarioId, req.dados.params.id);
  res.json(anotacoes);
}

async function criar(req, res) {
  const anotacao = await anotacoesService.criar(req.usuarioId, req.dados.params.id, req.dados.body);
  res.status(201).json(anotacao);
}

async function atualizar(req, res) {
  const anotacao = await anotacoesService.atualizar(
    req.usuarioId,
    req.dados.params.id,
    req.dados.body
  );
  res.json(anotacao);
}

async function excluir(req, res) {
  await anotacoesService.excluir(req.usuarioId, req.dados.params.id);
  res.status(204).send();
}

module.exports = { listar, criar, atualizar, excluir };
