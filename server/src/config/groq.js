const OpenAI = require('openai');
const env = require('./env');

// Groq's API is OpenAI-compatible, so the official openai SDK is used with Groq's base URL.
// null when no key is configured: the chat endpoint then answers 503 and the rest of the API still works.
const groq = env.GROQ_API_KEY
  ? new OpenAI({ apiKey: env.GROQ_API_KEY, baseURL: 'https://api.groq.com/openai/v1' })
  : null;

module.exports = { groq, model: env.GROQ_MODEL };
