const express = require('express');
const autenticar = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/relatorios.controller');
const { diasQuery } = require('../schemas/relatorios.schema');

const router = express.Router();

router.use(autenticar);

router.get('/resumo', asyncHandler(controller.resumo));
router.get('/xp-por-dia', validar({ query: diasQuery }), asyncHandler(controller.xpPorDia));
router.get(
  '/atividades-por-tipo',
  validar({ query: diasQuery }),
  asyncHandler(controller.atividadesPorTipo)
);

module.exports = router;
