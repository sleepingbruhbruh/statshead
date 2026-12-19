// Runs the function-calling loop (Groq, OpenAI-compatible API) for one user message.
const { groq, model } = require('../config/groq');
const { definitions, runTool } = require('../tools');

const knownTools = new Set(definitions.map((d) => d.function.name));
const HttpError = require('../utils/HttpError');
const { currentSeason } = require('../utils/season');

const MAX_ROUNDS = 5;          // model <-> tools round trips per message
// Kept small: Groq's free tier has low tokens-per-minute limits.
const HISTORY_MESSAGES = 6;    // earlier messages sent as context
const HISTORY_CHARS = 800;     // each earlier message is cut to this length
const MAX_TOOL_CHARS = 4000;   // cap on one tool result sent to the model
const MAX_OUTPUT_TOKENS = 3000; // generous: a cut-off tool call is reported as a malformed one
const TOOL_USE_RETRIES = 2;    // retries when the model writes a malformed tool call
const MAX_BLOCKS = 4;          // visuals attached to one answer

// Visuals built from tool results. Blocks about the same player or team are merged into one card with
// several sections; a comparison replaces its players' separate cards.
function addBlocks(blocks, incoming) {
  for (const b of incoming) {
    const same = blocks.find((x) => x.type === b.type && (b.type === 'player' || b.type === 'team') && x.id === b.id);
    if (same) Object.assign(same, b);
    else if (b.type === 'leaders' || b.type === 'query' || b.type === 'players' || b.type === 'compare' || b.type === 'player' || b.type === 'team') {
      const dup = blocks.find((x) => JSON.stringify(x) === JSON.stringify(b));
      if (!dup) blocks.push(b);
    }
  }
}

