const express = require('express');
const autenticar = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/gamificacao.controller');
const { eventosQuery } = require('../schemas/gamificacao.schema');

const router = express.Router();

router.use(autenticar);

router.get('/perfil', asyncHandler(controller.perfil));
router.get('/eventos', validar({ query: eventosQuery }), asyncHandler(controller.eventos));

module.exports = router;
