"""Load player salaries from Basketball-Reference team pages into MongoDB, where the Express server reads them.

Needs pymongo (venv/Scripts/pip install -r scripts/requirements.txt) and the server's MongoDB URI: taken from
MONGODB_URI, else from server/.env. Run once a season (or after big trades) from the nba-service folder:

    venv/Scripts/python scripts/build_salaries.py 2026-27 2025-26

Rows for the given seasons are replaced in the `salaries` collection; other seasons are kept. Every run also
writes the league's cap figures (CAP_FIGURES below; add a season's when the league announces them) to `salarycaps`.
Names are matched to NBA.com player ids through NBA.com's player index, among players active
that season; any that cannot be matched are printed so they can be added to MANUAL_IDS below.
Several contracts with one team in a season (e.g. 10-day deals) are added together.

After editing MANUAL_IDS, re-match the rows already in MongoDB without downloading anything again:

    venv/Scripts/python scripts/build_salaries.py --rematch

To load a salaries CSV (columns season,team_id,team,player_id,player,salary; e.g. the old
data/salaries.csv from git history) instead of downloading:

    venv/Scripts/python scripts/build_salaries.py --import-csv salaries.csv

Basketball-Reference allows about 20 requests a minute, so this waits between teams
(30 teams take about 2 minutes per season). Do not lower the delay.
"""
import argparse
import csv
import html
import os
import re
import sys
import time
import unicodedata
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from nba_api.stats.endpoints import commonteamroster, playerindex
from nba_api.stats.static import teams as static_teams

SERVER_ENV = Path(__file__).resolve().parents[2] / "server" / ".env"
DELAY = 3.5  # seconds between requests

# League salary floor, cap, luxury tax line and aprons (USD) by season. Before 2023-24 only the cap is
# recorded (Basketball-Reference's salary cap history page).
_CAP_ONLY = {
    "1984-85": 3600000, "1985-86": 4233000, "1986-87": 4945000, "1987-88": 6164000, "1988-89": 7232000,
    "1989-90": 9802000, "1990-91": 11871000, "1991-92": 12500000, "1992-93": 14000000, "1993-94": 15175000,
    "1994-95": 15964000, "1995-96": 23000000, "1996-97": 24363000, "1997-98": 26900000, "1998-99": 30000000,
    "1999-00": 34000000, "2000-01": 35500000, "2001-02": 42500000, "2002-03": 40271000, "2003-04": 43840000,
    "2004-05": 43870000, "2005-06": 49500000, "2006-07": 53135000, "2007-08": 55630000, "2008-09": 58680000,
    "2009-10": 57700000, "2010-11": 58044000, "2011-12": 58044000, "2012-13": 58044000, "2013-14": 58679000,
    "2014-15": 63065000, "2015-16": 70000000, "2016-17": 94143000, "2017-18": 99093000, "2018-19": 101869000,
    "2019-20": 109140000, "2020-21": 109140000, "2021-22": 112414000, "2022-23": 123655000,
}
CAP_FIGURES = {
    **{season: dict(cap=cap) for season, cap in _CAP_ONLY.items()},
    "2023-24": dict(minimum=122418000, cap=136021000, tax=165294000, first_apron=172346000, second_apron=182794000),
    "2024-25": dict(minimum=126529000, cap=140588000, tax=170814000, first_apron=178132000, second_apron=188931000),
    "2025-26": dict(minimum=139182000, cap=154647000, tax=187895000, first_apron=195945000, second_apron=207824000),
    "2026-27": dict(minimum=148465000, cap=164961000, tax=200428000, first_apron=209015000, second_apron=221686000),
}

FIRST_SEASON = 1984  # 1984-85: Basketball-Reference's team pages list only a stray salary or two before it

# NBA.com abbreviation -> [(last season's end year, Basketball-Reference abbreviation or None if the franchise
# did not play)], oldest first; the abbreviation of the last entry runs to today. Franchises not listed use
# the NBA.com abbreviation in every season.
BREF_ABBR = {
    "BKN": [(2012, "NJN"), (9999, "BRK")],
    "CHA": [(1988, None), (2002, "CHH"), (2004, None), (2014, "CHA"), (9999, "CHO")],
    "LAC": [(1984, "SDC"), (9999, "LAC")],
    "MEM": [(1995, None), (2001, "VAN"), (9999, "MEM")],
    "MIA": [(1988, None), (9999, "MIA")],
    "MIN": [(1989, None), (9999, "MIN")],
    "NOP": [(2002, None), (2005, "NOH"), (2007, "NOK"), (2013, "NOH"), (9999, "NOP")],
    "OKC": [(2008, "SEA"), (9999, "OKC")],
    "ORL": [(1989, None), (9999, "ORL")],
    "PHX": [(9999, "PHO")],
    "SAC": [(1985, "KCK"), (9999, "SAC")],
    "TOR": [(1995, None), (9999, "TOR")],
    "WAS": [(1997, "WSB"), (9999, "WAS")],
}


