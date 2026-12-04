const fs = require('fs');
const path = require('path');
const pool = require('../src/config/postgres');

async function main() {
  const caminho = path.join(__dirname, '..', 'database', 'migracao-arquivamento.sql');
  const sql = fs.readFileSync(caminho, 'utf8');

  await pool.query(sql);

  console.log('Migracao de arquivamento aplicada.');
  await pool.end();
}

main().catch(async (erro) => {
  console.error('Falha na migracao:', erro);
  try {
    await pool.end();
  } catch {
    process.exitCode = 1;
  }
  process.exitCode = 1;
});
