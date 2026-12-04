const { z } = require('zod');

const prioridade = z.enum(['baixa', 'media', 'alta', 'urgente']);
const status = z.enum(['a_fazer', 'em_andamento', 'concluida']);

const idParam = z.strictObject({
  id: z.coerce.number().int().positive('Identificador inválido.'),
});

const prazo = z.union([z.null(), z.coerce.date()]);

const titulo = z
  .string()
  .trim()
  .min(1, 'O título é obrigatório.')
  .max(150, 'O título deve ter no máximo 150 caracteres.');

const etiquetaIds = z
  .array(z.number().int().positive('Identificador de etiqueta inválido.'))
  .max(20, 'No máximo 20 etiquetas por tarefa.');

const criarTarefaBody = z.strictObject(
  {
    titulo,
    descricao: z.string().max(5000, 'A descrição deve ter no máximo 5000 caracteres.').nullish(),
    prioridade: prioridade.optional(),
    prazo: prazo.optional(),
    tarefaPaiId: z.number().int().positive('Tarefa pai inválida.').nullish(),
    etiquetaIds: etiquetaIds.optional(),
  },
  'Campo desconhecido no corpo da requisição.'
);

const editarTarefaBody = z
  .strictObject(
    {
      titulo: titulo.optional(),
      descricao: z
        .string()
        .max(5000, 'A descrição deve ter no máximo 5000 caracteres.')
        .nullable()
        .optional(),
      prioridade: prioridade.optional(),
      prazo: prazo.optional(),
      etiquetaIds: etiquetaIds.optional(),
    },
    'Campo desconhecido no corpo da requisição.'
  )
  .refine((dados) => Object.keys(dados).length > 0, 'Informe ao menos um campo para editar.');

const listarTarefasQuery = z.strictObject(
  {
    status: status.optional(),
    prioridade: prioridade.optional(),
    etiquetaId: z.coerce.number().int().positive('Etiqueta inválida.').optional(),
    busca: z.string().trim().max(150, 'A busca deve ter no máximo 150 caracteres.').optional(),
    arquivadas: z
      .enum(['true', 'false'], 'O filtro de arquivadas deve ser true ou false.')
      .transform((valor) => valor === 'true')
      .optional(),
  },
  'Parâmetro de consulta desconhecido.'
);

const moverTarefaBody = z.strictObject(
  {
    status: z.enum(
      ['a_fazer', 'em_andamento'],
      'Status inválido para mover. Use a_fazer ou em_andamento.'
    ),
    posicao: z.number().int().min(0, 'A posição deve ser um inteiro maior ou igual a 0.'),
  },
  'Campo desconhecido no corpo da requisição.'
);

module.exports = {
  idParam,
  criarTarefaBody,
  editarTarefaBody,
  listarTarefasQuery,
  moverTarefaBody,
};
