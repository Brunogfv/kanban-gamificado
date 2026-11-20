const { z } = require('zod');

const email = z.string().trim().pipe(z.email('E-mail inválido.'));

const cadastroBody = z.strictObject(
  {
    nome: z
      .string()
      .trim()
      .min(2, 'O nome deve ter no mínimo 2 caracteres.')
      .max(100, 'O nome deve ter no máximo 100 caracteres.'),
    email,
    senha: z
      .string()
      .min(8, 'A senha deve ter no mínimo 8 caracteres.')
      .max(72, 'A senha deve ter no máximo 72 caracteres.'),
  },
  'Campo desconhecido no corpo da requisição.'
);

const loginBody = z.strictObject(
  {
    email,
    senha: z
      .string()
      .min(1, 'Informe a senha.')
      .max(72, 'A senha deve ter no máximo 72 caracteres.'),
  },
  'Campo desconhecido no corpo da requisição.'
);

module.exports = { cadastroBody, loginBody };
