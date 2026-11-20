const express = require('express');
const rateLimit = require('express-rate-limit');
const validar = require('../middlewares/validar');
const autenticar = require('../middlewares/autenticar');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/auth.controller');
const { cadastroBody, loginBody } = require('../schemas/auth.schema');

const limitador = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    erro: {
      codigo: 'MUITAS_REQUISICOES',
      mensagem: 'Muitas tentativas. Tente novamente em alguns minutos.',
      detalhes: [],
    },
  },
});

const router = express.Router();

router.post(
  '/cadastro',
  limitador,
  validar({ body: cadastroBody }),
  asyncHandler(controller.cadastrar)
);
router.post('/login', limitador, validar({ body: loginBody }), asyncHandler(controller.login));
router.get('/me', autenticar, asyncHandler(controller.me));

module.exports = router;
