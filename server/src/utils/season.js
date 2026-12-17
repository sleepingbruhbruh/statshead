// NBA seasons start in October: Dec 2026 -> "2026-27".
function currentSeason(date = new Date()) {
  const start = date.getMonth() >= 9 ? date.getFullYear() : date.getFullYear() - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}
module.exports = { currentSeason, SEASON_REGEX: /^\d{4}-\d{2}$/ };
