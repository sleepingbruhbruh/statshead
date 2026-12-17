// Runs the function-calling loop (Groq, OpenAI-compatible API) for one user message.
const { groq, model } = require('../config/groq');
const { definitions, runTool } = require('../tools');
const HttpError = require('../utils/HttpError');
const { currentSeason } = require('../utils/season');

const MAX_ROUNDS = 6;          // model <-> tools round trips per message
// Kept small: Groq's free tier has low tokens-per-minute limits.
const HISTORY_MESSAGES = 12;   // earlier messages sent as context
const MAX_TOOL_CHARS = 12000;  // cap on one tool result sent to the model
const TOOL_USE_RETRIES = 1;    // retries when the model writes a malformed tool call

function systemPrompt() {
  return [
    'You are StatsHead, an NBA statistics assistant.',
    `Today is ${new Date().toISOString().slice(0, 10)}; the current season is ${currentSeason()}.`,
    'Rules:',
    '- Answer only from data returned by your tools. Never invent or estimate a statistic. If a tool fails or returns nothing, say so.',
    '- Look players up with search_players to get their id before calling other player tools. If the name is ambiguous, pick the most likely (active, famous) player and say which one you used.',
    '- Stats are per game unless stated. Percentages are fractions in the data: show 0.456 as 45.6%.',
    '- null means the statistic is unavailable, not zero.',
    '- PER, BPM and VORP are not available from the NBA.com data source; say so if asked and offer TS%, USG%, net rating or PIE instead.',
    '- For "career" questions use get_player_stats with career=true.',
    '- Be concise: lead with the answer, then a short explanation. The app renders tables and charts from your tool results, so do not repeat large tables in text; summarize the key numbers.',
    '- Decline questions unrelated to basketball politely.',
  ].join('\n');
}

const isToolUseFailed = (err) => err.status === 400 && (err.error?.code ?? err.code) === 'tool_use_failed';

function toGroqError(err) {
  if (err instanceof HttpError) return err;
  if (err.status === 401) return new HttpError(502, 'Groq rejected the API key');
  if (err.status === 429) return new HttpError(503, 'Groq rate limit reached; try again in a minute');
  if (err.status === 413) return new HttpError(503, 'The request was too large for the Groq rate limit; try a narrower question');
  if (err.status === 404) return new HttpError(502, `Groq model not found: ${model}`);
  if (isToolUseFailed(err)) return new HttpError(502, 'The model could not form a valid data request; try rephrasing');
  return new HttpError(502, `Groq request failed: ${err.message}`);
}

async function complete(messages, toolChoice) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await groq.chat.completions.create({ model, messages, tools: definitions, tool_choice: toolChoice });
    } catch (err) {
      if (isToolUseFailed(err) && attempt < TOOL_USE_RETRIES) continue;
      throw toGroqError(err);
    }
  }
}

/**
 * @param {Array<{role, content}>} history earlier messages of the conversation
 * @param {string} userMessage
 * @returns {{ content, table?, chart?, lastUpdated? }}
 */
async function answer(history, userMessage) {
  if (!groq) throw new HttpError(503, 'Chat is not configured: set GROQ_API_KEY');

  const messages = [
    { role: 'system', content: systemPrompt() },
    ...history.slice(-HISTORY_MESSAGES).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage },
  ];
  let display;
  let lastUpdated;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const finalRound = round === MAX_ROUNDS - 1;
    const completion = await complete(messages, finalRound ? 'none' : 'auto');
    const msg = completion.choices[0].message;
    // Send back only standard fields: Groq rejects extras such as `reasoning` in request messages.
    messages.push({
      role: 'assistant',
      content: msg.content ?? '',
      ...(msg.tool_calls?.length ? { tool_calls: msg.tool_calls } : {}),
    });
    const calls = (msg.tool_calls || []).filter((c) => c.type === 'function');
    if (!calls.length) {
      return {
        content: msg.content?.trim() || 'Sorry, I could not produce an answer.',
        ...(display || {}),
        ...(lastUpdated ? { lastUpdated } : {}),
      };
    }

    // Run this round's tool calls in parallel.
    const outputs = await Promise.all(calls.map((c) => runTool(c.function.name, c.function.arguments)));
    calls.forEach((call, i) => {
      const out = outputs[i];
      if (out.display) display = out.display; // the latest visualization wins
      if (out.lastUpdated && (!lastUpdated || new Date(out.lastUpdated) < new Date(lastUpdated))) {
        lastUpdated = out.lastUpdated; // report the oldest data used
      }
      let content = JSON.stringify(out.result);
      if (content.length > MAX_TOOL_CHARS) content = `${content.slice(0, MAX_TOOL_CHARS)}... [truncated]`;
      messages.push({ role: 'tool', tool_call_id: call.id, content });
    });
  }
  throw new HttpError(502, 'The assistant did not finish answering');
}

module.exports = { answer };
