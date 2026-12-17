const mongoose = require('mongoose');

// One per-game stat line per player, season and season type. Missing values stay null, never 0.
const n = { type: Number, default: null };
const playerStatsSchema = new mongoose.Schema(
  {
    playerId: { type: Number, required: true },
    season: { type: String, required: true },
    seasonType: { type: String, enum: ['Regular Season', 'Playoffs'], required: true },
    perMode: { type: String, default: 'PerGame' },
    team: { type: String, default: null },
    age: n, gp: n, gs: n, min: n,
    pts: n, reb: n, ast: n, stl: n, blk: n, tov: n, pf: n, oreb: n, dreb: n,
    fgm: n, fga: n, fg_pct: n, fg3m: n, fg3a: n, fg3_pct: n, ftm: n, fta: n, ft_pct: n,
    fetchedAt: { type: Date, required: true },
  },
  { timestamps: true }
);
playerStatsSchema.index({ playerId: 1, season: 1, seasonType: 1 }, { unique: true });

module.exports = mongoose.model('PlayerStats', playerStatsSchema);
