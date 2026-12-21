"""Player game logs."""
from datetime import datetime

from fastapi import APIRouter, Query
from nba_api.stats.endpoints import playergamelog, shotchartdetail

from .schemas import SEASON_PATTERN, SeasonType
from .utils import STAT_COLUMNS, call_nba_player, clean, current_season, pick

router = APIRouter(tags=["games"])


def _iso(date_str: str | None) -> str | None:
    for fmt in ("%b %d, %Y", "%Y-%m-%d", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(date_str, fmt).date().isoformat()
        except (TypeError, ValueError):
            continue
    return date_str


@router.get("/players/{player_id}/games")
def player_games(player_id: int, season: str = Query(None, pattern=SEASON_PATTERN),
                 season_type: SeasonType = "Regular Season"):
    season = season or current_season()
    data = call_nba_player(playergamelog.PlayerGameLog, player_id, season=season,
                    season_type_all_star=season_type)
    games = [{
        "game_id": r.get("Game_ID"),
        "date": _iso(r.get("GAME_DATE")),
        "matchup": clean(r.get("MATCHUP")),
        "result": clean(r.get("WL")),
        **pick(r, STAT_COLUMNS),
    } for r in data.get("PlayerGameLog") or []]
    return {"player_id": player_id, "season": season, "season_type": season_type, "games": games}


# Zones in court order (rim outward) for the shot chart summary.
_ZONES = ["Restricted Area", "In The Paint (Non-RA)", "Mid-Range",
          "Left Corner 3", "Right Corner 3", "Above the Break 3", "Backcourt"]


@router.get("/players/{player_id}/shots")
def player_shots(player_id: int, season: str = Query(None, pattern=SEASON_PATTERN),
                 season_type: SeasonType = "Regular Season"):
    """Every field-goal attempt for a season. x/y are in tenths of a foot with the hoop at (0, 0)
    and the baseline at y = -47.5, as NBA.com reports them."""
    season = season or current_season()
    data = call_nba_player(shotchartdetail.ShotChartDetail, player_id, team_id=0,
                           season_nullable=season, season_type_all_star=season_type,
                           context_measure_simple="FGA")
    # League FG% by fine zone (basic + area + range), so every shot has an expected value.
    league, league_fine, league_freq = {}, {}, {}
    league_total = sum((r.get("FGA") or 0) for r in data.get("LeagueAverages") or [])
    for r in data.get("LeagueAverages") or []:
        fga, fgm = r.get("FGA") or 0, r.get("FGM") or 0
        z = league.setdefault(r.get("SHOT_ZONE_BASIC"), {"fga": 0, "fgm": 0})
        z["fga"] += fga
        z["fgm"] += fgm
        if fga:
            key = (r.get("SHOT_ZONE_BASIC"), r.get("SHOT_ZONE_AREA"), r.get("SHOT_ZONE_RANGE"))
            league_fine[key] = fgm / fga
            league_freq[key] = fga / league_total  # share of all league attempts taken from this fine zone

    shots, zones = [], {z: {"fga": 0, "fgm": 0} for z in _ZONES}
    for r in data.get("Shot_Chart_Detail") or []:
        made = bool(r.get("SHOT_MADE_FLAG"))
        zone = r.get("SHOT_ZONE_BASIC")
        fine = (zone, r.get("SHOT_ZONE_AREA"), r.get("SHOT_ZONE_RANGE"))
        lg = league_fine.get(fine)
        lgf = league_freq.get(fine)
        shots.append({"fz": "|".join(str(p) for p in fine),
                      "lgf": round(lgf, 5) if lgf is not None else None,
                      "x": r.get("LOC_X"), "y": r.get("LOC_Y"), "made": made,
                      "three": r.get("SHOT_TYPE") == "3PT Field Goal",
                      "zone": zone, "dist": clean(r.get("SHOT_DISTANCE")),
                      "type": clean(r.get("ACTION_TYPE")),
                      "lg": round(lg, 3) if lg is not None else None})
        z = zones.setdefault(zone, {"fga": 0, "fgm": 0})
        z["fga"] += 1
        z["fgm"] += made

    def ratio(m, a):
        return round(m / a, 3) if a else None

    summary = [{"zone": name, "fga": z["fga"], "fgm": z["fgm"], "fg_pct": ratio(z["fgm"], z["fga"]),
                "league_fg_pct": ratio(league.get(name, {}).get("fgm", 0), league.get(name, {}).get("fga", 0))}
               for name, z in zones.items() if z["fga"]]
    return {"player_id": player_id, "season": season, "season_type": season_type,
            "shots": shots, "zones": summary}
