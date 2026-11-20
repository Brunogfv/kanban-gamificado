const { z } = require('zod');

const diasQuery = z.strictObject(
  {
    dias: z.coerce
      .number()
      .int()
      .min(1, 'O período mínimo é 1 dia.')
      .max(365, 'O período máximo é 365 dias.')
      .default(30),
  },
  'Parâmetro de consulta desconhecido.'
);

module.exports = { diasQuery };
