const mongoose = require('mongoose');

// One player's major career awards. Loaded for every player by nba-service/scripts/build_awards.py and
// refreshed whenever the player's awards are fetched. `awards` lists the award names, for filtering.
const playerAwardSchema = new mongoose.Schema(
  {
    playerId: { type: Number, required: true, unique: true },
    name: { type: String, default: null },
    // [{ award: 'NBA Most Valuable Player', label: 'MVP', count: 3, seasons: [{ season, team? }] }]
    accolades: { type: [mongoose.Schema.Types.Mixed], default: [] },
    awards: { type: [String], default: [], index: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: 'playerawards', versionKey: false }
);

module.exports = mongoose.model('PlayerAward', playerAwardSchema);
