# StatsHead — NBA Stats, Visualized

StatsHead is an interactive NBA statistics site. It turns NBA.com data into charts you can explore: percentile radars, shot charts and heatmaps, career trend lines, side-by-side player comparisons, league leaderboards, team rating trends, and payroll breakdowns measured against the salary cap.

Every chart is backed by a table view and shows when its data was last fetched.

---

## Features

### Player pages
- **Season profile:** a percentile radar ranking the player against the league in scoring, rebounding, playmaking, defense and shooting efficiency (seasons from 1996-97).
- **Shot chart:** every shot on a half court, shown as makes and misses or as a hex heatmap colored by eFG+ against league average.
- **Career trends:** line charts of up to four stats across a career, plotted by season, age or career year, as per-game values or percentiles.
- **Salary:** the player's pay for the season, its share of the salary cap, and their league-wide salary rank.
- **Stat tables and game logs:** regular season and playoffs, basic and advanced stats.

### Player comparison
- Compare 2–5 players on one percentile radar and on overlaid career trend lines.
- Covers scoring, rebounding, assists and shooting splits, plus advanced stats such as TS% and usage rate.

### League leaders and stat filter
- Top 10 leaderboards by category, plus a full sortable leaders list.
- A stat filter that finds every player meeting several per-game conditions at once, e.g. at least 25 PPG, 5 RPG and 5 APG.

### Team pages
- Team stats with each stat's league rank.
- **Rating trends:** offensive, defensive and net rating over the season, as rolling last-5, last-10 or season-to-date averages.
- **Salary breakdown:** the payroll as one bar split by player and measured against the salary floor, cap, luxury tax line and aprons (salaries from 1984-85).
- Roster and game log for any season.

### Ask AI (optional)
- A chat page for questions in plain English, such as "Who leads the league in assists?". It runs on the same stats functions as the pages, so its answers match the charts.
- It needs a Groq API key; everything else works without one.

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite |
| Styling | Tailwind CSS |
| Charts | Recharts, custom SVG (shot chart, payroll bar) |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| NBA Data Service | Python, FastAPI, `nba_api` |
| Salary Data | Basketball-Reference, loaded by a Python script |
| Validation | Zod |
| Authentication | JWT |
| AI chat (optional) | Groq API via the `openai` SDK, with function calling |
| Deployment | Vercel, Render |

### Why Python is used for NBA data

The main backend is Node.js and Express, but `nba_api` is a Python library. StatsHead keeps NBA data retrieval in a small FastAPI service, and the Express backend calls it over HTTP.

---

## System Architecture

```text
                   USER
                    |
                    v
          +-------------------+
          |   React Frontend  |
          |  (Vite, Recharts) |
          +-------------------+
                    |
                    | HTTP Requests
                    v
          +-------------------+
          |  Express Backend  |
          |      (Node.js)    |
          +-------------------+
                    |
          +---------+-----------+
          |         |           |
          v         v           v
     +---------+ +---------+ +-----------+
     | MongoDB | |   NBA   | | Groq API  |
     |  cache, | | Service | | (Ask AI,  |
     | salaries| +---------+ |  optional)|
     +---------+      |      +-----------+
                      v
                 +---------+
                 | nba_api |
                 +---------+
                      |
                      v
                   NBA.com
```

### Request flow

1. A page in the React frontend asks the Express API for the data behind a chart.
2. Express serves it from the MongoDB cache, or fetches it from the Python NBA service when the cache is empty or expired.
3. Express computes derived figures such as percentiles, leaderboards and filters, and returns them with a `lastUpdated` time.
4. The frontend draws the chart and its table view.

Salaries are not fetched live: a script loads them into MongoDB ahead of time.

---

## Project Structure

```text
StatsHead/
│
├── client/                     # React frontend
│   └── src/
│       ├── components/
│       │   ├── player/         # percentile radar, shot chart, career trends, salary
│       │   ├── compare/        # comparison radar
│       │   ├── team/           # payroll chart, rating trends
│       │   ├── leaders/
│       │   ├── stats/          # shared charts and tables
│       │   ├── layout/
│       │   └── chat/
│       ├── pages/
│       ├── services/
│       ├── hooks/
│       └── App.jsx
│
├── server/                     # Node.js backend
│   └── src/
│       ├── config/
│       ├── models/
│       ├── routes/
│       ├── controllers/
│       ├── services/           # stats, salaries, NBA service client, chat
│       ├── tools/              # AI chat tools
│       ├── middleware/
│       ├── utils/
│       └── app.js
│
├── nba-service/                # Python NBA data service
│   ├── app/
│   ├── scripts/                # build_salaries.py
│   ├── requirements.txt
│   └── Dockerfile
│
├── docs/                       # architecture.md, api.md
├── .env.example
└── README.md
```

---

## NBA Data Sources

