// Mounted at /api: serves /stats/* and /teams/*.
const router = require('express').Router();
const c = require('../controllers/stats.controller');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { z, season, seasonType, idParam, statKey } = require('./schemas');

router.get('/stats/leaders', validate({
  query: z.object({
    stat: statKey.default('pts'),
    season, seasonType,
    perMode: z.enum(['PerGame', 'Totals']).default('PerGame'),
    limit: z.coerce.number().int().min(1).max(500).default(10),
    minGames: z.coerce.number().int().min(0).optional(),
  }),
}), asyncHandler(c.leaders));

// Custom multi-condition filter, e.g. { conditions: [{ stat: "pts", op: "gte", value: 25 }, ...] }
router.post('/stats/query', validate({
  body: z.object({
    conditions: z.array(z.object({ stat: statKey, op: z.enum(['gte', 'gt', 'lte', 'lt', 'eq']), value: z.number() })).min(1).max(8),
    season, seasonType,
    sortBy: statKey.optional(),
    order: z.enum(['asc', 'desc']).optional(),
    limit: z.number().int().min(1).max(100).optional(),
    minGames: z.number().int().min(0).optional(),
  }),
}), asyncHandler(c.query));

router.get('/teams', asyncHandler(c.teams));
router.get('/teams/:id/stats', validate({ params: idParam, query: z.object({ season, seasonType }) }), asyncHandler(c.teamStats));
router.get('/teams/:id/roster', validate({ params: idParam, query: z.object({ season, seasonType }) }), asyncHandler(c.teamRoster));
router.get('/teams/:id/payroll', validate({ params: idParam, query: z.object({ season }) }), asyncHandler(c.teamPayroll));
router.get('/teams/:id/games', validate({ params: idParam, query: z.object({ season, seasonType }) }), asyncHandler(c.teamGames));

module.exports = router;
