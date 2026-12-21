"""Career stats, league-wide player stats (basic + advanced merged) and team stats."""
from fastapi import APIRouter, HTTPException, Query
from nba_api.stats.endpoints import leaguedashplayerstats, leaguedashteamstats, leaguestandingsv3, playercareerstats
from nba_api.stats.static import teams as static_teams

from .schemas import SEASON_PATTERN, PerMode, SeasonType
from .utils import ADVANCED_COLUMNS, STAT_COLUMNS, call_nba, call_nba_player, clean, current_season, pick

router = APIRouter(tags=["statistics"])


def _season_row(r: dict) -> dict:
    return {
        "season": r["SEASON_ID"],
        "team": clean(r.get("TEAM_ABBREVIATION")),
        "team_id": clean(r.get("TEAM_ID")) or None,  # 0 on the TOT row
        "age": clean(r.get("PLAYER_AGE")),
        **pick(r, STAT_COLUMNS),
    }


def _career_rows(rows: list[dict]) -> list[dict]:
    """Normalize season rows, one per season. A traded player has one row per team plus a
    'TOT' row; the TOT row is kept and the per-team rows go in its 'splits', in order played."""
    out = []
    totals = {r["SEASON_ID"]: _season_row(r) for r in rows if r.get("TEAM_ABBREVIATION") == "TOT"}
    for total in totals.values():
        total["splits"] = []
    for r in rows:
        if r.get("TEAM_ABBREVIATION") == "TOT":
            out.append(totals[r["SEASON_ID"]])
        elif r["SEASON_ID"] in totals:
            totals[r["SEASON_ID"]]["splits"].append(_season_row(r))
        else:
            out.append(_season_row(r))
    return out


def _total_row(rows: list[dict]) -> dict | None:
    return {**pick(rows[0], STAT_COLUMNS)} if rows else None


@router.get("/players/{player_id}/career")
def player_career(player_id: int):
    data = call_nba_player(playercareerstats.PlayerCareerStats, player_id, per_mode36="PerGame")
    regular = _career_rows(data.get("SeasonTotalsRegularSeason") or [])
    if not regular and not data.get("SeasonTotalsPostSeason"):
        raise HTTPException(status_code=404, detail="No career statistics for this player")
    return {
        "player_id": player_id,
        "per_mode": "PerGame",
        "regular_season": regular,
        "playoffs": _career_rows(data.get("SeasonTotalsPostSeason") or []),
        "career_regular_season": _total_row(data.get("CareerTotalsRegularSeason") or []),
        "career_playoffs": _total_row(data.get("CareerTotalsPostSeason") or []),
    }


def _league_dash(endpoint, season: str, season_type: str, measure: str, per_mode: str = "PerGame") -> list[dict]:
    data = call_nba(endpoint, season=season, season_type_all_star=season_type,
                    per_mode_detailed=per_mode, measure_type_detailed_defense=measure)
    return next(iter(data.values()), [])


@router.get("/league/players")
def league_players(season: str = Query(None, pattern=SEASON_PATTERN),
                   season_type: SeasonType = "Regular Season",
                   per_mode: PerMode = "PerGame"):
    """Every player's basic (per-game or season totals) + advanced stats for a season, merged by player id.
    Advanced stats are rates, so they are the same in either mode."""
    season = season or current_season()
    basic = _league_dash(leaguedashplayerstats.LeagueDashPlayerStats, season, season_type, "Base", per_mode)
    advanced = {r["PLAYER_ID"]: r for r in
                _league_dash(leaguedashplayerstats.LeagueDashPlayerStats, season, season_type, "Advanced")}
    rows = []
    for r in basic:
        adv = advanced.get(r["PLAYER_ID"], {})
        rows.append({
            "id": r["PLAYER_ID"],
            "name": r["PLAYER_NAME"],
            "team": clean(r.get("TEAM_ABBREVIATION")),
            "age": clean(r.get("AGE")),
            **pick(r, STAT_COLUMNS),
            **pick(adv, ADVANCED_COLUMNS),
        })
    return {"season": season, "season_type": season_type, "per_mode": per_mode, "rows": rows}


