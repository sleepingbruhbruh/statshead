const mongoose = require('mongoose');

// Normalized player profile, refreshed whenever player info is fetched from the NBA service.
const playerSchema = new mongoose.Schema(
  {
    playerId: { type: Number, required: true, unique: true },
    name: { type: String, required: true, index: true },
    team: { type: String, default: null },
    teamName: { type: String, default: null },
    teamId: { type: Number, default: null },
    position: { type: String, default: null },
    height: { type: String, default: null },
    weight: { type: String, default: null },
    country: { type: String, default: null },
    birthdate: { type: String, default: null },
    school: { type: String, default: null },
    jersey: { type: String, default: null },
    draftYear: { type: String, default: null },
    draftNumber: { type: String, default: null },
    fromYear: { type: Number, default: null },
    toYear: { type: Number, default: null },
    isActive: { type: Boolean, default: false },
    // Major career awards, e.g. { award: 'NBA Most Valuable Player', label: 'MVP', count: 3, seasons: [...] }
    accolades: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    accoladesFetchedAt: { type: Date, default: null },
    fetchedAt: { type: Date, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Player', playerSchema);
