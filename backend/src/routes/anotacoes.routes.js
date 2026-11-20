const express = require('express');
const autenticar = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/anotacoes.controller');
const { anotacaoIdParam, editarAnotacaoBody } = require('../schemas/anotacoes.schema');

const router = express.Router();

router.use(autenticar);

router.patch(
  '/:id',
  validar({ params: anotacaoIdParam, body: editarAnotacaoBody }),
  asyncHandler(controller.atualizar)
);
router.delete('/:id', validar({ params: anotacaoIdParam }), asyncHandler(controller.excluir));

module.exports = router;
