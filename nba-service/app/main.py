"""StatsHead NBA data service: a thin, normalized HTTP layer over nba_api.
Only the Express backend should call this service."""
from fastapi import FastAPI

from . import games, players, salaries, statistics, teams
from .utils import current_season

app = FastAPI(title="StatsHead NBA Service", version="1.0.0")
app.include_router(players.router)
app.include_router(statistics.router)
app.include_router(games.router)
app.include_router(teams.router)
app.include_router(salaries.router)


@app.get("/health")
def health():
    return {"status": "ok", "current_season": current_season()}
