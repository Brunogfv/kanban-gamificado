const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const rotas = require('./routes');
const HttpError = require('./utils/HttpError');
const tratarErros = require('./middlewares/tratarErros');

const app = express();

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json({ limit: '100kb' }));
app.use(morgan('dev'));

app.use('/api', rotas);

app.use((_req, _res, next) => next(new HttpError(404, 'Rota não encontrada.')));
app.use(tratarErros);

module.exports = app;
