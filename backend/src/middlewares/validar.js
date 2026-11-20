const validar = (esquemas) => (req, _res, next) => {
  try {
    req.dados = {
      params: esquemas.params ? esquemas.params.parse(req.params) : req.params,
      query: esquemas.query ? esquemas.query.parse(req.query) : req.query,
      body: esquemas.body ? esquemas.body.parse(req.body) : req.body,
    };
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = validar;
