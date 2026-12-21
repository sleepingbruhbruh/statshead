// Thin client for the Express REST API described in the README.
import * as mock from './mock.js';

const BASE = import.meta.env.VITE_API_URL || '';
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

// Anonymous visitors get a random id so the backend can keep their chat history separate.
function guestId() {
  let id = localStorage.getItem('guestId');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('guestId', id); }
  return id;
}

async function request(path, options = {}) {
  const token = localStorage.getItem('token');
  // Send the guest id even when signed in, so register/login can move guest chats to the account.
  const guest = { 'X-Guest-Id': guestId() };
  const res = await fetch(`${BASE}/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...guest,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (res.status === 401 && token) {
    // Expired or invalid token: drop it so later requests fall back to the guest id.
    localStorage.removeItem('token');
    window.dispatchEvent(new Event('auth:expired'));
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body.message || message;
      if (body.details?.length) message += `: ${body.details[0].field} ${body.details[0].message}`;
    } catch { /* not JSON */ }
    throw new Error(message);
  }
  return res.status === 204 ? null : res.json();
}

const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== '' && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

const live = {
  // Chat
  sendMessage: (message, conversationId) =>
    request('/chat', { method: 'POST', body: JSON.stringify({ message, conversationId }) }),
  listConversations: () => request('/chat'),
  getConversation: (id) => request(`/chat/${id}`),
  deleteConversation: (id) => request(`/chat/${id}`, { method: 'DELETE' }),

  // Players
  // { scope: 'current'|'all', position: 'G'|'F'|'C', team: 'BOS', page, limit } -> { players, page, pages, total }
  listPlayers: ({ scope, position, team, award, awards, sort, page, limit = 20 } = {}) => request(`/players${qs({ scope, position, team, award, awards, sort, page, limit })}`),
  searchPlayers: (q) => request(`/players/search${qs({ q })}`),
  getPlayer: (id) => request(`/players/${id}`),
  getPlayerStats: (id, season, seasonType) => request(`/players/${id}/stats${qs({ season, seasonType })}`),
  getPlayerCareer: (id) => request(`/players/${id}/career`),
  getPlayerPercentiles: (id, season) => request(`/players/${id}/percentiles${qs({ season })}`),
  getPlayerCareerPercentiles: (id) => request(`/players/${id}/career/percentiles`),
  getPlayerGames: (id, season) => request(`/players/${id}/games${qs({ season })}`),
  getPlayerShots: (id, season) => request(`/players/${id}/shots${qs({ season })}`),
  // -> { seasonsCovered, salaries: [{ season, team, salary, league_rank, players_ranked }] }
  getPlayerAwards: (id) => request(`/players/${id}/awards`),
  getPlayerSalaries: (id) => request(`/players/${id}/salaries`),
  comparePlayers: (ids, season) => request(`/players/compare${qs({ ids: ids.join(','), season })}`),

  // Stats
  // perMode: 'PerGame' | 'Totals' -> { stat, season, perMode, minGames, total, rows, lastUpdated }
  getLeaders: ({ stat, season, perMode, limit = 10 }) => request(`/stats/leaders${qs({ stat, season, perMode, limit })}`),
  // Every team's stats for a season -> { season, perMode, total, rows: [{ id, name, team (abbreviation), w, l, w_pct, ...stats }], lastUpdated }
  getLeagueTeams: ({ season, perMode } = {}) => request(`/stats/teams${qs({ season, perMode })}`),
  // body: { conditions: [{ stat, op, value }], season?, sortBy?, order?, limit?, minGames? }
  queryPlayers: (body) => request('/stats/query', { method: 'POST', body: JSON.stringify(body) }),

  // -> { season, teams: [{ id, name, conference, division, conf_rank, w, l, w_pct, conf_gb, home, road, l10, ppg, opp_ppg, diff, streak, clinch }] }
  getStandings: (season) => request(`/standings${qs({ season })}`),

  // Teams
  getTeams: () => request('/teams'),
  getTeamStats: (id, season, seasonType) => request(`/teams/${id}/stats${qs({ season, seasonType })}`),
  getTeamRoster: (id, season, seasonType) => request(`/teams/${id}/roster${qs({ season, seasonType })}`),
  // -> { season, seasonsCovered, total, cap: { minimum, cap, tax, first_apron, second_apron } | null, players: [{ id, name, salary }] }
  getTeamPayroll: (id, season) => request(`/teams/${id}/payroll${qs({ season })}`),
  getTeamGames: (id, season, seasonType) => request(`/teams/${id}/games${qs({ season, seasonType })}`),

  // Auth (the token is stored by AuthContext)
  register: (email, password, name) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify({ email, password, name: name || undefined }) }),
  login: (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => request('/auth/me'),
};

export const api = USE_MOCK ? mock : live;
