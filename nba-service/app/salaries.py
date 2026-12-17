"""Player salaries and team payrolls from data/salaries.csv (built by scripts/build_salaries.py
from Basketball-Reference) plus the league's cap figures from data/cap_figures.csv.
Both files are read once at startup; restart the service after rebuilding them."""
import csv
from pathlib import Path

from fastapi import APIRouter, HTTPException, Query
from nba_api.stats.static import teams as static_teams

from .schemas import SEASON_PATTERN
from .utils import current_season

router = APIRouter(prefix="/salaries", tags=["salaries"])

DATA = Path(__file__).resolve().parent.parent / "data"
_TEAM_IDS = {t["id"] for t in static_teams.get_teams()}


def _read(name: str) -> list[dict]:
    path = DATA / name
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


_ROWS = [{"season": r["season"], "team_id": int(r["team_id"]), "team": r["team"],
          "player_id": int(r["player_id"]) if r["player_id"] else None,
          "player": r["player"], "salary": int(r["salary"])}
         for r in _read("salaries.csv")]
_CAP = {r["season"]: {k: int(v) for k, v in r.items() if k != "season" and v}
        for r in _read("cap_figures.csv")}
SEASONS = sorted({r["season"] for r in _ROWS}, reverse=True)


def _league_ranks() -> dict[tuple[str, int], tuple[int, int]]:
    """(season, player_id) -> (rank by salary, players ranked). A player waived by one team and signed
    by another has a row per team with what each paid, so a player's season figure is the sum."""
    best: dict[tuple[str, int], int] = {}
    for r in _ROWS:
        if r["player_id"] is not None:
            key = (r["season"], r["player_id"])
            best[key] = best.get(key, 0) + r["salary"]
    ranks = {}
    for season in SEASONS:
        ordered = sorted(((s, pid) for (se, pid), s in best.items() if se == season), reverse=True)
        for i, (_s, pid) in enumerate(ordered):
            ranks[(season, pid)] = (i + 1, len(ordered))
    return ranks


_RANKS = _league_ranks()


@router.get("/seasons")
def salary_seasons():
    """Seasons the salary file covers, newest first."""
    return {"seasons": SEASONS}


@router.get("/players/{player_id}")
def player_salaries(player_id: int):
    """Every season's salary for one player, newest first, with their league rank that season.
    A traded player is listed with the team they ended the season with, at the full salary; a player waived
    and signed elsewhere has one row per team with what that team paid."""
    rows = [r for r in _ROWS if r["player_id"] == player_id]
    rows.sort(key=lambda r: r["season"], reverse=True)
    out = []
    for r in rows:
        rank, of = _RANKS.get((r["season"], player_id), (None, None))
        out.append({"season": r["season"], "team_id": r["team_id"], "team": r["team"],
                    "salary": r["salary"], "league_rank": rank, "players_ranked": of})
    return {"player_id": player_id, "seasons_covered": SEASONS, "salaries": out}


@router.get("/teams/{team_id}")
def team_payroll(team_id: int, season: str = Query(None, pattern=SEASON_PATTERN)):
    """One team's salaries for a season, largest first, with the total and the league's cap figures."""
    if team_id not in _TEAM_IDS:
        raise HTTPException(status_code=404, detail=f"No NBA team with id {team_id}")
    season = season or current_season()
    players = [{"id": r["player_id"], "name": r["player"], "salary": r["salary"]}
               for r in _ROWS if r["team_id"] == team_id and r["season"] == season]
    players.sort(key=lambda p: -p["salary"])
    return {"team_id": team_id, "season": season, "seasons_covered": SEASONS,
            "total": sum(p["salary"] for p in players) if players else None,
            "cap": _CAP.get(season), "players": players}
