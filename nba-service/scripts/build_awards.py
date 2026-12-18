"""Load every NBA player's major awards (MVP, All-NBA, All-Star, ...) into MongoDB, so the Express server can
filter the player list by accolade. Same setup as build_salaries.py: needs pymongo and the server's MONGODB_URI
(from the environment or server/.env). Run from the nba-service folder:

    venv/Scripts/python scripts/build_awards.py             # players not loaded yet (the first run: all of them)
    venv/Scripts/python scripts/build_awards.py --active    # refresh current players, e.g. after the awards each season
    venv/Scripts/python scripts/build_awards.py --all       # refresh everyone

NBA.com has no league-wide awards list, so this makes one PlayerAwards request per player, rate-limited like the
service (about an hour for all ~5,000 players). Players are saved 50 at a time, so an interrupted run
loses at most the last batch and picks up where it stopped. Players whose request fails are listed at the end; run again to retry them.
The server also refreshes a player's document whenever their page is opened.
"""
import argparse
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi import HTTPException  # noqa: E402
from nba_api.stats.endpoints import playerawards, playerindex  # noqa: E402
from pymongo import UpdateOne  # noqa: E402

from app.players import group_awards  # noqa: E402
from app.utils import call_nba, current_season  # noqa: E402
from build_salaries import _database  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    which = ap.add_mutually_exclusive_group()
    which.add_argument("--active", action="store_true", help="refresh players on a roster now")
    which.add_argument("--all", action="store_true", help="refresh every player")
    args = ap.parse_args()

    db = _database()
    db.playerawards.create_index([("playerId", 1)], unique=True)
    db.playerawards.create_index([("awards", 1)])

    index = call_nba(playerindex.PlayerIndex, season=current_season(), historical_nullable="1").get("PlayerIndex") or []
    players = [(r["PERSON_ID"], f"{r.get('PLAYER_FIRST_NAME') or ''} {r.get('PLAYER_LAST_NAME') or ''}".strip(),
                r.get("ROSTER_STATUS") == 1) for r in index]
    if args.active:
        todo = [p for p in players if p[2]]
    elif args.all:
        todo = players
    else:
        done = set(db.playerawards.distinct("playerId"))
        todo = [p for p in players if p[0] not in done]
    print(f"{len(todo)} of {len(players)} players to fetch", flush=True)

    failed, batch, start = [], [], time.monotonic()

    def flush():
        # One round trip per batch: a remote MongoDB (e.g. Atlas) is far slower per write than NBA.com is per call.
        if batch:
            db.playerawards.bulk_write(batch, ordered=False)
            batch.clear()

    try:
        for i, (pid, name, _) in enumerate(todo, 1):
            try:
                rows = call_nba(playerawards.PlayerAwards, player_id=pid).get("PlayerAwards") or []
            except HTTPException as exc:
                failed.append(f"{pid} {name}: {exc.detail}")
                continue
            accolades = group_awards(rows)
            batch.append(UpdateOne({"playerId": pid}, {"$set": {
                "playerId": pid, "name": name, "accolades": accolades,
                "awards": [a["award"] for a in accolades], "updatedAt": datetime.now(timezone.utc)}}, upsert=True))
            if len(batch) >= 50:
                flush()
            if i % 100 == 0 or i == len(todo):
                left = (time.monotonic() - start) / i * (len(todo) - i)
                print(f"{i}/{len(todo)} done, about {left / 60:.0f} min left", flush=True)
    finally:
        flush()

    print(f"{db.playerawards.count_documents({})} players in {db.name}.playerawards")
    if failed:
        print(f"{len(failed)} failed (run again to retry):\n  " + "\n  ".join(failed))


if __name__ == "__main__":
    main()
