const paraCamel = (texto) => texto.replace(/_([a-z])/g, (_, letra) => letra.toUpperCase());

function mapear(linha) {
  if (!linha) return linha;
  return Object.fromEntries(
    Object.entries(linha).map(([chave, valor]) => [paraCamel(chave), valor])
  );
}

const mapearLista = (linhas) => linhas.map(mapear);

module.exports = { mapear, mapearLista };
