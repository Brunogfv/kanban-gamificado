const express = require('express');
const autenticar = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/etiquetas.controller');
const { idParam, criarEtiquetaBody, editarEtiquetaBody } = require('../schemas/etiquetas.schema');

const router = express.Router();

router.use(autenticar);

router.get('/', asyncHandler(controller.listar));
router.post('/', validar({ body: criarEtiquetaBody }), asyncHandler(controller.criar));
router.patch(
  '/:id',
  validar({ params: idParam, body: editarEtiquetaBody }),
  asyncHandler(controller.atualizar)
);
router.delete('/:id', validar({ params: idParam }), asyncHandler(controller.excluir));

module.exports = router;
