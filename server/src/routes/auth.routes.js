const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const c = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { z } = require('./schemas');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false });
const email = z.string().trim().toLowerCase().email();

router.post('/register', limiter, validate({
  body: z.object({ email, password: z.string().min(8).max(128), name: z.string().trim().max(80).optional() }),
}), asyncHandler(c.register));

router.post('/login', limiter, validate({
  body: z.object({ email, password: z.string().min(1).max(128) }),
}), asyncHandler(c.login));

router.get('/me', requireAuth, asyncHandler(c.me));

module.exports = router;
