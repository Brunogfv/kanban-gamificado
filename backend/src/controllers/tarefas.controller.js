const tarefasService = require('../services/tarefas.service');

async function listar(req, res) {
  const tarefas = await tarefasService.listar(req.usuarioId, req.dados.query);
  res.json(tarefas);
}

async function detalhar(req, res) {
  const tarefa = await tarefasService.detalhar(req.usuarioId, req.dados.params.id);
  res.json(tarefa);
}

async function criar(req, res) {
  const tarefa = await tarefasService.criar(req.usuarioId, req.dados.body);
  res.status(201).json(tarefa);
}

async function editar(req, res) {
  const tarefa = await tarefasService.editar(req.usuarioId, req.dados.params.id, req.dados.body);
  res.json(tarefa);
}

async function excluir(req, res) {
  await tarefasService.excluir(req.usuarioId, req.dados.params.id);
  res.status(204).send();
}

async function mover(req, res) {
  const tarefa = await tarefasService.mover(req.usuarioId, req.dados.params.id, req.dados.body);
  res.json(tarefa);
}

async function arquivar(req, res) {
  const tarefa = await tarefasService.arquivar(req.usuarioId, req.dados.params.id);
  res.json(tarefa);
}

async function desarquivar(req, res) {
  const tarefa = await tarefasService.desarquivar(req.usuarioId, req.dados.params.id);
  res.json(tarefa);
}

async function arquivarConcluidas(req, res) {
  const resultado = await tarefasService.arquivarConcluidas(req.usuarioId);
  res.json(resultado);
}

async function concluir(req, res) {
  const resultado = await tarefasService.concluir(req.usuarioId, req.dados.params.id);
  res.json(resultado);
}

module.exports = {
  listar,
  detalhar,
  criar,
  editar,
  excluir,
  mover,
  arquivar,
  desarquivar,
  arquivarConcluidas,
  concluir,
};
