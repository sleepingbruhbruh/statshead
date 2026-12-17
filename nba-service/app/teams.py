"""Team pages: season roster (with per-game stats for the team) and team game logs."""
from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from nba_api.stats.endpoints import commonteamroster, teamgamelogs, teamplayerdashboard
from nba_api.stats.static import teams as static_teams

from .schemas import SEASON_PATTERN, SeasonType
from .utils import STAT_COLUMNS, call_nba, clean, current_season, pick

router = APIRouter(prefix="/teams", tags=["teams"])

_TEAM_IDS = {t["id"] for t in static_teams.get_teams()}


def _check_team(team_id: int):
    if team_id not in _TEAM_IDS:
        raise HTTPException(status_code=404, detail=f"No NBA team with id {team_id}")


def _no_attempts_no_pct(row: dict) -> dict:
    """NBA.com reports 0.0 FG% for 0 attempts; that is 'no data', not 0 %."""
    for made, att, p in (("fgm", "fga", "fg_pct"), ("fg3m", "fg3a", "fg3_pct"), ("ftm", "fta", "ft_pct")):
        if p in row and not row.get(att):
            row[p] = None
    return row


def _birthdate(text):
    try:
        return datetime.strptime(text, "%b %d, %Y").date().isoformat()
    except (TypeError, ValueError):
        return None


@router.get("/{team_id}/roster")
def team_roster(team_id: int, season: str = Query(None, pattern=SEASON_PATTERN),
                season_type: SeasonType = "Regular Season"):
    """The team's listed roster for a season, each player's per-game stats for this team, and
    players who played for the team that season but are not on the listed roster (on_roster: false)."""
    _check_team(team_id)
    season = season or current_season()
    roster = call_nba(commonteamroster.CommonTeamRoster, team_id=team_id, season=season)
    dash = call_nba(teamplayerdashboard.TeamPlayerDashboard, team_id=team_id, season=season,
                    season_type_all_star=season_type, per_mode_detailed="PerGame")
    stats = {r["PLAYER_ID"]: _no_attempts_no_pct(pick(r, STAT_COLUMNS))
             for r in dash.get("PlayersSeasonTotals") or []}

    players = []
    for r in roster.get("CommonTeamRoster") or []:
        pid = r.get("PLAYER_ID")
        players.append({
            "id": pid, "name": clean(r.get("PLAYER")), "on_roster": True,
            "jersey": clean(r.get("NUM")), "position": clean(r.get("POSITION")),
            "height": clean(r.get("HEIGHT")), "weight": clean(r.get("WEIGHT")),
            "age": clean(r.get("AGE")), "birthdate": _birthdate(r.get("BIRTH_DATE")),
            "exp": clean(r.get("EXP")), "school": clean(r.get("SCHOOL")),
            "how_acquired": clean(r.get("HOW_ACQUIRED")),
            "stats": stats.pop(pid, None),
        })
    for r in dash.get("PlayersSeasonTotals") or []:
        if r["PLAYER_ID"] in stats:  # played for the team, not on the listed roster
            players.append({"id": r["PLAYER_ID"], "name": clean(r.get("PLAYER_NAME")), "on_roster": False,
                            "stats": stats[r["PLAYER_ID"]]})

    coaches = [{"id": c.get("COACH_ID"), "name": clean(c.get("COACH_NAME")), "type": clean(c.get("COACH_TYPE"))}
               for c in roster.get("Coaches") or []]
    return {"team_id": team_id, "season": season, "season_type": season_type,
            "players": players, "coaches": coaches}


_ADVANCED_GAME_COLUMNS = {"OFF_RATING": "off_rating", "DEF_RATING": "def_rating", "NET_RATING": "net_rating",
                          "PACE": "pace", "POSS": "poss", "TS_PCT": "ts_pct", "EFG_PCT": "efg_pct"}


@router.get("/{team_id}/games")
def team_games(team_id: int, season: str = Query(None, pattern=SEASON_PATTERN),
               season_type: SeasonType = "Regular Season"):
    """Every game of a season, newest first: box score, opponent score, running record and
    per-game offensive/defensive/net rating, pace and possessions."""
    _check_team(team_id)
    season = season or current_season()
    common = dict(team_id_nullable=team_id, season_nullable=season, season_type_nullable=season_type)
    base = call_nba(teamgamelogs.TeamGameLogs, **common).get("TeamGameLogs") or []
    adv = {r["GAME_ID"]: r for r in
           call_nba(teamgamelogs.TeamGameLogs, measure_type_player_game_logs_nullable="Advanced", **common)
           .get("TeamGameLogs") or []}

    games = []
    for r in base:
        stats = pick(r, STAT_COLUMNS)
        stats.pop("gp", None)
        stats.pop("gs", None)
        pts, pm = stats.get("pts"), stats.get("plus_minus")
        games.append({
            "game_id": r.get("GAME_ID"),
            "date": (clean(r.get("GAME_DATE")) or "")[:10] or None,
            "matchup": clean(r.get("MATCHUP")),
            "result": clean(r.get("WL")),
            **stats,
            "opp_pts": round(pts - pm) if pts is not None and pm is not None else None,
            **pick(adv.get(r.get("GAME_ID"), {}), _ADVANCED_GAME_COLUMNS),
        })

    # Running record, oldest game first.
    games.sort(key=lambda g: (g["date"] or "", g["game_id"] or ""))
    w = l = 0
    for g in games:
        w += g["result"] == "W"
        l += g["result"] == "L"
        g["record"] = f"{w}-{l}"
    games.reverse()
    return {"team_id": team_id, "season": season, "season_type": season_type, "games": games}
