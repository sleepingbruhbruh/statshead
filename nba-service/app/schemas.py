"""Query parameter types shared by the routes."""
from typing import Literal

SeasonType = Literal["Regular Season", "Playoffs", "Pre Season", "PlayIn"]
SEASON_PATTERN = r"^\d{4}-\d{2}$"
PerMode = Literal["PerGame", "Totals"]
