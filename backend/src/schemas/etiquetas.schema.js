const { z } = require('zod');

const idParam = z.strictObject({
  id: z.coerce.number().int().positive('Identificador inválido.'),
});

const cor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Cor deve estar no formato #RRGGBB.');

const nome = z
  .string()
  .trim()
  .min(1, 'O nome é obrigatório.')
  .max(50, 'O nome deve ter no máximo 50 caracteres.');

const criarEtiquetaBody = z.strictObject(
  {
    nome,
    cor: cor.optional(),
  },
  'Campo desconhecido no corpo da requisição.'
);

const editarEtiquetaBody = z
  .strictObject(
    {
      nome: nome.optional(),
      cor: cor.optional(),
    },
    'Campo desconhecido no corpo da requisição.'
  )
  .refine((dados) => Object.keys(dados).length > 0, 'Informe ao menos um campo para editar.');

module.exports = { idParam, criarEtiquetaBody, editarEtiquetaBody };
