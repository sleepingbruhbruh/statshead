import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../services/api.js';
import useAsync from '../hooks/useAsync.js';
import { Status } from '../components/layout/Page.jsx';
import { Chips, Pager, SeasonSelect, Section, Updated } from '../components/layout/Controls.jsx';
import TeamLogo from '../components/team/TeamLogo.jsx';
import Matchup from '../components/team/Matchup.jsx';
import RatingTrends from '../components/team/RatingTrends.jsx';
import PayrollChart from '../components/team/PayrollChart.jsx';
import PlayerHeadshot from '../components/player/PlayerHeadshot.jsx';
import { currentSeason, fmt, pct, seasonsSince } from '../utils/format.js';

const REGULAR = 'Regular Season';
const SEASON_TYPES = [
  { key: REGULAR, label: 'Regular season' },
  { key: 'Playoffs', label: 'Playoffs' },
];
// League-wide team stats (and so ranks) start in 1996-97.
const FIRST_SEASON_YEAR = 1996;
const GAMES_PER_PAGE = 15;

const signed = (v, digits = 1) => (v == null ? '—' : `${v > 0 ? '+' : ''}${Number(v).toFixed(digits)}`);

const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

// A missing season (e.g. no playoff games) comes back as a 404 with this message.
const isNoData = (error) => /no statistics|not found/i.test(error?.message || '');

// ---------- Team card (left column) ----------

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wider text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-semibold text-slate-100">{children ?? '—'}</dd>
    </div>
  );
}

function TeamCard({ team, stats, coach, season, seasons, onSeason, seasonType, onSeasonType }) {
  return (
    <aside className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
      <div className="flex h-44 items-center justify-center bg-gradient-to-b from-brand-600/40 to-slate-800">
        <TeamLogo abbr={team?.abbreviation} size="size-32" className="drop-shadow-lg" />
      </div>
      <div className="space-y-5 p-5">
        <div>
          <h1 className="text-2xl font-extrabold uppercase leading-tight tracking-wide">{team?.name ?? 'Team'}</h1>
          {stats && (
            <p className="mt-1 text-3xl font-bold tabular-nums">
              {stats.w ?? '—'}–{stats.l ?? '—'}
              <span className="ml-2 text-sm font-normal text-slate-400">{season}</span>
            </p>
          )}
        </div>

        <div className="space-y-3 border-t border-slate-800 pt-4">
          <SeasonSelect seasons={seasons} value={season} onChange={onSeason} className="w-full" />
          <Chips items={SEASON_TYPES} value={seasonType} onChange={onSeasonType} />
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-slate-800 pt-4 text-sm">
          <Field label="Win %">{stats ? pct(stats.w_pct) : null}</Field>
          <Field label="League rank">
            {stats?.ranks?.w_pct ? `${ordinal(stats.ranks.w_pct)} of ${stats.teams_in_league}` : null}
          </Field>
          <Field label="Net rating">{stats ? signed(stats.net_rating) : null}</Field>
          <Field label="Pace">{stats ? fmt(stats.pace) : null}</Field>
          <Field label="Head coach">{coach}</Field>
          <Field label="Founded">{team?.year_founded}</Field>
        </dl>
        <Link to="/teams" className="block text-sm text-brand-400 hover:underline">← All teams</Link>
      </div>
    </aside>
  );
}

// ---------- Team stats ----------

const GROUPS = [
  ['Scoring', [['PPG', 'pts'], ['FG%', 'fg_pct', pct], ['3P%', 'fg3_pct', pct], ['FT%', 'ft_pct', pct], ['TS%', 'ts_pct', pct]]],
  ['Per game', [['RPG', 'reb'], ['APG', 'ast'], ['SPG', 'stl'], ['BPG', 'blk'], ['TOV', 'tov']]],
  ['Advanced', [['Off. rating', 'off_rating'], ['Def. rating', 'def_rating'], ['Net rating', 'net_rating', signed],
    ['Pace', 'pace'], ['+/-', 'plus_minus', signed]]],
];

