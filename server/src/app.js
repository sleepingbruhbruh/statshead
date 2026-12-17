const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const env = require('./config/env');
const { connectDatabase } = require('./config/database');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.set('trust proxy', 1); // behind Render/Vercel proxies, for correct client IPs in rate limiting
app.use(cors({ origin: env.CLIENT_ORIGIN.split(',').map((s) => s.trim()) }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', async (req, res) => {
  let nbaService = 'down';
  try {
    const r = await fetch(new URL('/health', env.NBA_SERVICE_URL), { signal: AbortSignal.timeout(3000) });
    if (r.ok) nbaService = 'ok';
  } catch { /* stays down */ }
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'ok' : 'down',
    nbaService,
    chat: env.GROQ_API_KEY ? 'configured' : 'not configured',
  });
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/chat', require('./routes/chat.routes'));
app.use('/api/players', require('./routes/player.routes'));
app.use('/api', require('./routes/stats.routes'));

app.use(notFound);
app.use(errorHandler);

async function start() {
  try {
    await connectDatabase();
  } catch (err) {
    console.error(`Could not connect to MongoDB at ${env.MONGODB_URI.replace(/\/\/[^@/]*@/, '//***@')}: ${err.message}`);
    process.exit(1);
  }
  app.listen(env.PORT, () => console.log(`StatsHead API listening on http://localhost:${env.PORT}`));
}

if (require.main === module) start();

module.exports = app;
