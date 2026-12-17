// Validates environment variables once at startup.
const { z } = require('zod');

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  GROQ_API_KEY: z.string().optional(),
  // Must be a Groq model that supports tool use; see https://console.groq.com/docs/tool-use
  GROQ_MODEL: z.string().default('openai/gpt-oss-120b'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  NBA_SERVICE_URL: z.string().url().default('http://localhost:8000'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  console.error('Copy server/.env.example to server/.env and fill it in.');
  process.exit(1);
}

module.exports = parsed.data;