StatsHead uses the [`nba_api`](https://github.com/swar/nba_api) Python package to retrieve statistics from NBA.com.

| Endpoint | Used for |
|---|---|
| `CommonAllPlayers` | Player directory |
| `CommonPlayerInfo` | Player bio |
| `LeagueDashPlayerStats` | League-wide table behind percentiles, leaders and the stat filter |
| `PlayerCareerStats` | Career trends and season tables |
| `PlayerGameLog` | Player game logs |
| `ShotChartDetail` | Shot charts and heatmaps |
| `LeagueLeaders` | League leaders |
| `LeagueDashTeamStats` | Team stats and league ranks |

Player salaries and the league's cap figures come from Basketball-Reference, via `nba-service/scripts/build_salaries.py`.

### Statistical categories

**Basic:** points, rebounds, assists, steals, blocks, turnovers, minutes, FG%, 3P%, FT%.

**Advanced:** TS%, eFG%, USG%, AST%, TOV%, rebound percentages, offensive/defensive/net rating, pace, PIE.

---

## Installation and Setup

### Prerequisites

- Node.js and npm
- Python 3.10+
- MongoDB
- Git

A Groq API key is only needed for the optional Ask AI page (free at https://console.groq.com/keys).

### 1. Clone the repository

```bash
git clone <repository-url>
cd StatsHead
```

### 2. Set up environment variables

Create `.env` files based on `.env.example`.

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/StatsHead
JWT_SECRET=your_jwt_secret
NBA_SERVICE_URL=http://localhost:8000

# Optional: enables the Ask AI page
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
```

Do not commit API keys or other secrets to Git.

### 3. Start the backend

```bash
cd server
npm install
npm run dev
```

### 4. Set up the Python NBA service

```bash
cd nba-service
python -m venv venv
```

Activate the virtual environment.

Windows:

```bash
venv\Scripts\activate
```

Linux/macOS:

```bash
source venv/bin/activate
```

Install dependencies and start the service:

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Load player salaries into MongoDB (uses `MONGODB_URI` from `server/.env`; about 2 minutes per season; afterwards rerun just the current season once a season):

```bash
pip install -r scripts/requirements.txt
python scripts/build_salaries.py 1984-85..2026-27
```

### 5. Start the frontend

```bash
cd client
npm install
npm run dev
```

To work on the UI without the backend, set `VITE_USE_MOCK=true`: the client then uses illustrative sample data.

---

## API Overview

The Express backend exposes these REST routes under `/api`. See [docs/api.md](docs/api.md) for parameters and response shapes.

### Players

| Method | Endpoint | Description |
|---|---|---|
| GET | `/players` | Paginated player directory (current or all time, by position or team) |
| GET | `/players/search?q=` | Search for players |
| GET | `/players/:id` | Player information |
| GET | `/players/:id/stats` | One season's basic and advanced stats |
| GET | `/players/:id/percentiles` | League percentiles for the season radar |
| GET | `/players/:id/career` | Career statistics |
| GET | `/players/:id/career/percentiles` | Percentiles for every season, for career trends |
| GET | `/players/:id/shots` | Shot chart data |
| GET | `/players/:id/salaries` | Salary by season, with league rank and salary cap |
| GET | `/players/:id/games` | Game logs |
| GET | `/players/compare` | Compare 2–5 players |

### Stats and teams

| Method | Endpoint | Description |
|---|---|---|
| GET | `/stats/leaders` | League leaders |
| POST | `/stats/query` | Stat filter: players meeting several conditions |
| GET | `/teams` | NBA teams |
| GET | `/teams/:id/stats` | Team statistics and league ranks |
| GET | `/teams/:id/roster` | Roster with per-game stats |
| GET | `/teams/:id/games` | Game log with ratings |
| GET | `/teams/:id/payroll` | Payroll by player, with cap figures |

### Chat (optional)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/chat` | Send a message |
| GET | `/chat` | List conversations |
| GET | `/chat/:id` | Get a conversation |
| DELETE | `/chat/:id` | Delete a conversation |

Most routes accept `season` (e.g. `2025-26`) and `seasonType` (`Regular Season` or `Playoffs`).

---

## Database Design

| Collection | Purpose |
|---|---|
| `caches` | Cached NBA service responses |
| `players` | Player information |
| `playerstats` | Player statistics by season |
| `salaries` | Player salaries by team and season (from Basketball-Reference) |
| `salarycaps` | League salary floor, cap, tax line and aprons by season |
| `users` | User accounts |
| `conversations` | Ask AI chat history |

NBA statistics are cached to cut repeated requests to NBA.com and speed up pages.

Unavailable statistics are `null`, never `0`, so missing data is not mistaken for a real value.

---

## Important Limitations

- `nba_api` is an unofficial client for NBA.com endpoints; NBA.com may throttle requests or change them.
- NBA.com often blocks requests from cloud hosts, so the NBA service may need to run elsewhere and lean on the cache.
- Statistics are not real-time, and cached data may be slightly out of date; every page shows when its data was fetched.
- Percentiles, the league-wide table and team stats start in 1996-97; salaries start in 1984-85.
- PER, BPM and VORP are not on NBA.com, so they are not available.
- The optional Ask AI page is limited by Groq's free-tier token limits.

---

## Development Roadmap

- [x] React frontend, Express backend and MongoDB.
- [x] Python NBA data service with `nba_api`.
- [x] Caching and data normalization.
- [x] Player pages: percentile radar, shot chart, career trends, game logs.
- [x] Player comparison.
- [x] League leaders and stat filter.
- [x] Team pages: rating trends, roster, game log.
- [x] Player salaries and team payroll breakdown.
- [x] Authentication.
- [x] Optional AI chat.
- [ ] Test API endpoints and error handling.
- [ ] Deploy frontend and backend.

---

## Project Goals

StatsHead aims to make NBA statistics easier to read through clear, interactive visualizations.

The project focuses on:

- Data visualization of player, team and salary data.
- Backend API design and service communication.
- Database design and caching.
- NBA statistical analysis.

**StatsHead — NBA statistics you can see.**