function TeamStats({ t }) {
  return (
    <div className="space-y-5">
      {GROUPS.map(([group, items]) => (
        <div key={group}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{group}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {items.map(([label, key, format = fmt]) => (
              <div key={key} className="rounded-lg border border-slate-800 bg-slate-900 p-3">
                <div className="text-xs text-slate-400">{label}</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">{format(t[key])}</div>
                {t.ranks?.[key] && (
                  <div className="mt-0.5 text-xs text-slate-500">{ordinal(t.ranks[key])} in NBA</div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="text-xs text-slate-500">
        Per-game averages. Ranks are among all {t.teams_in_league ?? 30} teams, 1st = best
        (fewest turnovers, lowest defensive rating).
      </p>
    </div>
  );
}

// ---------- Roster ----------

const ROSTER_COLS = [
  { key: 'gp', label: 'GP', digits: 0 },
  { key: 'min', label: 'MIN' },
  { key: 'pts', label: 'PTS' },
  { key: 'reb', label: 'REB' },
  { key: 'ast', label: 'AST' },
  { key: 'stl', label: 'STL' },
  { key: 'blk', label: 'BLK' },
  { key: 'fg_pct', label: 'FG%', format: pct },
  { key: 'fg3_pct', label: '3P%', format: pct },
  { key: 'ft_pct', label: 'FT%', format: pct },
  { key: 'plus_minus', label: '+/-', format: signed },
];

function Roster({ players, isCurrent }) {
  // Clicking a header cycles: unsorted → desc → asc → unsorted (the roster's own order).
  // The jersey column starts ascending instead, since low numbers first is the natural read.
  const [sort, setSort] = useState({ key: 'pts', dir: 'desc' });
  const cycleSort = (key) => {
    const first = key === 'jersey' ? 'asc' : 'desc';
    const second = first === 'desc' ? 'asc' : 'desc';
    setSort((s) => {
      if (s?.key !== key) return { key, dir: first };
      return s.dir === first ? { key, dir: second } : null;
    });
  };
  const rows = useMemo(() => {
    if (!sort) return players;
    const value = (p) => (sort.key === 'jersey'
      ? (p.jersey === '' || p.jersey == null || Number.isNaN(Number(p.jersey)) ? null : Number(p.jersey))
      : p.stats?.[sort.key]);
    const sign = sort.dir === 'desc' ? -1 : 1;
    return [...players].sort((a, b) => {
      const av = value(a), bv = value(b);
      if (av == null) return bv == null ? 0 : 1; // missing values stay at the bottom either way
      if (bv == null) return -1;
      return sign * (av - bv);
    });
  }, [players, sort]);

  if (!players.length) return <p className="text-sm text-slate-400">No roster listed for this season.</p>;
  const former = players.some((p) => !p.on_roster);
  const th = (key, label, align = 'text-right') => {
    const active = sort?.key === key;
    return (
      <th className={`px-3 py-2.5 ${align}`} aria-sort={active ? (sort.dir === 'desc' ? 'descending' : 'ascending') : undefined}>
        <button onClick={() => cycleSort(key)} className={`uppercase hover:text-white ${active ? 'text-brand-400' : ''}`}>
          {label}{active && (sort.dir === 'desc' ? ' ↓' : ' ↑')}
        </button>
      </th>
    );
  };

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full whitespace-nowrap text-sm tabular-nums">
          <thead>
            <tr className="bg-slate-800 text-xs font-semibold uppercase tracking-wide text-slate-300">
              {th('jersey', '#', 'text-left')}
              <th className="px-3 py-2.5 text-left">Player</th>
              <th className="px-3 py-2.5 text-left">Pos</th>
              <th className="px-3 py-2.5 text-right">Age</th>
              <th className="px-3 py-2.5 text-left">Ht</th>
              <th className="px-3 py-2.5 text-right">Exp</th>
              {ROSTER_COLS.map((c) => th(c.key, c.label))}
            </tr>
          </thead>
          <tbody className="bg-slate-900">
            {rows.map((p) => (
              <tr key={p.id} className={`border-t border-slate-800/70 hover:bg-slate-800/40 ${p.on_roster ? '' : 'text-slate-400'}`}>
                <td className="px-3 py-1.5 text-slate-400">{p.jersey ?? ''}</td>
                <td className="px-3 py-1.5">
                  <Link to={`/players/${p.id}`} className="flex items-center gap-2 font-medium hover:text-brand-400">
                    <PlayerHeadshot id={p.id} name={p.name} className="h-8 w-11 shrink-0 object-contain object-bottom" />
                    {p.name}{!p.on_roster && <span className="text-slate-500" title="Not on the listed roster"> †</span>}
                  </Link>
                </td>
                <td className="px-3 py-1.5">{p.position ?? '—'}</td>
                <td className="px-3 py-1.5 text-right">{fmt(p.age, 0)}</td>
                <td className="px-3 py-1.5">{p.height ?? '—'}</td>
                <td className="px-3 py-1.5 text-right">{p.exp ?? '—'}</td>
                {ROSTER_COLS.map((c) => (
                  <td key={c.key} className={`px-3 py-1.5 text-right ${c.key === sort?.key ? 'font-semibold' : ''}`}>
                    {p.stats ? (c.format ? c.format(p.stats[c.key]) : fmt(p.stats[c.key], c.digits ?? 1)) : '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">
        Per-game stats with this team only. Click a stat to sort (again to flip, a third time to clear).
        {former && (isCurrent
          ? ' † Played for the team this season but is no longer on the roster.'
          : ' † Played for the team this season but is not on its listed end-of-season roster.')}
      </p>
    </div>
  );
}

// ---------- Game log ----------

function GameLog({ games, page, onPage }) {
  if (!games.length) return <p className="text-sm text-slate-400">No games this season.</p>;
  const shown = games.slice(page * GAMES_PER_PAGE, (page + 1) * GAMES_PER_PAGE);
  const ma = (m, a) => (m == null ? '—' : `${m}-${a}`);
  const head = ['Date', 'Matchup', 'Result', 'Record', 'REB', 'AST', 'STL', 'BLK', 'TOV', 'FG', '3P', 'FT', 'ORtg', 'DRtg', 'Net'];
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full whitespace-nowrap text-sm tabular-nums">
          <thead>
            <tr className="bg-slate-800 text-xs font-semibold uppercase tracking-wide text-slate-300">
              {head.map((h, i) => <th key={h} className={`px-3 py-2.5 ${i < 4 ? 'text-left' : 'text-right'}`}>{h}</th>)}
            </tr>
          </thead>
          <tbody className="bg-slate-900">
            {shown.map((g) => (
              <tr key={g.game_id ?? g.date} className="border-t border-slate-800/70 hover:bg-slate-800/40">
                <td className="px-3 py-2">{g.date}</td>
                <td className="px-3 py-2 text-slate-300"><Matchup text={g.matchup} /></td>
                <td className={`px-3 py-2 font-semibold ${g.result === 'W' ? 'text-slate-100' : 'text-slate-500'}`}>
                  {g.result ?? '—'} {g.pts ?? '—'}–{g.opp_pts ?? '—'}
                </td>
                <td className="px-3 py-2 text-slate-400">{g.record}</td>
                <td className="px-3 py-2 text-right">{fmt(g.reb, 0)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.ast, 0)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.stl, 0)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.blk, 0)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.tov, 0)}</td>
                <td className="px-3 py-2 text-right">{ma(g.fgm, g.fga)}</td>
                <td className="px-3 py-2 text-right">{ma(g.fg3m, g.fg3a)}</td>
                <td className="px-3 py-2 text-right">{ma(g.ftm, g.fta)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.off_rating)}</td>
                <td className="px-3 py-2 text-right">{fmt(g.def_rating)}</td>
                <td className="px-3 py-2 text-right font-semibold">{signed(g.net_rating)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {games.length > GAMES_PER_PAGE && <Pager page={page} perPage={GAMES_PER_PAGE} total={games.length} onChange={onPage} />}
    </div>
  );
}

// ---------- Page ----------

export default function TeamPage() {
  const { id } = useParams();
  // A link may open a given season and type, e.g. /teams/1610612747?season=2019-20&type=playoffs.
  const [searchParams] = useSearchParams();
  const linkedSeason = searchParams.get('season');
  const linkedType = searchParams.get('type') === 'playoffs' ? 'Playoffs' : REGULAR;
  const [seasonChoice, setSeasonChoice] = useState(linkedSeason);
  const [seasonType, setSeasonType] = useState(linkedType);
  const [logPage, setLogPage] = useState(0);

  const teams = useAsync(() => api.getTeams(), []);
  const team = teams.data?.find((t) => String(t.id) === id);
  const now = currentSeason();
  const seasons = seasonsSince(Math.max(FIRST_SEASON_YEAR, team?.year_founded ?? FIRST_SEASON_YEAR));
  // A linked season the team has no stats for (before 1996-97 or its founding) falls back to now.
  const season = seasonChoice && (!team || seasons.includes(seasonChoice)) ? seasonChoice : now;
  const isCurrent = season === now;
  const typeLabel = seasonType === REGULAR ? 'regular season' : 'playoffs';

  useEffect(() => { setSeasonChoice(linkedSeason); setSeasonType(linkedType); }, [id, linkedSeason, linkedType]);
  useEffect(() => { setLogPage(0); }, [id, season, seasonType]);

  const stats = useAsync(() => api.getTeamStats(id, season, seasonType), [id, season, seasonType]);
  const roster = useAsync(() => api.getTeamRoster(id, season, seasonType), [id, season, seasonType]);
  const games = useAsync(() => api.getTeamGames(id, season, seasonType), [id, season, seasonType]);
  const payroll = useAsync(() => api.getTeamPayroll(id, season), [id, season]);
  // Rating trends are for the current regular season; reuse the game log when it is that one.
  const trendGames = useAsync(
    () => (isCurrent && seasonType !== REGULAR ? api.getTeamGames(id, season, REGULAR) : Promise.resolve(null)),
    [id, isCurrent, seasonType]
  );
  const trend = isCurrent ? (seasonType === REGULAR ? games : trendGames) : null;

  const coach = roster.data?.coaches?.find((c) => c.type === 'Head Coach')?.name;
  const unknownTeam = teams.data && !team;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8">
      {unknownTeam ? (
        <p className="text-sm text-slate-400">No team with id {id}. <Link to="/teams" className="text-brand-400 hover:underline">See all teams</Link></p>
      ) : (
      <div className="grid gap-8 lg:grid-cols-[270px_minmax(0,1fr)]">
        <div className="space-y-3 lg:sticky lg:top-6 lg:self-start">
          <Status loading={teams.loading} error={teams.error} />
          <TeamCard
            team={team} stats={stats.data} coach={coach}
            season={season} seasons={seasons} onSeason={setSeasonChoice}
            seasonType={seasonType} onSeasonType={setSeasonType}
          />
        </div>

        <div className="min-w-0 space-y-10">
          <Section title={`${season} team stats`} right={<Updated at={stats.data?.lastUpdated} />}>
            {isNoData(stats.error) ? (
              <p className="text-sm text-slate-400">No {typeLabel} games in {season}.</p>
            ) : (
              <Status {...stats} />
            )}
            {stats.data && <TeamStats t={stats.data} />}
          </Section>

          <Section title="Roster" right={<Updated at={roster.data?.lastUpdated} />}>
            <Status {...roster} />
            {roster.data && <Roster players={roster.data.players} isCurrent={isCurrent} />}
          </Section>

          <Section title={`${season} salary breakdown`} right={<Updated at={payroll.data?.lastUpdated} />}>
            <Status {...payroll} />
            {payroll.data && (payroll.data.players.length ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                <PayrollChart data={payroll.data} />
                <p className="mt-4 text-xs text-slate-500">
                  Salaries from Basketball-Reference. A player traded during the season is listed with the team they
                  ended it with, at the full salary; waived players count against the team that still pays them.
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                No salary data for {season}.
                {payroll.data.seasonsCovered?.length > 0 && ` Salaries are available for ${payroll.data.seasonsCovered.at(-1)} to ${payroll.data.seasonsCovered[0]}.`}
              </p>
            ))}
          </Section>

          <Section title="Game log" right={<Updated at={games.data?.lastUpdated} />}>
            <Status {...games} />
            {games.data && (
              <>
                <p className="text-sm text-slate-400">{games.data.season} {typeLabel}, newest first</p>
                <GameLog games={games.data.games} page={logPage} onPage={setLogPage} />
              </>
            )}
          </Section>

          {isCurrent && (
            <Section title="Rating trends">
              {trend && <Status {...trend} />}
              {trend?.data && (
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                  <RatingTrends games={trend.data.games} />
                </div>
              )}
            </Section>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
