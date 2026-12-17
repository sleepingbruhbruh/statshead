// Shared zod schemas for request validation.
const { z } = require('zod');
const { SEASON_REGEX } = require('../utils/season');
const { ALL_STATS } = require('../utils/stats');

const season = z.string().regex(SEASON_REGEX, 'Season must look like 2024-25').optional();
const seasonType = z.enum(['Regular Season', 'Playoffs']).optional();
const idParam = z.object({ id: z.coerce.number().int().positive() });
const objectIdParam = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id') });
const statKey = z.enum(ALL_STATS);

module.exports = { z, season, seasonType, idParam, objectIdParam, statKey };
