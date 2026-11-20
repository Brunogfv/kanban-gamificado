const CODIGOS = {
  400: 'VALIDACAO',
  401: 'NAO_AUTENTICADO',
  404: 'NAO_ENCONTRADO',
  409: 'CONFLITO',
  422: 'REGRA_DE_NEGOCIO',
  429: 'MUITAS_REQUISICOES',
};

class HttpError extends Error {
  constructor(status, mensagem, detalhes = []) {
    super(mensagem);
    this.status = status;
    this.codigo = CODIGOS[status] || 'ERRO';
    this.detalhes = detalhes;
  }
}

module.exports = HttpError;
