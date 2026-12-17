"""Build nba-service/data/salaries.csv from Basketball-Reference team pages.

Run once a season (or after big trades) from the nba-service folder:

    venv/Scripts/python scripts/build_salaries.py 2026-27 2025-26

Rows for the given seasons are replaced; other seasons already in the CSV are kept.
Names are matched to NBA.com player ids through NBA.com's player index, among players active
that season; any that cannot be matched are printed so they can be added to MANUAL_IDS below.
Several contracts with one team in a season (e.g. 10-day deals) are added together.

After editing MANUAL_IDS, re-match the existing CSV without downloading anything again:

    venv/Scripts/python scripts/build_salaries.py --rematch

Basketball-Reference allows about 20 requests a minute, so this waits between teams
(30 teams take about 2 minutes per season). Do not lower the delay.
"""
import argparse
import csv
import html
import re
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

from nba_api.stats.endpoints import playerindex
from nba_api.stats.static import teams as static_teams

OUT = Path(__file__).resolve().parent.parent / "data" / "salaries.csv"
FIELDS = ["season", "team_id", "team", "player_id", "player", "salary"]
DELAY = 3.5  # seconds between requests

# NBA.com abbreviation -> Basketball-Reference abbreviation (seasons from 2014-15 on).
BREF_ABBR = {"BKN": "BRK", "CHA": "CHO", "PHX": "PHO"}

# Basketball-Reference name (as folded by _key) -> NBA.com player id, for names that differ.
MANUAL_IDS: dict[str, int] = {
    "aleksandar vezenkov": 1628426,   # Sasha Vezenkov
    "adamaalpha bal": 1642380,        # Adama Bal
    "dariq millerwhitehead": 1641727,  # Dariq Whitehead
    "egor dёmin": 1642856,            # Cyrillic ё in the source
    "gregory jackson": 1641713,       # GG Jackson
    "hugo gonzalez pena": 1642864,    # Hugo González
    "marcos louzada silva": 1629712,  # Didi Louzada
    "matthew hurt": 1630562,          # Matt Hurt
    "mohamed bamba": 1628964,         # Mo Bamba
    "ron holland": 1641842,           # Ronald Holland II
    "tre scott": 1630286,             # Trevon Scott
}

_SUFFIX = re.compile(r"\b(jr|sr|ii|iii|iv|v)\b")


def _key(name: str, strip_suffix: bool = False) -> str:
    """'Hugo González' -> 'hugo gonzalez'; accents and punctuation dropped.
    With strip_suffix, 'Ron Harper Jr.' -> 'ron harper' too."""
    s = "".join(c for c in unicodedata.normalize("NFKD", name) if not unicodedata.combining(c)).lower()
    s = re.sub(r"[.'’`-]", "", s)
    if strip_suffix:
        s = _SUFFIX.sub("", s)
    return " ".join(s.split())


class Matcher:
    """Matches a name to an NBA.com player who played in the given season. Tries the full name first,
    then the name without Jr./III etc. (sources disagree on suffixes: 'Ron Harper' is Ron Harper Jr. in
    2025-26, not his father)."""

    def __init__(self):
        rows = playerindex.PlayerIndex(season="2026-27", historical_nullable="1", timeout=60) \
            .get_normalized_dict()["PlayerIndex"]
        self.players, self.exact, self.loose = {}, {}, {}
        for r in rows:
            name = f"{r['PLAYER_FIRST_NAME'] or ''} {r['PLAYER_LAST_NAME'] or ''}".strip()
            p = {"id": r["PERSON_ID"], "name": name,
                 "from": int(r["FROM_YEAR"] or 0), "to": int(r["TO_YEAR"] or 9999)}
            self.players[p["id"]] = p
            self.exact.setdefault(_key(name), []).append(p)
            self.loose.setdefault(_key(name, True), []).append(p)

    def match(self, name: str, season: str) -> dict | None:
        manual = {_key(k): v for k, v in MANUAL_IDS.items()}
        if _key(name) in manual:
            pid = manual[_key(name)]
            return self.players.get(pid, {"id": pid, "name": name})
        start = int(season[:4])
        tiers = (
            # Played that season (a player signed but not yet in a game may be a year outside it).
            lambda p: p["from"] - 1 <= start <= p["to"] + 1,
            # Waived, still paid: dead money is stretched over several seasons after the player's last game.
            lambda p: p["from"] <= start and p["to"] >= start - 8,
        )
        for fits in tiers:
            for cands in (self.exact.get(_key(name), []), self.loose.get(_key(name, True), [])):
                found = [p for p in cands if fits(p)]
                if len(found) == 1:
                    return found[0]
        return None


