const path = require('path');

require('dotenv').config({
  path: path.resolve(__dirname, '../../.env'),
  quiet: true
});

const obrigatorias = ['DATABASE_URL', 'MONGODB_URI', 'JWT_SECRET'];
for (const chave of obrigatorias) {
  if (!process.env[chave]) throw new Error(`Variável de ambiente ausente: ${chave}`);
}

module.exports = {
  PORT: Number(process.env.PORT) || 3000,
  DATABASE_URL: process.env.DATABASE_URL,
  MONGODB_URI: process.env.MONGODB_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
};
