# Deploying StatsHead

StatsHead is three services. Vercel hosts two of them; the Python NBA service needs a container host.

| Service | Where | Root directory |
|---|---|---|
| React client | Vercel project 1 | `client` |
| Express API | Vercel project 2 (serverless function, `server/api/index.js`) | `server` |
| NBA service (FastAPI) | Render / Railway / Fly (uses `nba-service/Dockerfile`) | `nba-service` |
| Database | MongoDB Atlas (allow access from `0.0.0.0/0`, as Vercel IPs vary) | |

## Order
1. Deploy `nba-service` from its Dockerfile; note its URL.
2. Create the Atlas cluster; copy the connection string.
3. Vercel project for `server` (Root Directory `server`). Environment variables:
   `MONGODB_URI`, `JWT_SECRET`, `NBA_SERVICE_URL` (step 1), `CLIENT_ORIGIN` (the client's final URL, comma-separate extras), optional `GROQ_API_KEY`, `GROQ_MODEL`, `JWT_EXPIRES_IN`.
4. Vercel project for `client` (Root Directory `client`). Environment variables:
   `VITE_API_URL` = the server project's URL (no trailing slash), `VITE_USE_MOCK=false`.
5. Redeploy the server after the client URL is known so `CLIENT_ORIGIN` matches.

Check `<server-url>/api/health`: `database` and `nbaService` should both be `ok`.

Notes: the API function has a 60 s limit (`server/vercel.json`; raise it on Pro if chat needs longer). Free-tier hosts for the NBA service sleep when idle, so the first request can be slow.
