// Express 5 forwards rejected promises itself; this wrapper keeps controllers uniform and explicit.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
