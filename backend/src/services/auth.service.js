const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/postgres');
const env = require('../config/env');
const HttpError = require('../utils/HttpError');
const { mapear } = require('../utils/mapear');

const COLUNAS_USUARIO = `id, nome, email, xp_total, nivel,
  CASE WHEN ultimo_dia_ativo >= CURRENT_DATE - 1 THEN streak_atual ELSE 0 END AS streak_efetivo`;

function montarUsuario(linha) {
  return {
    id: linha.id,
    nome: linha.nome,
    email: linha.email,
    xpTotal: linha.xpTotal,
    nivel: linha.nivel,
    xpNivelAtual: 100 * (linha.nivel - 1) ** 2,
    xpProximoNivel: 100 * linha.nivel ** 2,
    streakAtual: linha.streakEfetivo,
  };
}

const gerarToken = (usuarioId) =>
  jwt.sign({ sub: usuarioId }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

async function cadastrar({ nome, email, senha }) {
  const senhaHash = await bcrypt.hash(senha, 10);
  try {
    const { rows } = await pool.query(
      `INSERT INTO usuarios (nome, email, senha_hash) VALUES ($1, lower($2), $3)
       RETURNING ${COLUNAS_USUARIO}`,
      [nome, email, senhaHash]
    );
    const usuario = montarUsuario(mapear(rows[0]));
    return { usuario, token: gerarToken(usuario.id) };
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'E-mail já cadastrado.');
    throw err;
  }
}

async function login({ email, senha }) {
  const { rows } = await pool.query(
    `SELECT ${COLUNAS_USUARIO}, senha_hash FROM usuarios WHERE lower(email) = lower($1)`,
    [email]
  );
  const linha = mapear(rows[0]);
  const senhaConfere = linha && (await bcrypt.compare(senha, linha.senhaHash));
  if (!senhaConfere) throw new HttpError(401, 'E-mail ou senha inválidos.');
  const usuario = montarUsuario(linha);
  return { usuario, token: gerarToken(usuario.id) };
}

async function buscarUsuario(usuarioId) {
  const { rows } = await pool.query(`SELECT ${COLUNAS_USUARIO} FROM usuarios WHERE id = $1`, [
    usuarioId,
  ]);
  if (!rows[0]) throw new HttpError(401, 'Usuário não encontrado.');
  return montarUsuario(mapear(rows[0]));
}

module.exports = { cadastrar, login, buscarUsuario, COLUNAS_USUARIO, montarUsuario };
