const { z } = require('zod');

const eventosQuery = z.strictObject(
  {
    limite: z.coerce
      .number()
      .int()
      .min(1, 'O limite mínimo é 1.')
      .max(100, 'O limite máximo é 100.')
      .default(20),
  },
  'Parâmetro de consulta desconhecido.'
);

module.exports = { eventosQuery };
