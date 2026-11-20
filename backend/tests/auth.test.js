const request = require('supertest');
const app = require('../src/app');
const pool = require('../src/config/postgres');

const EMAIL = `jest-auth-${Date.now()}@exemplo.com`;
const SENHA = 'Senha@123';

let usuarioId;
let token;

beforeAll(async () => {
  await pool.query('SELECT 1');
});

afterAll(async () => {
  if (usuarioId) {
    await pool.query('DELETE FROM usuarios WHERE id = $1', [usuarioId]);
  }
  await pool.end();
});

test('cadastro cria usuario e retorna token', async () => {
  const resposta = await request(app)
    .post('/api/auth/cadastro')
    .send({ nome: 'Jest Auth', email: EMAIL, senha: SENHA });

  expect(resposta.status).toBe(201);
  expect(resposta.body.token).toEqual(expect.any(String));
  expect(resposta.body.usuario.email).toBe(EMAIL.toLowerCase());
  expect(resposta.body.usuario).not.toHaveProperty('senha');
  expect(resposta.body.usuario).not.toHaveProperty('senhaHash');

  usuarioId = resposta.body.usuario.id;
});

test('cadastro duplicado com maiusculas retorna 409', async () => {
  const resposta = await request(app)
    .post('/api/auth/cadastro')
    .send({ nome: 'Outro Nome', email: EMAIL.toUpperCase(), senha: SENHA });

  expect(resposta.status).toBe(409);
});

test('login com senha errada retorna 401 generico', async () => {
  const resposta = await request(app)
    .post('/api/auth/login')
    .send({ email: EMAIL, senha: 'SenhaErrada' });

  expect(resposta.status).toBe(401);
  expect(resposta.body.erro.mensagem).toBe('E-mail ou senha inválidos.');
});

test('login correto retorna token', async () => {
  const resposta = await request(app).post('/api/auth/login').send({ email: EMAIL, senha: SENHA });

  expect(resposta.status).toBe(200);
  expect(resposta.body.token).toEqual(expect.any(String));
  token = resposta.body.token;
});

test('me responde com token e recusa sem token', async () => {
  const comToken = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

  expect(comToken.status).toBe(200);
  expect(comToken.body.usuario.nome).toBe('Jest Auth');

  const semToken = await request(app).get('/api/auth/me');
  expect(semToken.status).toBe(401);
});
