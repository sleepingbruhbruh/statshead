# StatsHead — NBA Statistics AI Chatbot

StatsHead is an AI-powered NBA statistics chatbot that allows users to explore player statistics, compare players, analyze team performance, and ask questions about the NBA using natural language.

Instead of manually searching through statistics, users can ask questions such as:

- How many points per game does Stephen Curry average this season?
- Compare LeBron James and Michael Jordan's career statistics.
- Who are the top 10 players in assists this season?
- Find players averaging at least 25 PPG, 5 RPG, and 5 APG.
- Compare two players' shooting efficiency.

StatsHead uses AI function calling to understand user questions and retrieve actual NBA statistics from NBA data sources.

---

## Features

### AI-Powered Chatbot
- Ask NBA-related questions using natural language.
- Automatically identifies the statistics needed to answer a question.
- Retrieves real statistics through predefined backend tools.
- Supports multi-step questions and follow-up conversations.
- Provides explanations alongside statistical results.

### Player Statistics
- Search for NBA players.
- View player information and career statistics.
- Retrieve regular-season and playoff statistics.
- View individual game logs.
- Explore basic and advanced statistics.

### Player Comparison
- Compare multiple NBA players.
- Compare scoring, rebounds, assists, and shooting percentages.
- Analyze advanced statistics such as TS%, PER, and usage rate.
- Present comparisons using charts and tables.

### Advanced Statistical Queries
- Search for players using custom statistical conditions.
- Filter players by multiple statistical requirements.
- Retrieve league leaders for different statistical categories.

Example:

```text
Find players averaging:
- At least 25 points per game
- At least 5 rebounds per game
- At least 5 assists per game
```

### Data Management
- Store user accounts and chat history.
- Cache NBA statistics to reduce unnecessary API requests.
- Track when statistics were last retrieved.
- Normalize NBA data before storing or returning it.

---

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| AI | Groq API (OpenAI-compatible) |
| AI Integration | Function calling (tool use) via the `openai` SDK |
| NBA Data | `nba_api` |
| NBA Data Service | Python, FastAPI |
| Charts | Recharts |
| Validation | Zod |
| Authentication | JWT |
| Deployment | Vercel, Render |

### Why Python is Used for NBA Data

The main backend is built with Node.js and Express. However, the `nba_api` library is a Python library.

To use it without changing the main backend technology, StatsHead separates NBA data retrieval into a small Python service.

The Node.js backend communicates with this service through HTTP requests.

---

## System Architecture

```text
                   USER
                    |
                    v
          +-------------------+
          |   React Frontend  |
          |      (Vite)       |
          +-------------------+
                    |
                    | HTTP Requests
                    v
          +-------------------+
          |  Express Backend  |
          |      (Node.js)    |
          +-------------------+
                    |
          +---------+---------+
          |         |         |
          v         v         v
      +--------+ +--------+ +----------+
      |  Groq  | |MongoDB | | NBA      |
      |  API   | |        | | Service  |
      +--------+ +--------+ +----------+
                              |
                              v
                         +----------+
                         | nba_api  |
                         +----------+
                              |
                              v
                         NBA.com
```

### Request Flow

1. The user submits a question through the React frontend.
2. The Express backend sends the question to the Groq API.
3. The AI determines which statistical information is required.
4. The AI requests the appropriate backend tool through function calling.
5. The backend retrieves the required data from MongoDB or the Python NBA service.
6. The retrieved data is returned to the AI.
7. The AI generates a natural-language response.
8. The frontend displays the answer and any relevant statistical visualizations.

The AI does not directly access the database or execute arbitrary queries. All data retrieval is handled by predefined and validated backend functions.

---

## Project Structure

