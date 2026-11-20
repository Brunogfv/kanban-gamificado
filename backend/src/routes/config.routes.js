const express = require('express');
const autenticar = require('../middlewares/autenticar');
const validar = require('../middlewares/validar');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/config.controller');
const { salvarConfigBody } = require('../schemas/config.schema');

const router = express.Router();

router.use(autenticar);

router.get('/quadro', asyncHandler(controller.obter));
router.put('/quadro', validar({ body: salvarConfigBody }), asyncHandler(controller.salvar));

module.exports = router;
