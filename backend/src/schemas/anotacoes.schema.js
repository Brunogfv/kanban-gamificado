const { z } = require('zod');

const anotacaoIdParam = z.strictObject({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Identificador de anotação inválido.'),
});

const checklistItem = z.strictObject(
  {
    texto: z
      .string()
      .trim()
      .min(1, 'O item do checklist não pode ser vazio.')
      .max(500, 'O item do checklist deve ter no máximo 500 caracteres.'),
    feito: z.boolean().optional(),
  },
  'Campo desconhecido no item do checklist.'
);

const anexo = z.strictObject(
  {
    nome: z
      .string()
      .trim()
      .min(1, 'O nome do anexo é obrigatório.')
      .max(255, 'O nome do anexo deve ter no máximo 255 caracteres.'),
    url: z
      .string()
      .trim()
      .max(2000, 'A URL deve ter no máximo 2000 caracteres.')
      .pipe(z.url('URL do anexo inválida.')),
    tipo: z.string().trim().max(100, 'O tipo deve ter no máximo 100 caracteres.').optional(),
  },
  'Campo desconhecido no anexo.'
);

const texto = z
  .string()
  .trim()
  .min(1, 'O texto é obrigatório.')
  .max(5000, 'O texto deve ter no máximo 5000 caracteres.');

const checklist = z.array(checklistItem).max(50, 'No máximo 50 itens de checklist.');
const anexos = z.array(anexo).max(10, 'No máximo 10 anexos.');

const criarAnotacaoBody = z.strictObject(
  {
    texto,
    checklist: checklist.optional(),
    anexos: anexos.optional(),
  },
  'Campo desconhecido no corpo da requisição.'
);

const editarAnotacaoBody = z
  .strictObject(
    {
      texto: texto.optional(),
      checklist: checklist.optional(),
      anexos: anexos.optional(),
    },
    'Campo desconhecido no corpo da requisição.'
  )
  .refine((dados) => Object.keys(dados).length > 0, 'Informe ao menos um campo para editar.');

module.exports = { anotacaoIdParam, criarAnotacaoBody, editarAnotacaoBody };
