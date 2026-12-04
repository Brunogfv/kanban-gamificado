const { z } = require('zod');

const status = z.enum(['a_fazer', 'em_andamento', 'concluida']);

const colunas = z
  .array(status)
  .min(1, 'Informe ao menos uma coluna.')
  .max(5, 'No máximo 5 colunas.')
  .refine((lista) => new Set(lista).size === lista.length, 'Não repita colunas.');

const salvarConfigBody = z
  .strictObject(
    {
      colunas: colunas.optional(),
      tema: z.enum(['claro', 'escuro']).optional(),
      mostrarConcluidas: z.boolean().optional(),
      ordenacaoPadrao: z.enum(['posicao', 'prazo', 'prioridade']).optional(),
      limiteWip: z
        .number()
        .int()
        .min(1, 'O limite WIP mínimo é 1.')
        .max(50, 'O limite WIP máximo é 50.')
        .optional(),
      diasParaArquivar: z
        .number()
        .int()
        .min(1, 'O período mínimo é 1 dia.')
        .max(365, 'O período máximo é 365 dias.')
        .nullable()
        .optional(),
    },
    'Campo desconhecido no corpo da requisição.'
  )
  .refine((dados) => Object.keys(dados).length > 0, 'Informe ao menos um campo para salvar.');

module.exports = { salvarConfigBody };
