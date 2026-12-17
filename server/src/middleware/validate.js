const HttpError = require('../utils/HttpError');

// validate({ query, params, body }) with zod schemas. Parsed values go to req.valid.
module.exports = (schemas) => (req, res, next) => {
  req.valid = {};
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: [part, ...i.path].join('.'), message: i.message }));
      return next(new HttpError(400, 'Invalid request', details));
    }
    req.valid[part] = result.data;
  }
  next();
};