```text
StatsHead/
│
├── client/                     # React frontend
│   └── src/
│       ├── components/
│       │   ├── chat/
│       │   ├── stats/
│       │   └── layout/
│       ├── pages/
│       ├── services/
│       ├── hooks/
│       └── App.jsx
│
├── server/                     # Node.js backend
│   └── src/
│       ├── config/
│       │   ├── database.js
│       │   └── groq.js
│       │
│       ├── models/
│       │   ├── User.js
│       │   ├── Player.js
│       │   ├── PlayerStats.js
│       │   ├── Conversation.js
│       │   └── Cache.js
│       │
│       ├── routes/
│       │   ├── chat.routes.js
│       │   ├── player.routes.js
│       │   ├── stats.routes.js
│       │   └── auth.routes.js
│       │
│       ├── controllers/
│       ├── services/
│       ├── tools/
│       ├── middleware/
│       ├── utils/
│       └── app.js
│
├── nba-service/                # Python NBA data service
│   ├── app/
│   │   ├── main.py
│   │   ├── players.py
│   │   ├── statistics.py
│   │   ├── games.py
│   │   └── schemas.py
│   ├── requirements.txt
│   └── Dockerfile
│
├── docs/                       # Project documentation
│   ├── architecture.md
│   └── api.md
│
├── .env.example
├── .gitignore
└── README.md
```

---

## NBA Data Sources

