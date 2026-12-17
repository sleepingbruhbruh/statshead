const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const c = require('../controllers/chat.controller');
const validate = require('../middleware/validate');
const { identify } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { z, objectIdParam } = require('./schemas');

// Each message costs Groq tokens: limit per client.
const sendLimiter = rateLimit({
  windowMs: 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { message: 'Too many messages; wait a minute and try again' },
});

router.use(identify);

router.post('/', sendLimiter, validate({
  body: z.object({
    message: z.string().trim().min(1).max(2000),
    conversationId: z.string().regex(/^[a-f0-9]{24}$/i).optional().nullable(),
  }),
}), asyncHandler(c.send));
router.get('/', asyncHandler(c.list));
router.get('/:id', validate({ params: objectIdParam }), asyncHandler(c.get));
router.delete('/:id', validate({ params: objectIdParam }), asyncHandler(c.remove));

module.exports = router;
