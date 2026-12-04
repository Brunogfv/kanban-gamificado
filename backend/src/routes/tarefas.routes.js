const express = require('express');
const autenticar = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/tarefas.controller');
const anotacoesController = require('../controllers/anotacoes.controller');
const {
  idParam,
  criarTarefaBody,
  editarTarefaBody,
  listarTarefasQuery,
  moverTarefaBody,
} = require('../schemas/tarefas.schema');
const { criarAnotacaoBody } = require('../schemas/anotacoes.schema');

const router = express.Router();

router.use(autenticar);

router.get('/', validar({ query: listarTarefasQuery }), asyncHandler(controller.listar));
router.get(
  '/:id/anotacoes',
  validar({ params: idParam }),
  asyncHandler(anotacoesController.listar)
);
router.get('/:id', validar({ params: idParam }), asyncHandler(controller.detalhar));
router.post(
  '/:id/anotacoes',
  validar({ params: idParam, body: criarAnotacaoBody }),
  asyncHandler(anotacoesController.criar)
);
router.post('/', validar({ body: criarTarefaBody }), asyncHandler(controller.criar));
router.post('/arquivar-concluidas', asyncHandler(controller.arquivarConcluidas));
router.patch(
  '/:id/mover',
  validar({ params: idParam, body: moverTarefaBody }),
  asyncHandler(controller.mover)
);
router.post('/:id/arquivar', validar({ params: idParam }), asyncHandler(controller.arquivar));
router.post('/:id/desarquivar', validar({ params: idParam }), asyncHandler(controller.desarquivar));
router.post('/:id/concluir', validar({ params: idParam }), asyncHandler(controller.concluir));
router.patch(
  '/:id',
  validar({ params: idParam, body: editarTarefaBody }),
  asyncHandler(controller.editar)
);
router.delete('/:id', validar({ params: idParam }), asyncHandler(controller.excluir));

module.exports = router;
