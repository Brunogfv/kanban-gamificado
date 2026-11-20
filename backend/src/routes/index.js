const express = require('express');
const mongoose = require('mongoose');
const pool = require('../config/postgres');
const asyncHandler = require('../utils/asyncHandler');
const authRoutes = require('./auth.routes');
const tarefasRoutes = require('./tarefas.routes');
const etiquetasRoutes = require('./etiquetas.routes');
const gamificacaoRoutes = require('./gamificacao.routes');
const historicoRoutes = require('./historico.routes');
const anotacoesRoutes = require('./anotacoes.routes');
const configRoutes = require('./config.routes');
const relatoriosRoutes = require('./relatorios.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/tarefas', tarefasRoutes);
router.use('/etiquetas', etiquetasRoutes);
router.use('/gamificacao', gamificacaoRoutes);
router.use('/historico', historicoRoutes);
router.use('/anotacoes', anotacoesRoutes);
router.use('/config', configRoutes);
router.use('/relatorios', relatoriosRoutes);

router.get(
  '/saude',
  asyncHandler(async (_req, res) => {
    const resultado = { postgres: 'ok', mongo: 'ok' };
    let status = 200;

    try {
      await pool.query('SELECT 1');
    } catch (err) {
      console.error('[saude] falha no PostgreSQL:', err.message);
      resultado.postgres = 'erro';
      status = 503;
    }

    if (mongoose.connection.readyState !== 1) {
      resultado.mongo = 'erro';
      status = 503;
    }

    res.status(status).json(resultado);
  })
);

module.exports = router;
