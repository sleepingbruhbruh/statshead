// Mounted at /api: serves /stats/*, /teams/* and /standings.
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

// Every team's stats for a season; the client ranks and sorts them (there are only 30).
router.get('/stats/teams', validate({
  query: z.object({ season, seasonType, perMode: z.enum(['PerGame', 'Totals']).default('PerGame') }),
}), asyncHandler(c.leagueTeams));

// Custom multi-condition filter, e.g. { conditions: [{ stat: "pts", op: "gte", value: 25 }, ...] }
router.post('/stats/query', validate({
  body: z.object({
    conditions: z.array(z.object({ stat: statKey, op: z.enum(['gte', 'gt', 'lte', 'lt', 'eq']), value: z.number() })).min(1).max(8),
    season, seasonType,
    sortBy: statKey.optional(),
    order: z.enum(['asc', 'desc']).optional(),
    limit: z.number().int().min(1).max(500).optional(),
    minGames: z.number().int().min(0).optional(),
    // Same tags as GET /players: only players the directory would list for them are searched.
    scope: z.enum(['current', 'all']).optional(),
    position: z.enum(['G', 'F', 'C']).optional(),
    team: z.string().trim().toUpperCase().regex(/^[A-Z]{2,4}$/, 'Team must be an abbreviation like BOS').optional(),
    award: z.string().trim().min(3).max(80).optional(),
    awards: z.array(z.object({ award: z.string().min(3).max(80), min: z.number().int().min(1).max(99) })).max(8).optional(),
  }),
}), asyncHandler(c.query));

router.get('/standings', validate({ query: z.object({ season }) }), asyncHandler(c.standings));
router.get('/teams', asyncHandler(c.teams));
router.get('/teams/:id/stats', validate({ params: idParam, query: z.object({ season, seasonType }) }), asyncHandler(c.teamStats));
router.get('/teams/:id/roster', validate({ params: idParam, query: z.object({ season, seasonType }) }), asyncHandler(c.teamRoster));
router.get('/teams/:id/payroll', validate({ params: idParam, query: z.object({ season }) }), asyncHandler(c.teamPayroll));
router.get('/teams/:id/games', validate({ params: idParam, query: z.object({ season, seasonType }) }), asyncHandler(c.teamGames));

module.exports = router;
