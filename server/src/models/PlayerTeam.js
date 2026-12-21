const mongoose = require('mongoose');

// Which teams a player has played for. Loaded for every player by nba-service/scripts/build_teams.py.
// `stints` are unbroken runs of seasons with one franchise; `teamIds` lists the franchises, for filtering.
const playerTeamSchema = new mongoose.Schema(
  {
    playerId: { type: Number, required: true, unique: true },
    name: { type: String, default: null },
    // [{ teamId, team: 'SEA', from: '2007-08', to: '2007-08' }, ...] oldest first
    stints: { type: [mongoose.Schema.Types.Mixed], default: [] },
    teamIds: { type: [Number], default: [], index: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: 'playerteams', versionKey: false }
);

module.exports = mongoose.model('PlayerTeam', playerTeamSchema);
