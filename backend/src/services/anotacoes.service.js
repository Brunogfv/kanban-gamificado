const pool = require('../config/postgres');
const HttpError = require('../utils/HttpError');
const { Anotacao } = require('../models/mongo');

function montarAnotacao(documento) {
  return {
    id: documento._id.toString(),
    tarefaId: documento.tarefaId,
    texto: documento.texto,
    checklist: (documento.checklist || []).map((item) => ({
      texto: item.texto,
      feito: Boolean(item.feito),
    })),
    anexos: (documento.anexos || []).map((anexo) => ({
      nome: anexo.nome,
      url: anexo.url,
      tipo: anexo.tipo ?? null,
    })),
    criadoEm: documento.criadoEm,
    atualizadoEm: documento.atualizadoEm,
  };
}

async function garantirDonoDaTarefa(usuarioId, tarefaId) {
  const { rows } = await pool.query('SELECT 1 FROM tarefas WHERE id = $1 AND usuario_id = $2', [
    tarefaId,
    usuarioId,
  ]);

  if (!rows[0]) throw new HttpError(404, 'Tarefa não encontrada.');
}

async function listar(usuarioId, tarefaId) {
  await garantirDonoDaTarefa(usuarioId, tarefaId);

  const anotacoes = await Anotacao.find({ usuarioId, tarefaId }).sort({ criadoEm: -1 }).lean();
  return anotacoes.map(montarAnotacao);
}

async function criar(usuarioId, tarefaId, dados) {
  await garantirDonoDaTarefa(usuarioId, tarefaId);

  const anotacao = await Anotacao.create({
    usuarioId,
    tarefaId,
    texto: dados.texto,
    checklist: dados.checklist || [],
    anexos: dados.anexos || [],
  });

  return montarAnotacao(anotacao);
}

async function atualizar(usuarioId, id, dados) {
  const anotacao = await Anotacao.findOneAndUpdate(
    { _id: id, usuarioId },
    { $set: dados },
    { returnDocument: 'after', runValidators: true }
  );

  if (!anotacao) throw new HttpError(404, 'Anotação não encontrada.');
  return montarAnotacao(anotacao);
}

async function excluir(usuarioId, id) {
  const anotacao = await Anotacao.findOneAndDelete({ _id: id, usuarioId });
  if (!anotacao) throw new HttpError(404, 'Anotação não encontrada.');
}

module.exports = { listar, criar, atualizar, excluir };
