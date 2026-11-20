const { z } = require('zod');

const historicoQuery = z.strictObject(
  {
    tarefaId: z.coerce.number().int().positive('Tarefa inválida.').optional(),
    limite: z.coerce
      .number()
      .int()
      .min(1, 'O limite mínimo é 1.')
      .max(200, 'O limite máximo é 200.')
      .default(50),
  },
  'Parâmetro de consulta desconhecido.'
);

module.exports = { historicoQuery };