def finish(raw: list[dict], matcher: Matcher) -> tuple[list[dict], list[str]]:
    """Attach NBA.com ids and names, and add up several contracts of one player with one team."""
    merged: dict[tuple, dict] = {}
    unmatched = []
    for r in raw:
        p = matcher.match(r["player"], r["season"])
        if p is None:
            unmatched.append(f"{r['season']} {r['team']} {r['player']}")
        key = (r["season"], r["team"], p["id"] if p else r["player"])
        if key in merged:
            merged[key]["salary"] += int(r["salary"])
        else:
            merged[key] = {**r, "salary": int(r["salary"]), "player_id": p["id"] if p else "",
                           "player": p["name"] if p else r["player"]}
    return list(merged.values()), sorted(set(unmatched))


def _fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (StatsHead salary builder)"})
    with urllib.request.urlopen(req, timeout=30) as res:
        return res.read().decode("utf-8", errors="replace")


_ROW = re.compile(
    r'data-stat="player"[^>]*>\s*<a href=[\'"]/players/\w/(?P<bref>\w+)\.html[\'"]>(?P<name>[^<]+)</a>'
    r'.*?data-stat="salary"[^>]*csk="(?P<salary>\d+)"'
)


def _salaries(page: str) -> list[tuple[str, str, int]]:
    """(bref_id, name, salary) rows of the page's salary table, which may sit inside an HTML comment."""
    start = page.find('id="salaries2"')
    if start < 0:
        return []
    table = page[start:page.find("</table>", start)]
    return [(m["bref"], html.unescape(m["name"]).strip(), int(m["salary"]))
            for line in table.split("</tr>") if (m := _ROW.search(line))]


def build(seasons: list[str], rematch: bool = False) -> None:
    matcher = Matcher()
    teams = sorted(static_teams.get_teams(), key=lambda t: t["abbreviation"])
    rows = []
    for season in seasons:
        end_year = int(season[:4]) + 1
        for i, team in enumerate(teams):
            abbr = team["abbreviation"]
            url = f"https://www.basketball-reference.com/teams/{BREF_ABBR.get(abbr, abbr)}/{end_year}.html"
            if i or season != seasons[0]:
                time.sleep(DELAY)
            try:
                found = _salaries(_fetch(url))
            except Exception as exc:  # network errors, 404s, 429s
                print(f"  {season} {abbr}: FAILED ({exc})", file=sys.stderr)
                continue
            print(f"  {season} {abbr}: {len(found)} players")
            for _bref, name, salary in found:
                rows.append({"season": season, "team_id": team["id"], "team": abbr, "player": name, "salary": salary})

    kept = []
    if OUT.exists():
        with OUT.open(newline="", encoding="utf-8") as f:
            kept = list(csv.DictReader(f))
    if rematch:
        rows, kept = kept, []
        seasons = sorted({r["season"] for r in rows}, reverse=True)
    else:
        kept = [r for r in kept if r["season"] not in seasons]
    rows, unmatched = finish(rows, matcher)
    all_rows = kept + rows
    all_rows.sort(key=lambda r: (r["season"], r["team"], -int(r["salary"])))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(all_rows)

    print(f"Wrote {len(rows)} rows for {', '.join(seasons)} ({len(all_rows)} total) to {OUT}")
    if unmatched:
        print(f"{len(unmatched)} names not matched to an NBA.com id (kept without one; add to MANUAL_IDS):")
        for u in unmatched:
            print("  " + u)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("seasons", nargs="*", help="seasons like 2026-27 (2014-15 or later)")
    ap.add_argument("--rematch", action="store_true", help="re-match names in the existing CSV; no downloads")
    args = ap.parse_args()
    if not args.seasons and not args.rematch:
        ap.error("give seasons to download, or --rematch")
    bad = [s for s in args.seasons if not re.fullmatch(r"\d{4}-\d{2}", s) or int(s[:4]) < 2014]
    if bad:
        ap.error(f"bad season(s): {', '.join(bad)}")
    build(args.seasons, args.rematch)
