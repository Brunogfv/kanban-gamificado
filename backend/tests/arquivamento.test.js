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

const EMAIL = `jest-arquivamento-${Date.now()}@exemplo.com`;
const SENHA = 'Senha@123';

let usuarioId;
let token;
let tarefaId;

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

async function criarTarefa(dados) {
  const resposta = await autenticado('post', '/api/tarefas').send(dados);
  expect(resposta.status).toBe(201);
  return resposta.body;
}

test('prepara usuario e tarefa concluida', async () => {
  const cadastro = await request(app)
    .post('/api/auth/cadastro')
    .send({ nome: 'Jest Arquivamento', email: EMAIL, senha: SENHA });

  expect(cadastro.status).toBe(201);
  usuarioId = cadastro.body.usuario.id;
  token = cadastro.body.token;

  const tarefa = await criarTarefa({ titulo: 'Concluir e arquivar', prioridade: 'alta' });
  tarefaId = tarefa.id;

  const concluir = await autenticado('post', `/api/tarefas/${tarefaId}/concluir`);
  expect(concluir.status).toBe(200);
});

test('arquiva, some do quadro ativo e aparece em arquivadas', async () => {
  const arquivar = await autenticado('post', `/api/tarefas/${tarefaId}/arquivar`);

  expect(arquivar.status).toBe(200);
  expect(arquivar.body.arquivadaEm).toEqual(expect.any(String));

  const ativas = await autenticado('get', '/api/tarefas');
  expect(ativas.status).toBe(200);
  expect(ativas.body.map((tarefa) => tarefa.id)).not.toContain(tarefaId);

  const arquivadas = await autenticado('get', '/api/tarefas?arquivadas=true');
  expect(arquivadas.status).toBe(200);
  expect(arquivadas.body.map((tarefa) => tarefa.id)).toContain(tarefaId);

  const detalhe = await autenticado('get', `/api/tarefas/${tarefaId}`);
  expect(detalhe.status).toBe(200);
});

test('arquivar duas vezes retorna 409', async () => {
  const resposta = await autenticado('post', `/api/tarefas/${tarefaId}/arquivar`);
  expect(resposta.status).toBe(409);
});

test('desarquiva e volta ao quadro ativo', async () => {
  const resposta = await autenticado('post', `/api/tarefas/${tarefaId}/desarquivar`);

  expect(resposta.status).toBe(200);
  expect(resposta.body.arquivadaEm).toBeNull();

  const ativas = await autenticado('get', '/api/tarefas');
  expect(ativas.body.map((tarefa) => tarefa.id)).toContain(tarefaId);
});

test('nao arquiva tarefa em aberto', async () => {
  const tarefa = await criarTarefa({ titulo: 'Ainda em aberto' });
  const resposta = await autenticado('post', `/api/tarefas/${tarefa.id}/arquivar`);

  expect(resposta.status).toBe(409);
});

test('arquiva concluidas em lote', async () => {
  const resposta = await autenticado('post', '/api/tarefas/arquivar-concluidas');

  expect(resposta.status).toBe(200);
  expect(resposta.body.total).toBeGreaterThanOrEqual(1);

  const arquivadas = await autenticado('get', '/api/tarefas?arquivadas=true');
  expect(arquivadas.body.map((tarefa) => tarefa.id)).toContain(tarefaId);
});

test('arquivamento automatico apos diasParaArquivar', async () => {
  const desarquivar = await autenticado('post', `/api/tarefas/${tarefaId}/desarquivar`);
  expect(desarquivar.status).toBe(200);

  await pool.query("UPDATE tarefas SET concluida_em = now() - interval '2 days' WHERE id = $1", [
    tarefaId,
  ]);

  const config = await autenticado('put', '/api/config/quadro').send({ diasParaArquivar: 1 });
  expect(config.status).toBe(200);

  const ativas = await autenticado('get', '/api/tarefas');
  expect(ativas.status).toBe(200);
  expect(ativas.body.map((tarefa) => tarefa.id)).not.toContain(tarefaId);

  const arquivadas = await autenticado('get', '/api/tarefas?arquivadas=true');
  expect(arquivadas.body.map((tarefa) => tarefa.id)).toContain(tarefaId);
});
