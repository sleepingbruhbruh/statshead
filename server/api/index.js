// Vercel serverless entry: reuses the Express app and keeps one MongoDB connection per warm instance.
const app = require('../src/app');
const { connectDatabase } = require('../src/config/database');

let connecting;
function ensureDatabase() {
  connecting ??= connectDatabase().catch((err) => {
    connecting = undefined; // retry on the next request
    throw err;
  });
  return connecting;
}

module.exports = async (req, res) => {
  try {
    await ensureDatabase();
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    return res.status(503).json({ error: 'Database unavailable' });
  }
  return app(req, res);
};