def _bref_abbr(abbr: str, end_year: int) -> str | None:
    """The team's Basketball-Reference abbreviation in the season ending in end_year; None if it did not play."""
    for last, bref in BREF_ABBR.get(abbr, [(9999, abbr)]):
        if end_year <= last:
            return bref
    return abbr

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
    "ansu sesay": 1738,               # signed before his first NBA.com season
    "cameron reynolds": 1629244,      # Cam Reynolds
    "clarence weatherspoon": 221,     # Clar. Weatherspoon
    "danny schayes": 7,               # Dan Schayes
    "dave greenwood": 76881,          # David Greenwood
    "didier ilungambenga": 2788,      # DJ Mbenga
    "eddie lee wilkins": 78534,       # Eddielee Wilkins
    "efthimi rentzias": 981,          # Efthimios Rentzias
    "enes kanter": 202683,            # Enes Freedom
    "horacio llamas grey": 1024,      # Horacio Llamas
    "ibo kutluay": 2825,              # Ibrahim Kutluay
    "isaac austin": 1134,             # Ike Austin
    "ishmael smith": 202397,          # Ish Smith
    "jeff pendergraph": 201965,       # Jeff Ayres
    "jeffrey sheppard": 1852,         # Jeff Sheppard
    "louis amundson": 200811,         # Lou Amundson
    "maceo baston": 1766,             # signed before his first NBA.com season
    "nene hilario": 2403,             # Nene
    "nigel hayes": 1628502,           # Nigel Hayes-Davis
    "omer aşık": 201600,              # Omer Asik (dotless ı does not fold to i)
    "ron grandison": 97,              # Ronnie Grandison
    "ronald murray": 2436,            # Flip Murray
    "stanislav medvedenko": 2098,     # Slava Medvedenko
    "taurean wallerprince": 1627752,  # Taurean Prince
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
        self._rosters: dict[tuple[int, str], list[dict]] = {}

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

    def _roster(self, team_id: int, season: str) -> list[dict]:
        """NBA.com's list of the team's players that season, fetched once per team and season."""
        if (team_id, season) not in self._rosters:
            time.sleep(0.6)
            try:
                rows = commonteamroster.CommonTeamRoster(team_id=team_id, season=season, timeout=60) \
                    .get_normalized_dict()["CommonTeamRoster"]
            except Exception as exc:  # network errors; the names stay unmatched
                print(f"  roster {season} {team_id}: FAILED ({exc})", file=sys.stderr)
                rows = []
            self._rosters[(team_id, season)] = [{"id": r["PLAYER_ID"], "name": r["PLAYER"]} for r in rows]
        return self._rosters[(team_id, season)]

    def match_on_roster(self, name: str, team_id: int, season: str) -> dict | None:
        """For names match() cannot settle: two players of one name in the same years (Steve Smith), or a
        name NBA.com spells differently (Louis Williams / Lou Williams). Looks for the one player on the
        team's NBA.com roster that season with the same name, or failing that the same surname."""
        roster = self._roster(int(team_id), season)
        for fold in (_key, lambda n: _key(n, True), lambda n: (_key(n, True).split() or [""])[-1]):
            found = [p for p in roster if fold(p["name"]) == fold(name)]
            if len(found) == 1:
                return self.players.get(found[0]["id"], found[0])
        return None


def finish(raw: list[dict], matcher: Matcher) -> tuple[list[dict], list[str]]:
    """Attach NBA.com ids and names, and add up several contracts of one player with one team."""
    merged: dict[tuple, dict] = {}
    unmatched = []
    for r in raw:
        p = matcher.match(r["player"], r["season"]) or matcher.match_on_roster(r["player"], r["team_id"], r["season"])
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


def _database():
    """The server's MongoDB database. Mongoose uses 'test' when the URI names no database, so this does too."""
    from pymongo import MongoClient

    uri = os.environ.get("MONGODB_URI")
    if not uri and SERVER_ENV.exists():
        for line in SERVER_ENV.read_text(encoding="utf-8").splitlines():
            if line.strip().startswith("MONGODB_URI="):
                uri = line.split("=", 1)[1].strip().strip("'\"")
    if not uri:
        sys.exit(f"Set MONGODB_URI or add it to {SERVER_ENV}")
    db = MongoClient(uri, serverSelectionTimeoutMS=10000).get_default_database("test")
    db.salaries.create_index([("playerId", 1)])
    db.salaries.create_index([("teamId", 1), ("season", 1)])
    db.salarycaps.create_index([("season", 1)], unique=True)
    return db


def _to_doc(r: dict, now: datetime) -> dict:
    pid = r["player_id"]
    return {"season": r["season"], "teamId": int(r["team_id"]), "team": r["team"],
            "playerId": int(pid) if pid not in ("", None) else None, "player": r["player"],
            "salary": int(r["salary"]), "updatedAt": now}


