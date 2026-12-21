"""Player lookup: static player list and CommonPlayerInfo."""
import unicodedata

from fastapi import APIRouter, HTTPException, Query
from nba_api.stats.endpoints import commonplayerinfo, playerawards, playerindex
from nba_api.stats.static import players as static_players

from .schemas import SEASON_PATTERN
from .utils import call_nba, call_nba_player, clean, current_season

router = APIRouter(prefix="/players", tags=["players"])


def _fold(text: str) -> str:
    """Lowercase and strip accents so 'jokic' matches 'Jokić'."""
    return "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c)).lower()


_ALL = [{**p, "_key": _fold(p["full_name"])} for p in static_players.get_players()]


@router.get("/search")
def search_players(q: str = Query(..., min_length=2, max_length=60), limit: int = Query(20, ge=1, le=50),
                   active_only: bool = False):
    needle = _fold(q.strip())
    hits = [p for p in _ALL if needle in p["_key"] and (p["is_active"] or not active_only)]
    # Active players and names that start with the query first
    hits.sort(key=lambda p: (not p["is_active"], not p["_key"].startswith(needle), p["full_name"]))
    return [{"id": p["id"], "name": p["full_name"], "is_active": p["is_active"]} for p in hits[:limit]]


_POSITION_MAP = {"PG": "G", "SG": "G", "SF": "F", "PF": "F", "GUARD": "G", "FORWARD": "F", "CENTER": "C"}


def _positions(raw) -> list[str]:
    """'G-F' -> ['G', 'F']; PG/SG -> G, SF/PF -> F. Duplicates dropped, order kept."""
    out = []
    for part in str(raw or "").upper().replace("/", "-").split("-"):
        pos = _POSITION_MAP.get(part.strip(), part.strip())
        if pos in ("G", "F", "C") and pos not in out:
            out.append(pos)
    return out


# Before /{player_id} so "index" is not read as an id.
@router.get("/index")
def player_index(season: str = Query(None, pattern=SEASON_PATTERN)):
    """Every player in NBA history with last team and position (G/F/C); active ones flagged."""
    data = call_nba(playerindex.PlayerIndex, season=season or current_season(), historical_nullable="1")
    rows = []
    for r in data.get("PlayerIndex") or []:
        first, last = clean(r.get("PLAYER_FIRST_NAME")) or "", clean(r.get("PLAYER_LAST_NAME")) or ""
        rows.append({
            "id": r["PERSON_ID"],
            "name": f"{first} {last}".strip(),
            "last_name": last,
            "team": clean(r.get("TEAM_ABBREVIATION")),
            "positions": _positions(r.get("POSITION")),
            "is_active": r.get("ROSTER_STATUS") == 1,
            "from_year": clean(r.get("FROM_YEAR")),
            "to_year": clean(r.get("TO_YEAR")),
        })
    rows.sort(key=lambda p: (_fold(p["last_name"]), _fold(p["name"])))
    return rows


@router.get("/{player_id}")
def player_info(player_id: int):
    data = call_nba_player(commonplayerinfo.CommonPlayerInfo, player_id)
    rows = data.get("CommonPlayerInfo") or []
    if not rows:
        raise HTTPException(status_code=404, detail="Player not found")
    r = rows[0]
    return {
        "id": r["PERSON_ID"],
        "name": r["DISPLAY_FIRST_LAST"],
        "team": clean(r.get("TEAM_ABBREVIATION")),
        "team_name": clean(f"{r.get('TEAM_CITY') or ''} {r.get('TEAM_NAME') or ''}".strip()),
        "team_id": clean(r.get("TEAM_ID")) or None,
        "position": clean(r.get("POSITION")),
        "height": clean(r.get("HEIGHT")),
        "weight": clean(r.get("WEIGHT")),
        "country": clean(r.get("COUNTRY")),
        "birthdate": (clean(r.get("BIRTHDATE")) or "")[:10] or None,
        "school": clean(r.get("SCHOOL")),
        "jersey": clean(r.get("JERSEY")),
        "draft_year": clean(r.get("DRAFT_YEAR")),
        "draft_number": clean(r.get("DRAFT_NUMBER")),
        "from_year": clean(r.get("FROM_YEAR")),
        "to_year": clean(r.get("TO_YEAR")),
        "is_active": r.get("ROSTERSTATUS") == "Active",
    }


# NBA.com award description -> short label (initials where there is a common one), most prestigious first. Anything not listed
# (Player of the Week/Month, Sporting News awards, ...) is left out.
_ACCOLADES = [
    ("Hall of Fame Inductee", "HOF"),
    ("NBA Champion", "Champ"),
    ("NBA Most Valuable Player", "MVP"),
    ("NBA Finals Most Valuable Player", "FMVP"),
    ("NBA Defensive Player of the Year", "DPOY"),
    ("NBA Rookie of the Year", "ROY"),
    ("NBA Sixth Man of the Year", "6MOY"),
    ("NBA Most Improved Player", "MIP"),
    ("NBA Clutch Player of the Year", "CPOY"),
    ("All-NBA", "All-NBA"),
    ("All-Defensive Team", "All-Def"),
    ("NBA All-Star", "All-Star"),
    ("NBA All-Star Most Valuable Player", "ASG MVP"),
    ("Conference Finals Most Valuable Player", "CF MVP"),
    ("NBA Cup Most Valuable Player", "Cup MVP"),
    ("NBA Cup All-Tournament Team", "Cup All-Tourney"),
    ("All-Rookie Team", "All-Rookie"),
    ("Olympic Gold Medal", "OLY Gold"),
    ("Olympic Silver Medal", "OLY Silver"),
    ("Olympic Bronze Medal", "OLY Bronze"),
    ("NBA Sportsmanship", "Sportsmanship"),
]
_ORDINAL = {"1": "1st", "2": "2nd", "3": "3rd"}


def _accolade_key(description: str):
    if description.endswith("Conference Finals Most Valuable Player"):
        return "Conference Finals Most Valuable Player"
    return description


def group_awards(rows: list[dict]) -> list[dict]:
    """NBA.com PlayerAwards rows -> major accolades, grouped: [{award, label, count, seasons: [{season, team}]}]."""
    order = {desc: i for i, (desc, _) in enumerate(_ACCOLADES)}
    labels = dict(_ACCOLADES)
    groups: dict[str, dict] = {}
    for r in rows:
        key = _accolade_key(clean(r.get("DESCRIPTION")) or "")
        if key not in order:
            continue
        g = groups.setdefault(key, {"award": key, "label": labels[key], "count": 0, "seasons": []})
        entry = {"season": clean(r.get("SEASON"))}
        # NBA.com can list one honour twice in a season (e.g. All-Rookie First/Second Team rows), but it is won once a season.
        if entry["season"] and any(s["season"] == entry["season"] for s in g["seasons"]):
            continue
        team_no = str(clean(r.get("ALL_NBA_TEAM_NUMBER")) or "").strip()
        if team_no in _ORDINAL:
            entry["team"] = _ORDINAL[team_no]
        g["count"] += 1
        g["seasons"].append(entry)
    for g in groups.values():
        g["seasons"].sort(key=lambda e: e["season"] or "")
    return sorted(groups.values(), key=lambda g: order[g["award"]])


@router.get("/{player_id}/awards")
def player_awards(player_id: int):
    """Major career accolades, grouped (see group_awards)."""
    return group_awards(call_nba_player(playerawards.PlayerAwards, player_id).get("PlayerAwards") or [])
