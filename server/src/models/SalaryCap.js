const mongoose = require('mongoose');

// The league's salary floor, cap, luxury tax line and aprons for a season (USD).
// Written by nba-service/scripts/build_salaries.py from its CAP_FIGURES table.
const salaryCapSchema = new mongoose.Schema(
  {
    season: { type: String, required: true, unique: true },
    minimum: Number,
    cap: Number,
    tax: Number,
    firstApron: Number,
    secondApron: Number,
    updatedAt: { type: Date, required: true },
  },
  { collection: 'salarycaps', versionKey: false }
);

module.exports = mongoose.model('SalaryCap', salaryCapSchema);