@router.get("/league/teams")
def league_teams(season: str = Query(None, pattern=SEASON_PATTERN),
                 season_type: SeasonType = "Regular Season",
                 per_mode: PerMode = "PerGame"):
    """All 30 teams' basic (per-game or season totals) + advanced stats for a season, merged by team id.
    Advanced stats are rates, so they are the same in either mode."""
    season = season or current_season()
    basic = _league_dash(leaguedashteamstats.LeagueDashTeamStats, season, season_type, "Base", per_mode)
    if not basic:
        raise HTTPException(status_code=404, detail="No team statistics for this season")
    advanced = {r["TEAM_ID"]: r for r in
                _league_dash(leaguedashteamstats.LeagueDashTeamStats, season, season_type, "Advanced")}
    abbreviations = {t["id"]: t["abbreviation"] for t in static_teams.get_teams()}
    rows = []
    for r in basic:
        rows.append({
            "id": r["TEAM_ID"],
            "name": r["TEAM_NAME"],
            "team": abbreviations.get(r["TEAM_ID"]),
            "w": clean(r.get("W")), "l": clean(r.get("L")), "w_pct": clean(r.get("W_PCT")),
            **pick(r, STAT_COLUMNS),
            **pick(advanced.get(r["TEAM_ID"], {}), ADVANCED_COLUMNS, percent_scale=False),
        })
    return {"season": season, "season_type": season_type, "per_mode": per_mode, "rows": rows}


@router.get("/teams")
def list_teams():
    return [{"id": t["id"], "name": t["full_name"], "abbreviation": t["abbreviation"],
             "city": t["city"], "nickname": t["nickname"], "year_founded": t["year_founded"]}
            for t in static_teams.get_teams()]


def _ranks(row: dict, mapping: dict) -> dict:
    """League rank (1 = best, as NBA.com ranks it) for each stat that has a <COL>_RANK column."""
    return {name: clean(row.get(f"{src}_RANK")) for src, name in mapping.items() if f"{src}_RANK" in row}


@router.get("/teams/{team_id}/stats")
def team_stats(team_id: int, season: str = Query(None, pattern=SEASON_PATTERN),
               season_type: SeasonType = "Regular Season"):
    season = season or current_season()
    basic_all = _league_dash(leaguedashteamstats.LeagueDashTeamStats, season, season_type, "Base")
    basic = [r for r in basic_all if r["TEAM_ID"] == team_id]
    if not basic:
        raise HTTPException(status_code=404, detail="No statistics for this team and season")
    adv = [r for r in _league_dash(leaguedashteamstats.LeagueDashTeamStats, season, season_type, "Advanced")
           if r["TEAM_ID"] == team_id]
    r = basic[0]
    ranks = {**_ranks(r, {**STAT_COLUMNS, "W_PCT": "w_pct"}), **(_ranks(adv[0], ADVANCED_COLUMNS) if adv else {})}
    return {
        "id": team_id,
        "name": r.get("TEAM_NAME"),
        "season": season,
        "season_type": season_type,
        "per_mode": "PerGame",
        "w": clean(r.get("W")), "l": clean(r.get("L")), "w_pct": clean(r.get("W_PCT")),
        **pick(r, STAT_COLUMNS),
        **(pick(adv[0], ADVANCED_COLUMNS, percent_scale=False) if adv else {}),
        "ranks": {k: v for k, v in ranks.items() if v is not None},
        "teams_in_league": len(basic_all),
    }


@router.get("/standings")
def standings(season: str = Query(None, pattern=SEASON_PATTERN)):
    """Regular-season standings for every team, with conference/division rank and records."""
    season = season or current_season()
    rows = call_nba(leaguestandingsv3.LeagueStandingsV3, season=season).get("Standings") or []
    if not rows:
        raise HTTPException(status_code=404, detail="No standings for this season")
    teams = []
    for r in rows:
        teams.append({
            "id": r["TeamID"],
            "name": f'{r.get("TeamCity")} {r.get("TeamName")}'.strip(),
            "conference": clean(r.get("Conference")), "division": clean(r.get("Division")),
            "conf_rank": clean(r.get("PlayoffRank")), "div_rank": clean(r.get("DivisionRank")),
            "w": clean(r.get("WINS")), "l": clean(r.get("LOSSES")), "w_pct": clean(r.get("WinPCT")),
            "conf_gb": clean(r.get("ConferenceGamesBack")), "div_gb": clean(r.get("DivisionGamesBack")),
            "home": clean(r.get("HOME")), "road": clean(r.get("ROAD")), "l10": clean(r.get("L10")),
            "conf_record": clean(r.get("ConferenceRecord")), "div_record": clean(r.get("DivisionRecord")),
            "ppg": clean(r.get("PointsPG")), "opp_ppg": clean(r.get("OppPointsPG")), "diff": clean(r.get("DiffPointsPG")),
            "streak": clean(r.get("strCurrentStreak")), "clinch": clean((r.get("ClinchIndicator") or "").strip(" -")),
        })
    return {"season": season, "teams": teams}