def _from_doc(d: dict) -> dict:
    return {"season": d["season"], "team_id": d["teamId"], "team": d["team"],
            "player_id": d["playerId"] if d["playerId"] is not None else "", "player": d["player"], "salary": d["salary"]}


def _save(db, seasons: list[str], rows: list[dict]) -> None:
    """Replace the given seasons' salaries with rows, and write the cap figures."""
    now = datetime.now(timezone.utc)
    db.salaries.delete_many({"season": {"$in": seasons}})
    if rows:
        db.salaries.insert_many([_to_doc(r, now) for r in rows])
    for season, figures in CAP_FIGURES.items():
        db.salarycaps.update_one({"season": season}, {"$set": {
            "minimum": figures.get("minimum"), "cap": figures["cap"], "tax": figures.get("tax"),
            "firstApron": figures.get("first_apron"), "secondApron": figures.get("second_apron"), "updatedAt": now}},
            upsert=True)


def import_csv(path: Path) -> None:
    db = _database()
    with path.open(newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    seasons = sorted({r["season"] for r in rows}, reverse=True)
    _save(db, seasons, rows)
    print(f"Imported {len(rows)} rows for {', '.join(seasons)} from {path} "
          f"({db.salaries.count_documents({})} total in {db.name}.salaries)")


def build(seasons: list[str], rematch: bool = False) -> None:
    db = _database()
    matcher = Matcher()
    if rematch:
        rows = [_from_doc(d) for d in db.salaries.find({}, {"_id": 0})]
        seasons = sorted({r["season"] for r in rows}, reverse=True)
        rows, unmatched = finish(rows, matcher)
        _save(db, seasons, rows)
        _report(db, seasons, rows, unmatched)
        return

    teams = sorted(static_teams.get_teams(), key=lambda t: t["abbreviation"])
    all_unmatched, written = [], 0
    for season in seasons:
        end_year = int(season[:4]) + 1
        rows, failed = [], []
        for team in teams:
            bref = _bref_abbr(team["abbreviation"], end_year)
            if bref is None:
                continue
            if written or rows or failed:
                time.sleep(DELAY)
            url = f"https://www.basketball-reference.com/teams/{bref}/{end_year}.html"
            try:
                found = _salaries(_fetch(url))
            except Exception as exc:  # network errors, 404s, 429s
                print(f"  {season} {bref}: FAILED ({exc})", file=sys.stderr)
                failed.append(bref)
                continue
            print(f"  {season} {bref}: {len(found)} players")
            # NBA.com's abbreviation while the franchise has its current name, else the old one (SEA, NJN, VAN...).
            label = team["abbreviation"] if bref == _bref_abbr(team["abbreviation"], 9999) else bref
            for _bref, name, salary in found:
                rows.append({"season": season, "team_id": team["id"], "team": label, "player": name, "salary": salary})
        if failed:
            # Keep what is already stored for the season rather than replacing it with a partial one.
            print(f"{season}: not saved, {len(failed)} team(s) failed ({', '.join(failed)}); run it again", file=sys.stderr)
            continue
        # Saved one season at a time so an interrupted run keeps the seasons it finished.
        rows, unmatched = finish(rows, matcher)
        _save(db, [season], rows)
        written += len(rows)
        all_unmatched += unmatched
        print(f"{season}: saved {len(rows)} rows")
    _report(db, seasons, [None] * written, all_unmatched)


def _report(db, seasons: list[str], rows: list, unmatched: list[str]) -> None:
    print(f"Wrote {len(rows)} rows for {len(seasons)} season(s) "
          f"({db.salaries.count_documents({})} total in {db.name}.salaries)")
    if unmatched:
        print(f"{len(unmatched)} names not matched to an NBA.com id (kept without one; add to MANUAL_IDS):")
        for u in unmatched:
            print("  " + u)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("seasons", nargs="*", help=f"seasons like 2026-27 ({FIRST_SEASON}-{(FIRST_SEASON + 1) % 100:02d} or later), "
                    "or a range like 1984-85..2026-27")
    ap.add_argument("--rematch", action="store_true", help="re-match names of the rows in MongoDB; no downloads")
    ap.add_argument("--import-csv", type=Path, metavar="FILE", help="load rows from a salaries CSV; no downloads")
    args = ap.parse_args()
    if args.import_csv:
        import_csv(args.import_csv)
        sys.exit()
    if not args.seasons and not args.rematch:
        ap.error("give seasons to download, --rematch or --import-csv")
    seasons = []
    for arg in args.seasons:
        first, _, last = arg.partition("..")
        if not all(re.fullmatch(r"\d{4}-\d{2}", s) for s in (first, last or first)):
            ap.error(f"bad season: {arg}")
        for year in range(int(first[:4]), int((last or first)[:4]) + 1):
            seasons.append(f"{year}-{(year + 1) % 100:02d}")
    bad = [s for s in seasons if int(s[:4]) < FIRST_SEASON]
    if bad:
        ap.error(f"bad season(s): {', '.join(bad)}")
    build(seasons, args.rematch)
