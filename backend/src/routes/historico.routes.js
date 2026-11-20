const express = require('express');
const autenticar = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/historico.controller');
const { historicoQuery } = require('../schemas/historico.schema');

const router = express.Router();

router.use(autenticar);

router.get('/', validar({ query: historicoQuery }), asyncHandler(controller.listar));

module.exports = router;
