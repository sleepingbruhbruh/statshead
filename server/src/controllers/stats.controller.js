const stats = require('../services/statsService');

exports.leaders = async (req, res) => {
  res.json(await stats.getLeaders(req.valid.query));
};

exports.leagueTeams = async (req, res) => {
  const { season, seasonType, perMode } = req.valid.query;
  res.json(await stats.getLeagueTeams(season, seasonType, perMode));
};

exports.query = async (req, res) => {
  res.json(await stats.queryPlayers(req.valid.body));
};

exports.teams = async (req, res) => {
  res.json(await stats.getTeams());
};

exports.teamRoster = async (req, res) => {
  const { season, seasonType } = req.valid.query;
  res.json(await stats.getTeamRoster(req.valid.params.id, season, seasonType));
};

exports.teamGames = async (req, res) => {
  const { season, seasonType } = req.valid.query;
  res.json(await stats.getTeamGames(req.valid.params.id, season, seasonType));
};

exports.teamPayroll = async (req, res) => {
  res.json(await stats.getTeamPayroll(req.valid.params.id, req.valid.query.season));
};

exports.teamStats = async (req, res) => {
  const { season, seasonType } = req.valid.query;
  res.json(await stats.getTeamStats(req.valid.params.id, season, seasonType));
};

exports.standings = async (req, res) => {
  res.json(await stats.getStandings(req.valid.query.season));
};
