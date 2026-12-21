"""Load every NBA player's team history (which teams, and which seasons with each) into MongoDB, so the Express server
can filter all-time players by a team they played for at any point. Same setup as build_awards.py: needs pymongo and
the server's MONGODB_URI (from the environment or server/.env). Run from the nba-service folder:

    venv/Scripts/python scripts/build_teams.py             # players not loaded yet (the first run: all of them)
    venv/Scripts/python scripts/build_teams.py --active    # refresh current players, e.g. after each season
    venv/Scripts/python scripts/build_teams.py --all       # refresh everyone

NBA.com has no league-wide team history, so this makes one PlayerCareerStats request per player, rate-limited like the
service (about an hour for all ~5,000 players). Players are saved 50 at a time, so an interrupted run loses at most the
last batch and picks up where it stopped. Players whose request fails are listed at the end; run again to retry them.

Each player gets `stints`: one entry per unbroken run of seasons with the same franchise, e.g.
{teamId, team, from: "2008-09", to: "2014-15"}. A player traded mid-season counts for every team he played for.
Matching is by team id, so a franchise that moved (SEA -> OKC, NJN -> BKN) is the same team.
"""
import argparse
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi import HTTPException  # noqa: E402
from nba_api.stats.endpoints import playercareerstats, playerindex  # noqa: E402
from pymongo import UpdateOne  # noqa: E402

from app.statistics import _career_rows  # noqa: E402
from app.utils import call_nba, call_nba_player, current_season  # noqa: E402
from build_salaries import _database  # noqa: E402


def stints_from(seasons: list[dict]) -> list[dict]:
    """Career season rows (see statistics._career_rows) -> consecutive-season runs per team, oldest first."""
    stints: list[dict] = []
    last_by_team: dict[int, dict] = {}
    for row in sorted(seasons, key=lambda r: r["season"]):
        # A traded player's season has one entry per team in `splits`; otherwise the row itself is the team.
        for part in row.get("splits") or [row]:
            team_id = part.get("team_id")
            if not team_id:
                continue
            prev = last_by_team.get(team_id)
            if prev and prev["_next"] == row["season"]:
                prev["to"] = row["season"]
            else:
                prev = {"teamId": team_id, "team": part.get("team"), "from": row["season"], "to": row["season"]}
                stints.append(prev)
                last_by_team[team_id] = prev
            prev["_next"] = _next_season(row["season"])
    for s in stints:
        s.pop("_next", None)
    return stints


def _next_season(season: str) -> str:
    start = int(season[:4]) + 1
    return f"{start}-{str(start + 1)[2:]}"


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    which = ap.add_mutually_exclusive_group()
    which.add_argument("--active", action="store_true", help="refresh players on a roster now")
    which.add_argument("--all", action="store_true", help="refresh every player")
    args = ap.parse_args()

    db = _database()
    db.playerteams.create_index([("playerId", 1)], unique=True)
    db.playerteams.create_index([("teamIds", 1)])

    index = call_nba(playerindex.PlayerIndex, season=current_season(), historical_nullable="1").get("PlayerIndex") or []
    players = [(r["PERSON_ID"], f"{r.get('PLAYER_FIRST_NAME') or ''} {r.get('PLAYER_LAST_NAME') or ''}".strip(),
                r.get("ROSTER_STATUS") == 1) for r in index]
    if args.active:
        todo = [p for p in players if p[2]]
    elif args.all:
        todo = players
    else:
        done = set(db.playerteams.distinct("playerId"))
        todo = [p for p in players if p[0] not in done]
    print(f"{len(todo)} of {len(players)} players to fetch", flush=True)

    failed, batch, start = [], [], time.monotonic()

    def flush():
        # One round trip per batch: a remote MongoDB (e.g. Atlas) is far slower per write than NBA.com is per call.
        if batch:
            db.playerteams.bulk_write(batch, ordered=False)
            batch.clear()

    try:
        for i, (pid, name, _) in enumerate(todo, 1):
            try:
                data = call_nba_player(playercareerstats.PlayerCareerStats, pid, per_mode36="PerGame")
                stints = stints_from(_career_rows(data.get("SeasonTotalsRegularSeason") or []))
            except HTTPException as exc:
                if exc.status_code != 404:
                    failed.append(f"{pid} {name}: {exc.detail}")
                    continue
                stints = []  # never played a game: saved empty so the next run skips them
            batch.append(UpdateOne({"playerId": pid}, {"$set": {
                "playerId": pid, "name": name, "stints": stints,
                "teamIds": sorted({s["teamId"] for s in stints}), "updatedAt": datetime.now(timezone.utc)}}, upsert=True))
            if len(batch) >= 50:
                flush()
            if i % 100 == 0 or i == len(todo):
                left = (time.monotonic() - start) / i * (len(todo) - i)
                print(f"{i}/{len(todo)} done, about {left / 60:.0f} min left", flush=True)
    finally:
        flush()

    print(f"{db.playerteams.count_documents({})} players in {db.name}.playerteams")
    if failed:
        print(f"{len(failed)} failed (run again to retry):\n  " + "\n  ".join(failed))


if __name__ == "__main__":
    main()
