const request = require('supertest');
const mongoose = require('mongoose');
const os = require('os');
const app = require('../src/app');
const pool = require('../src/config/postgres');
const env = require('../src/config/env');
const {
  AtividadeTarefa,
  EventoGamificacao,
  PerfilGamificacao,
  Anotacao,
  ConfigQuadro,
  semearConquistas,
} = require('../src/models/mongo');

const EMAIL = `jest-conclusao-${Date.now()}@exemplo.com`;
const SENHA = 'Senha@123';

let usuarioId;
let token;
let urgenteId;

beforeAll(async () => {
  await pool.query('SELECT 1');
  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
    runtimeAdapters: { os },
  });
  await semearConquistas();
});

afterAll(async () => {
  if (usuarioId) {
    await Promise.all([
      AtividadeTarefa.deleteMany({ usuarioId }),
      EventoGamificacao.deleteMany({ usuarioId }),
      PerfilGamificacao.deleteMany({ usuarioId }),
      Anotacao.deleteMany({ usuarioId }),
      ConfigQuadro.deleteMany({ usuarioId }),
    ]);
    await pool.query('DELETE FROM usuarios WHERE id = $1', [usuarioId]);
  }
  await pool.end();
  await mongoose.disconnect();
});

function autenticado(metodo, caminho) {
  return request(app)[metodo](caminho).set('Authorization', `Bearer ${token}`);
}

test('prepara usuario e tarefa urgente', async () => {
  const cadastro = await request(app)
    .post('/api/auth/cadastro')
    .send({ nome: 'Jest Conclusao', email: EMAIL, senha: SENHA });

  expect(cadastro.status).toBe(201);
  usuarioId = cadastro.body.usuario.id;
  token = cadastro.body.token;

  const tarefa = await autenticado('post', '/api/tarefas').send({
    titulo: 'Urgente Jest',
    prioridade: 'urgente',
  });

  expect(tarefa.status).toBe(201);
  expect(tarefa.body.xpRecompensa).toBe(60);
  urgenteId = tarefa.body.id;
});

test('concluir concede XP, nivel 2, streak e duas conquistas', async () => {
  const resposta = await autenticado('post', `/api/tarefas/${urgenteId}/concluir`);

  expect(resposta.status).toBe(200);
  expect(resposta.body.tarefa.status).toBe('concluida');
  expect(resposta.body.gamificacao.xpGanho).toBe(60);
  expect(resposta.body.gamificacao.xpTotal).toBe(100);
  expect(resposta.body.gamificacao.nivelAnterior).toBe(1);
  expect(resposta.body.gamificacao.nivelAtual).toBe(2);
  expect(resposta.body.gamificacao.streakAtual).toBe(1);

  const codigos = resposta.body.gamificacao.conquistasDesbloqueadas
    .map((conquista) => conquista.codigo)
    .sort();

  expect(codigos).toEqual(['bombeiro', 'primeira_tarefa']);
});

test('concluir a mesma tarefa de novo retorna 409', async () => {
  const resposta = await autenticado('post', `/api/tarefas/${urgenteId}/concluir`);
  expect(resposta.status).toBe(409);
});

test('pai com subtarefa aberta bloqueia e depois libera', async () => {
  const pai = await autenticado('post', '/api/tarefas').send({
    titulo: 'Pai Jest',
    prioridade: 'media',
  });
  expect(pai.status).toBe(201);

  const filho = await autenticado('post', '/api/tarefas').send({
    titulo: 'Filho Jest',
    prioridade: 'media',
    tarefaPaiId: pai.body.id,
  });
  expect(filho.status).toBe(201);

  const bloqueado = await autenticado('post', `/api/tarefas/${pai.body.id}/concluir`);
  expect(bloqueado.status).toBe(409);

  const concluiuFilho = await autenticado('post', `/api/tarefas/${filho.body.id}/concluir`);
  expect(concluiuFilho.status).toBe(200);
  expect(concluiuFilho.body.gamificacao.xpGanho).toBe(20);

  const concluiuPai = await autenticado('post', `/api/tarefas/${pai.body.id}/concluir`);
  expect(concluiuPai.status).toBe(200);
  expect(concluiuPai.body.gamificacao.xpGanho).toBe(20);
  expect(concluiuPai.body.gamificacao.xpTotal).toBe(140);
});
