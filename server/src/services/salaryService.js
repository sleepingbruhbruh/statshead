// Player salaries and team payrolls, read from the salaries and salarycaps collections
// (filled by nba-service/scripts/build_salaries.py).
const Salary = require('../models/Salary');
const SalaryCap = require('../models/SalaryCap');
const HttpError = require('../utils/HttpError');
const { currentSeason } = require('../utils/season');

// NBA.com's 30 franchise ids are consecutive.
const isNbaTeam = (id) => id >= 1610612737 && id <= 1610612766;

const seasonsCovered = async () => (await Salary.distinct('season')).sort().reverse();

const latest = (docs) => docs.reduce((max, d) => (d.updatedAt > max ? d.updatedAt : max), null);

// { playerId, seasonsCovered, salaries: [{ season, team_id, team, salary, league_rank, players_ranked }],
//   caps: { [season]: salary cap (USD) }, lastUpdated }
// A traded player is listed with the team they ended the season with, at the full salary; a player waived and
// signed elsewhere has a row per team with what that team paid. league_rank ranks the season's sum per player.
async function getPlayerSalaries(id) {
  const [rows, covered] = await Promise.all([
    Salary.find({ playerId: id }).sort({ season: -1 }).lean(),
    seasonsCovered(),
  ]);
  const seasons = [...new Set(rows.map((r) => r.season))];
  const [totals, capDocs] = await Promise.all([
    Salary.aggregate([
      { $match: { season: { $in: seasons }, playerId: { $ne: null } } },
      { $group: { _id: { season: '$season', playerId: '$playerId' }, total: { $sum: '$salary' } } },
    ]),
    SalaryCap.find({ season: { $in: seasons } }, { season: 1, cap: 1 }).lean(),
  ]);
  const caps = Object.fromEntries(capDocs.filter((c) => c.cap).map((c) => [c.season, c.cap]));
  const ranks = {};
  for (const season of seasons) {
    const pool = totals.filter((t) => t._id.season === season);
    const mine = pool.find((t) => t._id.playerId === id);
    // Ties are broken by the higher player id, as the old ranking did.
    const above = pool.filter((t) => t.total > mine.total || (t.total === mine.total && t._id.playerId > id)).length;
    ranks[season] = { league_rank: above + 1, players_ranked: pool.length };
  }
  return {
    playerId: id,
    seasonsCovered: covered,
    salaries: rows.map((r) => ({ season: r.season, team_id: r.teamId, team: r.team, salary: r.salary, ...ranks[r.season] })),
    caps,
    lastUpdated: latest(rows),
  };
}

// { teamId, season, seasonsCovered, total, cap: { minimum, cap, tax, first_apron, second_apron } | null,
//   players: [{ id, name, salary }], lastUpdated }
async function getTeamPayroll(id, season = currentSeason()) {
  if (!isNbaTeam(id)) throw new HttpError(404, `No NBA team with id ${id}`);
  const [rows, cap, covered] = await Promise.all([
    Salary.find({ teamId: id, season }).sort({ salary: -1 }).lean(),
    SalaryCap.findOne({ season }).lean(),
    seasonsCovered(),
  ]);
  return {
    teamId: id,
    season,
    seasonsCovered: covered,
    total: rows.length ? rows.reduce((sum, r) => sum + r.salary, 0) : null,
    cap: cap && { minimum: cap.minimum, cap: cap.cap, tax: cap.tax, first_apron: cap.firstApron, second_apron: cap.secondApron },
    players: rows.map((r) => ({ id: r.playerId, name: r.player, salary: r.salary })),
    lastUpdated: latest(rows),
  };
}

module.exports = { getPlayerSalaries, getTeamPayroll };
