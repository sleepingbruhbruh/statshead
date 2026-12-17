const mongoose = require('mongoose');

// One team's salary for one player in one season (USD). Loaded by nba-service/scripts/build_salaries.py
// from Basketball-Reference; playerId is null for the few names it could not match to an NBA.com id.
const salarySchema = new mongoose.Schema(
  {
    season: { type: String, required: true },
    teamId: { type: Number, required: true },
    team: { type: String, required: true },
    playerId: { type: Number, default: null },
    player: { type: String, required: true },
    salary: { type: Number, required: true },
    updatedAt: { type: Date, required: true },
  },
  { collection: 'salaries', versionKey: false }
);
salarySchema.index({ playerId: 1 });
salarySchema.index({ teamId: 1, season: 1 });

module.exports = mongoose.model('Salary', salarySchema);
