const app = require('./app');
const env = require('./config/env');
const pool = require('./config/postgres');
const { conectarMongo } = require('./config/mongo');
const { semearConquistas } = require('./models/mongo');

async function iniciar() {
  await pool.query('SELECT 1');
  console.log('PostgreSQL conectado');
  await conectarMongo();
  await semearConquistas();
  console.log('Conquistas semeadas');
  app.listen(env.PORT, () => console.log(`API em http://localhost:${env.PORT}`));
}

iniciar().catch((err) => {
  console.error('Falha ao iniciar:', err);
  process.exit(1);
});