// The model sometimes writes headings, lists and tables despite being told not to; the visuals already show
// that data, so keep only the prose and at most MAX_SENTENCES sentences.
const MAX_SENTENCES = 3;
function proseOnly(text) {
  const prose = text.split('\n').map((l) => l.trim()).filter((l) => l
    && !/^(#{1,6}\s|[|>]|[-*•]\s|\d+[.)]\s|---)/.test(l)          // headings, tables, quotes, lists, rules
    && (/[.!?"”*]$/.test(l) || l.length > 80));                       // short unpunctuated lines are labels
  // Split after . ! ? before a capital letter, but not inside "$198.7 M" or after "vs." / "Jr.".
  const sentences = prose.join(' ').split(/(?<=[.!?])(?<!\b(?:vs|No|St|Jr|Sr|Mr|Dr)\.)\s+(?=[A-Z$"“*])/);
  return sentences.slice(0, MAX_SENTENCES).join(' ').replace(/\s+/g, ' ').trim();
}

function finishBlocks(blocks) {
  // Several players looked up on their stats is a comparison, even if the model never called compare_players.
  const stat = (b) => b.type === 'player' && (b.statLine || b.career || b.profile || b.percentiles);
  const statPlayers = blocks.filter(stat);
  if (statPlayers.length > 1 && !blocks.some((b) => b.type === 'compare')) {
    blocks = [{ type: 'compare', ids: statPlayers.slice(0, 4).map((b) => b.id) }, ...blocks.filter((b) => !stat(b))];
  }
  const compared = new Set(blocks.filter((b) => b.type === 'compare').flatMap((b) => b.ids));
  // A player is shown in the comparison, so drop a plain card that only repeats them.
  const kept = blocks.filter((b) => !(b.type === 'player' && compared.has(b.id)));
  // The visual the question is about comes first: people/teams, then lists.
  const rank = { compare: 0, player: 1, team: 1, leaders: 2, query: 2, players: 2 };
  return kept.map((b, i) => [b, i]).sort((a, b) => rank[a[0].type] - rank[b[0].type] || a[1] - b[1])
    .map(([b]) => b).slice(0, MAX_BLOCKS);
}

function systemPrompt() {
  return [
    'You are StatsHead, an NBA statistics assistant.',
    `Today is ${new Date().toISOString().slice(0, 10)}; the current season is ${currentSeason()}.`,
    'Rules:',
    '- Answer only from data returned by your tools. Never invent or estimate a statistic. If a tool fails or returns nothing, say so.',
    '- Look players up with search_players to get their id before calling other player tools. If the name is ambiguous, pick the most likely (active, famous) player and say which one you used.',
    '- Stats are per game unless stated. Percentages are fractions in the data: show 0.456 as 45.6%.',
    '- A missing field means the statistic is unavailable, not zero.',
    '- PER, BPM and VORP are not available from the NBA.com data source; say so if asked and offer TS%, USG%, net rating or PIE instead.',
    '- For "career" questions use get_player_stats with career=true.',
    '- When a question is about a player, the app shows that player\'s card (photo, team, accolades, stat line); for a team it shows the team card with its logo. Sections are added from the tools you call, in the same layout as the site:',
    '  get_player_stats(career=true) shows career stats and trend charts; get_player_percentiles the percentile radar; get_player_shot_chart the shot chart; get_player_salary the salary panel; get_player_game_logs the game log; compare_players the overlaid career trends and radar; get_team_stats / get_team_roster / get_team_payroll / get_team_games the team stats, roster, salary breakdown and game log with rating trends; leaders and query tools a ranked list.',
    '  So call the tool matching what the user wants to see (e.g. "how is X\'s shooting" -> get_player_shot_chart and/or get_player_percentiles; "compare" -> compare_players; "trend over the years" -> get_player_stats with career=true and focus_stats).',
    '- The visuals under your text are drawn from your tool results, so never write tables, lists or row-by-row data.',
    '- For any question comparing or ranking two or more players (who is better, who is the better scorer), call compare_players with all of them, and base the answer on its data, never on memory. For "prime" comparisons use each player\'s best seasons from get_player_stats with career=true.',
    '- Write plain prose only: no headings or labels (never write "Summary"), no bullet or numbered lists, no tables, no per-player or per-row figures. At most 3 sentences in one paragraph.',
    '- Always start with a short summary of the data in 1-2 sentences: state the key numbers that answer the question (the visuals below your text show the full data). Add reasoning or opinion only when the question asks for judgment (who is better, why, what changed, what it means).',
    '- Use list_players for directory questions (who won an award, players on a team or at a position).',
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

// Groq sometimes rejects a well-formed call the model wrote as plain JSON ({"name": ..., "arguments": {...}}).
// Its text comes back in the error, so read the call(s) from there and carry on as if the call had been accepted.
function recoverToolCalls(err) {
  const text = String(err.error?.failed_generation ?? '').replace(/^```(?:json)?|```$/g, '').trim();
  let parsed;
  try { parsed = JSON.parse(text); } catch { return null; }
  const calls = (Array.isArray(parsed) ? parsed : [parsed])
    .filter((c) => c && typeof c.name === 'string' && knownTools.has(c.name));
  if (!calls.length) return null;
  return {
    choices: [{
      message: {
        role: 'assistant', content: '',
        tool_calls: calls.map((c, i) => ({
          id: `recovered_${Date.now()}_${i}`, type: 'function',
          function: { name: c.name, arguments: typeof c.arguments === 'string' ? c.arguments : JSON.stringify(c.arguments ?? {}) },
        })),
      },
    }],
  };
}

async function complete(messages, toolChoice) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await groq.chat.completions.create({
        model, messages, max_completion_tokens: MAX_OUTPUT_TOKENS,
        // The last round has no tools, so the model has to write its answer.
        ...(toolChoice === 'none' ? {} : { tools: definitions, tool_choice: toolChoice }),
        // Reasoning tokens count against the quota too; lookups do not need much thinking.
        // The first attempt only; a retry after a malformed tool call uses the model's default effort.
        ...(/gpt-oss/.test(model) && attempt === 0 ? { reasoning_effort: 'low' } : {}),
      });
    } catch (err) {
      if (isToolUseFailed(err)) {
        const recovered = recoverToolCalls(err);
        if (recovered) return recovered;
        console.warn('Malformed tool call from the model:', String(err.error?.failed_generation ?? err.message).slice(0, 500));
        if (attempt < TOOL_USE_RETRIES) continue;
      }
      throw toGroqError(err);
    }
  }
}

/**
 * @param {Array<{role, content}>} history earlier messages of the conversation
 * @param {string} userMessage
 * @returns {{ content, blocks?, lastUpdated? }}
 */
async function answer(history, userMessage) {
  if (!groq) throw new HttpError(503, 'Chat is not configured: set GROQ_API_KEY');

  const messages = [
    { role: 'system', content: systemPrompt() },
    ...history.slice(-HISTORY_MESSAGES).map((m) => ({ role: m.role, content: (m.content || (m.blocks?.length ? '(showed the requested data)' : '')).slice(0, HISTORY_CHARS) })),
    { role: 'user', content: userMessage },
  ];
  const blocks = [];
  let lastUpdated;

  let nudged = false;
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
    const calls = finalRound ? [] : (msg.tool_calls || []).filter((c) => c.type === 'function');
    if (!calls.length && !msg.content?.trim() && !nudged && !finalRound) {
      // An empty reply (the model spent its output on reasoning, or wrote only an unusable call): ask once more.
      console.warn('Empty model reply:', JSON.stringify({ round, finish: completion.choices[0].finish_reason, toolCalls: msg.tool_calls?.length ?? 0, reasoning: String(msg.reasoning ?? '').slice(0, 300) }));
      nudged = true;
      messages.pop();
      messages.push({ role: 'user', content: 'Answer my question now in a short message, using the data you already have.' });
      continue;
    }
    if (!calls.length) {
      return {
        content: (blocks.length ? proseOnly(msg.content ?? '') : msg.content?.trim()) || (blocks.length ? 'Here is what I found.' : 'Sorry, I could not produce an answer.'),
        ...(blocks.length ? { blocks: finishBlocks(blocks) } : {}),
        ...(lastUpdated ? { lastUpdated } : {}),
      };
    }

    // Run this round's tool calls in parallel.
    const outputs = await Promise.all(calls.map((c) => runTool(c.function.name, c.function.arguments)));
    calls.forEach((c, i) => console.log(`[chat] round ${round}: ${c.function.name}(${c.function.arguments}) -> ${JSON.stringify(outputs[i].result).slice(0, 160)}`));
    calls.forEach((call, i) => {
      const out = outputs[i];
      if (out.display?.blocks) addBlocks(blocks, out.display.blocks);
      if (out.lastUpdated && (!lastUpdated || new Date(out.lastUpdated) < new Date(lastUpdated))) {
        lastUpdated = out.lastUpdated; // report the oldest data used
      }
      let content = JSON.stringify(out.result, (k, v) => (v === null ? undefined : v)); // null fields only cost tokens
      if (content.length > MAX_TOOL_CHARS) content = `${content.slice(0, MAX_TOOL_CHARS)}... [truncated]`;
      messages.push({ role: 'tool', tool_call_id: call.id, content });
    });
  }
  throw new HttpError(502, 'The assistant did not finish answering');
}

module.exports = { answer };
