"""Shared helpers: rate-limited NBA.com calls and data normalization."""
import math
import threading
import time
from datetime import date

from fastapi import HTTPException
from nba_api.stats.static import players as static_players

NBA_TIMEOUT = 30          # seconds per NBA.com request
MIN_INTERVAL = 0.6        # seconds between NBA.com requests (avoid getting blocked)
_lock = threading.Lock()
_last_call = 0.0


def call_nba(endpoint_cls, **kwargs) -> dict:
    """Instantiate an nba_api endpoint (which performs the HTTP request) with throttling,
    one retry, and errors mapped to 502. Returns get_normalized_dict()."""
    global _last_call
    last_error = None
    for attempt in range(2):
        with _lock:
            wait = MIN_INTERVAL - (time.monotonic() - _last_call)
            if wait > 0:
                time.sleep(wait)
            _last_call = time.monotonic()
        try:
            return endpoint_cls(timeout=NBA_TIMEOUT, **kwargs).get_normalized_dict()
        except Exception as exc:  # nba_api raises requests/JSON errors of many kinds
            last_error = exc
            time.sleep(1.5 * (attempt + 1))
    raise HTTPException(status_code=502, detail=f"NBA.com request failed: {type(last_error).__name__}: {last_error}")


_KNOWN_PLAYER_IDS = {p["id"] for p in static_players.get_players()}


def call_nba_player(endpoint_cls, player_id: int, **kwargs) -> dict:
    """call_nba for a per-player endpoint. NBA.com answers an unknown id with a malformed
    response, so a failure for an id missing from nba_api's player list becomes a 404.
    (Checked only after a failure, so a new player not yet in the bundled list still works.)"""
    try:
        return call_nba(endpoint_cls, player_id=player_id, **kwargs)
    except HTTPException as exc:
        if exc.status_code == 502 and player_id not in _KNOWN_PLAYER_IDS:
            raise HTTPException(status_code=404, detail=f"No NBA player with id {player_id}") from exc
        raise


def clean(value):
    """NaN/empty -> None so missing stats are null, never 0."""
    if value is None:
        return None
    if isinstance(value, float) and math.isnan(value):
        return None
    if isinstance(value, str) and value.strip() == "":
        return None
    return value


def current_season(today: date | None = None) -> str:
    """NBA season string, e.g. '2026-27'. Seasons start in October."""
    today = today or date.today()
    start = today.year if today.month >= 10 else today.year - 1
    return f"{start}-{str(start + 1)[-2:]}"


# NBA.com column -> StatsHead field name
STAT_COLUMNS = {
    "GP": "gp", "GS": "gs", "MIN": "min",
    "PTS": "pts", "REB": "reb", "AST": "ast", "STL": "stl", "BLK": "blk", "TOV": "tov", "PF": "pf",
    "OREB": "oreb", "DREB": "dreb",
    "FGM": "fgm", "FGA": "fga", "FG_PCT": "fg_pct",
    "FG3M": "fg3m", "FG3A": "fg3a", "FG3_PCT": "fg3_pct",
    "FTM": "ftm", "FTA": "fta", "FT_PCT": "ft_pct",
    "PLUS_MINUS": "plus_minus",
}

ADVANCED_COLUMNS = {
    "TS_PCT": "ts_pct", "EFG_PCT": "efg_pct", "USG_PCT": "usg_pct",
    "AST_PCT": "ast_pct", "TM_TOV_PCT": "tov_pct", "OREB_PCT": "oreb_pct", "DREB_PCT": "dreb_pct",
    "REB_PCT": "reb_pct", "OFF_RATING": "off_rating", "DEF_RATING": "def_rating",
    "NET_RATING": "net_rating", "PACE": "pace", "PIE": "pie",
}


# NBA.com reports these on a 0-100 scale while every other percentage is 0-1.
_PERCENT_SCALE = {"TM_TOV_PCT"}


def pick(row: dict, mapping: dict, percent_scale: bool = True) -> dict:
    """percent_scale=False for team tables, where NBA.com already reports TM_TOV_PCT as a 0-1 fraction."""
    out = {}
    for src, name in mapping.items():
        if src not in row:
            continue
        value = clean(row.get(src))
        if percent_scale and src in _PERCENT_SCALE and value is not None:
            value = round(value / 100, 4)
        out[name] = value
    return out
