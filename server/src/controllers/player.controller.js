const stats = require('../services/statsService');

exports.search = async (req, res) => {
  const { q, limit } = req.valid.query;
  res.json(await stats.searchPlayers(q, limit));
};

exports.info = async (req, res) => {
  res.json(await stats.getPlayer(req.valid.params.id));
};

exports.seasonStats = async (req, res) => {
  const { season, seasonType } = req.valid.query;
  res.json(await stats.getPlayerSeasonStats(req.valid.params.id, season, seasonType));
};

exports.awards = async (req, res) => {
  res.json(await stats.getPlayerAwards(req.valid.params.id));
};

exports.career = async (req, res) => {
  res.json(await stats.getCareer(req.valid.params.id));
};

exports.games = async (req, res) => {
  const { season, seasonType, limit } = req.valid.query;
  res.json(await stats.getGames(req.valid.params.id, season, seasonType, limit));
};

exports.shots = async (req, res) => {
  const { season, seasonType } = req.valid.query;
  res.json(await stats.getShots(req.valid.params.id, season, seasonType));
};

exports.percentiles = async (req, res) => {
  const { season, seasonType } = req.valid.query;
  res.json(await stats.getPercentiles(req.valid.params.id, season, seasonType));
};

exports.careerPercentiles = async (req, res) => {
  res.json(await stats.getCareerPercentiles(req.valid.params.id));
};

exports.compare =async (req, res) => {
  const { ids, season, seasonType } = req.valid.query;
  res.json(await stats.comparePlayers(ids, season, seasonType));
};

exports.salaries = async (req, res) => {
  res.json(await stats.getPlayerSalaries(req.valid.params.id));
};

exports.list = async (req, res) => {
  res.json(await stats.listPlayers(req.valid.query));
};