StatsHead uses the [`nba_api`](https://github.com/swar/nba_api) Python package to retrieve statistics from NBA.com.

Some of the endpoints used include:

| Endpoint | Purpose |
|---|---|
| `CommonAllPlayers` | Retrieve NBA player lists |
| `CommonPlayerInfo` | Retrieve player information |
| `LeagueDashPlayerStats` | Retrieve league-wide player statistics |
| `PlayerCareerStats` | Retrieve player career statistics |
| `PlayerGameLog` | Retrieve individual game statistics |
| `LeagueLeaders` | Retrieve league leaders |
| `LeagueDashTeamStats` | Retrieve team statistics |
| `ShotChartDetail` | Retrieve player shot chart data |
| `PlayByPlayV3` | Retrieve play-by-play data |

### Statistical Categories

**Basic Statistics**
- Points per game (PPG)
- Rebounds per game (RPG)
- Assists per game (APG)
- Steals per game (SPG)
- Blocks per game (BPG)
- Field goal percentage (FG%)
- Three-point percentage (3P%)
- Free throw percentage (FT%)

**Advanced Statistics**
- True Shooting Percentage (TS%)
- Effective Field Goal Percentage (eFG%)
- Player Efficiency Rating (PER)
- Usage Percentage (USG%)
- Assist Percentage (AST%)
- Turnover Percentage (TOV%)
- Offensive Rating (ORTG)
- Defensive Rating (DRTG)
- Box Plus/Minus (BPM)
- Value Over Replacement Player (VORP)

---

## Installation and Setup

### Prerequisites

Make sure the following are installed:

- Node.js and npm
- Python 3.10+
- MongoDB
- Git

You will also need a Groq API key to use the AI chatbot (free at https://console.groq.com/keys).

### 1. Clone the Repository

```bash
git clone <repository-url>
cd StatsHead
```

### 2. Set Up Environment Variables

Create `.env` files based on `.env.example`.

Example backend configuration:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/StatsHead

GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b

JWT_SECRET=your_jwt_secret

NBA_SERVICE_URL=http://localhost:8000
```

Do not commit API keys or other secrets to Git.

### 3. Install Backend Dependencies

```bash
cd server
npm install
```

Start the Node.js backend:

```bash
npm run dev
```

### 4. Set Up the Python NBA Service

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

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the Python service:

```bash
uvicorn app.main:app --reload --port 8000
```

Load player salaries into MongoDB (uses `MONGODB_URI` from `server/.env`; about 2 minutes per season; afterwards rerun just the current season once a season):

```bash
pip install -r scripts/requirements.txt
python scripts/build_salaries.py 1984-85..2026-27
```

### 5. Install Frontend Dependencies

```bash
cd client
npm install
```

Start the React development server:

```bash
npm run dev
```

The frontend, Node.js backend, and Python NBA service should now be running independently.

---

## API Overview

The Express backend exposes the following REST API routes.

### Chat

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/chat` | Send a message to the AI chatbot |
| GET | `/api/chat` | Retrieve conversation history |
| GET | `/api/chat/:id` | Retrieve a specific conversation |
| DELETE | `/api/chat/:id` | Delete a conversation |

### Players

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/players?scope=&position=&team=&page=` | Paginated player directory (current or all time, G/F/C, team) |
| GET | `/api/players/search?q=` | Search for players |
| GET | `/api/players/:id` | Retrieve player information |
| GET | `/api/players/:id/stats` | Retrieve player statistics |
| GET | `/api/players/:id/games` | Retrieve player game logs |
| GET | `/api/players/:id/career` | Retrieve career statistics |
| GET | `/api/players/compare` | Compare players |

### Statistics

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/stats/leaders` | Retrieve league leaders |
| GET | `/api/teams` | Retrieve NBA teams |
| GET | `/api/teams/:id/stats` | Retrieve team statistics |

The API may accept additional query parameters such as season, season type, and statistical measurement type.

---

## AI Function Calling

StatsHead uses function calling (tool use) on Groq to connect natural-language questions with actual NBA data.

The backend provides predefined tools that the AI can request.

| Tool | Description |
|---|---|
| `search_players` | Search for NBA players |
| `get_player_info` | Retrieve player information |
| `get_player_stats` | Retrieve player statistics |
| `get_player_game_logs` | Retrieve game logs |
| `compare_players` | Compare multiple players |
| `get_league_leaders` | Retrieve league leaders |
| `query_player_leaders` | Filter players using custom conditions |
| `get_team_stats` | Retrieve team statistics |

For example, when a user asks:

```text
Compare Stephen Curry and Damian Lillard
in three-point shooting this season.
```

The AI can request player statistics for both players, retrieve their three-point shooting data, and generate a comparison based on the returned results.

---

## Database Design

StatsHead uses MongoDB to store application data and cached NBA statistics.

| Collection | Purpose |
|---|---|
| `users` | User accounts and authentication |
| `players` | Player information |
| `player_stats` | Player statistics by season |
| `conversations` | AI chat history |
| `cache` | Cached NBA API responses |
| `salaries` | Player salaries by team and season (from Basketball-Reference) |
| `salarycaps` | League salary floor, cap, tax line and aprons by season |

NBA statistics are cached to reduce repeated requests to NBA.com and improve response times.

Unavailable statistics should be represented as `null` rather than `0` to avoid confusing missing data with actual statistical values.

---

## Important Limitations

- `nba_api` is an unofficial Python client for NBA.com data endpoints.
- NBA.com may throttle requests or change its endpoints.
- Some requests may take a long time or fail, especially when hosted on cloud infrastructure.
- Statistics are not guaranteed to be real-time.
- Cached data may be slightly outdated.
- Advanced statistics depend on the availability of the corresponding NBA data.
- Groq's free tier has per-minute and per-day token limits; heavy use can hit them and the chat answers with a rate-limit message.

The application should handle failed requests, use caching, and display when statistics were last retrieved.

---

## Development Roadmap

- [x] Initialize React frontend and Express backend.
- [x] Set up MongoDB connection.
- [x] Create Python NBA data service.
- [x] Integrate `nba_api`.
- [x] Implement player search and player information endpoints.
- [x] Retrieve and normalize player statistics.
- [x] Implement caching.
- [x] Implement player comparison.
- [x] Implement advanced statistical queries.
- [x] Integrate AI function calling (Groq).
- [x] Implement AI conversation history.
- [x] Build chat interface.
- [x] Build player statistics dashboard.
- [x] Add charts and statistical visualizations.
- [x] Implement authentication.
- [ ] Test API endpoints and error handling.
- [ ] Deploy frontend and backend.

---

## Project Goals

StatsHead aims to demonstrate how AI can be integrated with external data sources and backend services to create an interactive sports analytics application.

The project focuses on:

- AI integration through function calling.
- Backend API design and service communication.
- Database design and caching.
- NBA statistical analysis.
- Natural-language data querying.
- Interactive data visualization.

**StatsHead — Making NBA statistics easier to explore through AI.**