const { ConfigQuadro } = require('../models/mongo');

function montarConfig(config) {
  return {
    colunas: config.colunas,
    tema: config.tema,
    mostrarConcluidas: config.mostrarConcluidas,
    ordenacaoPadrao: config.ordenacaoPadrao,
    limiteWip: config.limiteWip,
    diasParaArquivar: config.diasParaArquivar ?? null,
  };
}

async function obter(usuarioId) {
  const config = await ConfigQuadro.findOneAndUpdate(
    { usuarioId },
    {},
    { upsert: true, returnDocument: 'after' }
  );

  return montarConfig(config);
}

async function salvar(usuarioId, dados) {
  const config = await ConfigQuadro.findOneAndUpdate(
    { usuarioId },
    { $set: dados },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );

  return montarConfig(config);
}

module.exports = { obter, salvar };
