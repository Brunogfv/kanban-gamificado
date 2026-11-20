const { Pool, types } = require('pg');
const env = require('./env');

types.setTypeParser(20, (valor) => parseInt(valor, 10));
types.setTypeParser(1700, (valor) => parseFloat(valor));

const pool = new Pool({ connectionString: env.DATABASE_URL });

pool.on('error', (err) => console.error('[postgres] erro inesperado no pool:', err.message));

module.exports = pool;
