const mongoose = require('mongoose');

const { Schema } = mongoose;

const STATUS_TAREFA = ['a_fazer', 'em_andamento', 'concluida'];

const atividadeSchema = new Schema(
  {
    usuarioId: { type: Number, required: true, index: true },
    tarefaId: { type: Number, index: true },
    tipo: {
      type: String,
      required: true,
      enum: ['criou', 'editou', 'moveu', 'concluiu', 'excluiu', 'arquivou', 'desarquivou'],
    },
    statusAnterior: { type: String, enum: STATUS_TAREFA },
    statusNovo: { type: String, enum: STATUS_TAREFA },
    detalhes: { type: Schema.Types.Mixed },
    criadoEm: { type: Date, default: Date.now },
  },
  { collection: 'historico_atividades', versionKey: false }
);

atividadeSchema.index({ usuarioId: 1, criadoEm: -1 });
atividadeSchema.index({ usuarioId: 1, tarefaId: 1, criadoEm: -1 });

const eventoSchema = new Schema(
  {
    usuarioId: { type: Number, required: true, index: true },
    tipo: {
      type: String,
      required: true,
      enum: ['xp_ganho', 'streak_atualizado', 'nivel_subiu', 'conquista_desbloqueada'],
    },
    tarefaId: { type: Number },
    xp: { type: Number },
    streak: { type: Number },
    nivelAnterior: { type: Number },
    nivelNovo: { type: Number },
    conquistaCodigo: { type: String },
    criadoEm: { type: Date, default: Date.now },
  },
  { collection: 'eventos_gamificacao', versionKey: false }
);

eventoSchema.index({ usuarioId: 1, tipo: 1, criadoEm: -1 });

const conquistaSchema = new Schema(
  {
    codigo: { type: String, required: true, unique: true },
    nome: { type: String, required: true },
    descricao: { type: String, required: true },
    icone: { type: String, default: '🏅' },
    xpBonus: { type: Number, default: 0, min: 0 },
    criterio: {
      metrica: {
        type: String,
        required: true,
        enum: ['tarefas_concluidas', 'urgentes_concluidas', 'streak', 'nivel'],
      },
      valorMinimo: { type: Number, required: true, min: 1 },
    },
  },
  { collection: 'conquistas', versionKey: false }
);

const conquistaDesbloqueadaSchema = new Schema(
  {
    codigo: { type: String, required: true },
    desbloqueadaEm: { type: Date, default: Date.now },
  },
  { _id: false }
);

const contadoresSchema = new Schema(
  {
    tarefasConcluidas: { type: Number, default: 0, min: 0 },
    urgentesConcluidas: { type: Number, default: 0, min: 0 },
    melhorStreak: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const perfilSchema = new Schema(
  {
    usuarioId: { type: Number, required: true, unique: true },
    conquistas: { type: [conquistaDesbloqueadaSchema], default: [] },
    contadores: { type: contadoresSchema, default: () => ({}) },
  },
  { collection: 'perfis_gamificacao', versionKey: false }
);

const checklistItemSchema = new Schema(
  {
    texto: { type: String, required: true, maxlength: 500 },
    feito: { type: Boolean, default: false },
  },
  { _id: false }
);

const anexoSchema = new Schema(
  {
    nome: { type: String, required: true, maxlength: 255 },
    url: { type: String, required: true, maxlength: 2000 },
    tipo: { type: String },
  },
  { _id: false }
);

const anotacaoSchema = new Schema(
  {
    usuarioId: { type: Number, required: true, index: true },
    tarefaId: { type: Number, required: true, index: true },
    texto: { type: String, required: true, maxlength: 5000 },
    checklist: { type: [checklistItemSchema], default: [] },
    anexos: { type: [anexoSchema], default: [] },
  },
  {
    collection: 'anotacoes',
    versionKey: false,
    timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' },
  }
);

anotacaoSchema.index({ usuarioId: 1, tarefaId: 1, criadoEm: -1 });

const configSchema = new Schema(
  {
    usuarioId: { type: Number, required: true, unique: true },
    colunas: { type: [String], default: ['a_fazer', 'em_andamento', 'concluida'] },
    tema: { type: String, enum: ['claro', 'escuro'], default: 'claro' },
    mostrarConcluidas: { type: Boolean, default: true },
    ordenacaoPadrao: { type: String, enum: ['posicao', 'prazo', 'prioridade'], default: 'posicao' },
    limiteWip: { type: Number, default: 5, min: 1, max: 50 },
    diasParaArquivar: { type: Number, default: null, min: 1, max: 365 },
  },
  { collection: 'config_quadros', versionKey: false }
);

const CONQUISTAS_INICIAIS = [
  {
    codigo: 'primeira_tarefa',
    nome: 'Primeiro passo',
    descricao: 'Conclua sua primeira tarefa.',
    icone: '🌱',
    xpBonus: 10,
    criterio: { metrica: 'tarefas_concluidas', valorMinimo: 1 },
  },
  {
    codigo: 'produtivo_10',
    nome: 'Máquina de produtividade',
    descricao: 'Conclua 10 tarefas.',
    icone: '✅',
    xpBonus: 50,
    criterio: { metrica: 'tarefas_concluidas', valorMinimo: 10 },
  },
  {
    codigo: 'bombeiro',
    nome: 'Bombeiro',
    descricao: 'Conclua uma tarefa urgente.',
    icone: '⚡',
    xpBonus: 30,
    criterio: { metrica: 'urgentes_concluidas', valorMinimo: 1 },
  },
  {
    codigo: 'em_chamas',
    nome: 'Em chamas',
    descricao: 'Mantenha uma sequência de 3 dias.',
    icone: '🔥',
    xpBonus: 30,
    criterio: { metrica: 'streak', valorMinimo: 3 },
  },
  {
    codigo: 'constancia',
    nome: 'Constância',
    descricao: 'Mantenha uma sequência de 7 dias.',
    icone: '🗓️',
    xpBonus: 80,
    criterio: { metrica: 'streak', valorMinimo: 7 },
  },
  {
    codigo: 'veterano',
    nome: 'Veterano',
    descricao: 'Alcance o nível 3.',
    icone: '⭐',
    xpBonus: 100,
    criterio: { metrica: 'nivel', valorMinimo: 3 },
  },
];

async function semearConquistas() {
  await Conquista.bulkWrite(
    CONQUISTAS_INICIAIS.map((conquista) => ({
      updateOne: {
        filter: { codigo: conquista.codigo },
        update: { $setOnInsert: conquista },
        upsert: true,
      },
    }))
  );
}

const AtividadeTarefa = mongoose.model('AtividadeTarefa', atividadeSchema);
const EventoGamificacao = mongoose.model('EventoGamificacao', eventoSchema);
const Conquista = mongoose.model('Conquista', conquistaSchema);
const PerfilGamificacao = mongoose.model('PerfilGamificacao', perfilSchema);
const Anotacao = mongoose.model('Anotacao', anotacaoSchema);
const ConfigQuadro = mongoose.model('ConfigQuadro', configSchema);

module.exports = {
  AtividadeTarefa,
  EventoGamificacao,
  Conquista,
  PerfilGamificacao,
  Anotacao,
  ConfigQuadro,
  semearConquistas,
};
