const router = require('express').Router();
const c = require('../controllers/player.controller');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { z, season, seasonType, idParam } = require('./schemas');

// Paginated directory: ?scope=current|all&position=G|F|C&team=BOS&award=NBA Most Valuable Player&awards=NBA All-Star:5&page=1&limit=20
router.get('/', validate({
  query: z.object({
    scope: z.enum(['current', 'all']).optional(),
    position: z.preprocess((v) => (typeof v === 'string' ? v.toUpperCase() : v), z.enum(['G', 'F', 'C']).optional()),
    team: z.string().trim().toUpperCase().regex(/^[A-Z]{2,4}$/, 'Team must be an abbreviation like BOS').optional(),
    award: z.string().trim().min(3).max(80).optional(),
    // Several accolades, each with how many times it was won: awards=NBA Most Valuable Player:2,NBA All-Star:5
    awards: z.string().max(600).transform((v) => v.split(',').filter(Boolean).map((part) => {
      const i = part.lastIndexOf(':');
      return { award: part.slice(0, i).trim(), min: Number(part.slice(i + 1)) };
    })).pipe(z.array(z.object({ award: z.string().min(3).max(80), min: z.number().int().min(1).max(99) })).min(1).max(8)).optional(),
    sort: z.enum(['name_desc', 'debut_desc', 'debut_asc']).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
}), asyncHandler(c.list));

router.get('/search', validate({
  query: z.object({ q: z.string().trim().min(2).max(60), limit: z.coerce.number().int().min(1).max(50).optional() }),
}), asyncHandler(c.search));

// Before /:id so "compare" is not read as an id.
router.get('/compare', validate({
  query: z.object({
    ids: z.string()
      .transform((s) => [...new Set(s.split(',').map((x) => Number(x.trim())))])
      .pipe(z.array(z.number().int().positive()).min(2, 'Give 2-5 player ids').max(5, 'Give 2-5 player ids')),
    season, seasonType,
  }),
}), asyncHandler(c.compare));

router.get('/:id', validate({ params: idParam }), asyncHandler(c.info));
router.get('/:id/stats', validate({ params: idParam, query: z.object({ season, seasonType }) }), asyncHandler(c.seasonStats));
router.get('/:id/percentiles', validate({ params: idParam, query: z.object({ season, seasonType }) }), asyncHandler(c.percentiles));
router.get('/:id/shots', validate({ params: idParam, query: z.object({ season, seasonType }) }), asyncHandler(c.shots));
router.get('/:id/awards', validate({ params: idParam }), asyncHandler(c.awards));
router.get('/:id/salaries', validate({ params: idParam }), asyncHandler(c.salaries));
router.get('/:id/career', validate({ params: idParam }), asyncHandler(c.career));
router.get('/:id/career/percentiles', validate({ params: idParam }), asyncHandler(c.careerPercentiles));
router.get('/:id/games', validate({
  params: idParam,
  query: z.object({ season, seasonType, limit: z.coerce.number().int().min(1).max(100).optional() }),
}), asyncHandler(c.games));

module.exports = router;
