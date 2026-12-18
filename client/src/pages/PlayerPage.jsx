import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import useAsync from '../hooks/useAsync.js';
import { Status } from '../components/layout/Page.jsx';
import PlayerCard from '../components/player/PlayerCard.jsx';
import SeasonTable from '../components/player/SeasonTable.jsx';
import PercentileRadar from '../components/player/PercentileRadar.jsx';
import ShotChart from '../components/player/ShotChart.jsx';
import CareerTrends from '../components/player/CareerTrends.jsx';
import SalaryPanel from '../components/player/SalaryPanel.jsx';
import { TREND_COLORS, fmt } from '../utils/format.js';
import Matchup from '../components/team/Matchup.jsx';
import { Chips, Pager, SeasonSelect, Section, Updated } from '../components/layout/Controls.jsx';

const TABS = [
  { key: 'regular', label: 'Regular season' },
  { key: 'playoffs', label: 'Playoffs' },
  { key: 'games', label: 'Game logs' },
];

// LeagueDashPlayerStats (used for percentiles) starts in 1996-97.
const FIRST_LEAGUE_SEASON = '1996-97';
const GAMES_PER_PAGE = 10;

function GameLog({ games, page, onPage }) {
  if (!games.length) return <p className="text-sm text-slate-400">No games this season.</p>;
  const pages = Math.ceil(games.length / GAMES_PER_PAGE);
  const shown = games.slice(page * GAMES_PER_PAGE, (page + 1) * GAMES_PER_PAGE);
  const ma = (m, a) => (m == null ? '—' : `${m}-${a}`);
  const head = ['Date', 'Matchup', 'W/L', 'MIN', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'FG', '3P', 'FT', '+/-'];
  return (
    <div className="space-y-3">
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="w-full whitespace-nowrap text-sm tabular-nums">
        <thead>
          <tr className="bg-slate-800 text-xs font-semibold uppercase tracking-wide text-slate-300">
            {head.map((h, i) => <th key={h} className={`px-3 py-2.5 ${i < 3 ? 'text-left' : 'text-right'}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody className="bg-slate-900">
          {shown.map((g) => (
            <tr key={g.game_id ?? g.date} className="border-t border-slate-800/70 hover:bg-slate-800/40">
              <td className="px-3 py-2">{g.date}</td>
              <td className="px-3 py-2 text-slate-300"><Matchup text={g.matchup} /></td>
              <td className={`px-3 py-2 font-semibold ${g.result === 'W' ? 'text-slate-100' : 'text-slate-500'}`}>{g.result ?? '—'}</td>
              <td className="px-3 py-2 text-right">{fmt(g.min, 0)}</td>
              <td className="px-3 py-2 text-right font-semibold">{fmt(g.pts, 0)}</td>
              <td className="px-3 py-2 text-right">{fmt(g.reb, 0)}</td>
              <td className="px-3 py-2 text-right">{fmt(g.ast, 0)}</td>
              <td className="px-3 py-2 text-right">{fmt(g.stl, 0)}</td>
              <td className="px-3 py-2 text-right">{fmt(g.blk, 0)}</td>
              <td className="px-3 py-2 text-right">{ma(g.fgm, g.fga)}</td>
              <td className="px-3 py-2 text-right">{ma(g.fg3m, g.fg3a)}</td>
              <td className="px-3 py-2 text-right">{ma(g.ftm, g.fta)}</td>
              <td className="px-3 py-2 text-right">{g.plus_minus == null ? '—' : g.plus_minus > 0 ? `+${g.plus_minus}` : g.plus_minus}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {pages > 1 && <Pager page={page} perPage={GAMES_PER_PAGE} total={games.length} onChange={onPage} />}
    </div>
  );
}

export default function PlayerPage() {
  const { id } = useParams();
  const [tab, setTab] = useState('regular');
  const [radarSeason, setRadarSeason] = useState(null);
  const [logSeason, setLogSeason] = useState(null);
  const [logPage, setLogPage] = useState(0);

  const player = useAsync(() => api.getPlayer(id), [id]);
  const career = useAsync(() => api.getPlayerCareer(id), [id]);
  const salaries = useAsync(() => api.getPlayerSalaries(id), [id]);
  // Optional extra: the card shows without accolades if this fails.
  const awards = useAsync(() => api.getPlayerAwards(id), [id]);

  const seasons = career.data?.seasons || [];
  // Every regular season played, newest first (game logs go back further than league-wide data).
  const logSeasons = [...new Set(seasons.map((s) => s.season))].reverse();
  const gameSeason = logSeason ?? logSeasons[0];
  // Seasons with league-wide data, newest first.
  const radarSeasons = [...new Set(seasons.map((s) => s.season))].filter((s) => s >= FIRST_LEAGUE_SEASON).reverse();
  const season = radarSeason ?? radarSeasons[0];

  useEffect(() => { setRadarSeason(null); setLogSeason(null); setLogPage(0); setTab('regular'); }, [id]);
  useEffect(() => { setLogPage(0); }, [gameSeason]);

  const games = useAsync(
    () => (tab === 'games' && gameSeason ? api.getPlayerGames(id, gameSeason) : Promise.resolve(null)),
    [id, tab === 'games', gameSeason]
  );
  const percentiles = useAsync(
    () => (season ? api.getPlayerPercentiles(id, season) : Promise.resolve(null)),
    [id, season]
  );
  const shots = useAsync(
    () => (season ? api.getPlayerShots(id, season) : Promise.resolve(null)),
    [id, season]
  );

  const p = player.data;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8">
      <div className="grid gap-8 lg:grid-cols-[270px_minmax(0,1fr)]">
        <div className="space-y-3 lg:sticky lg:top-6 lg:self-start">
          <Status {...player} />
          {p && <PlayerCard player={p} accolades={awards.data?.accolades} />}
          <Link to={`/compare?add=${id}`} className="block text-sm text-brand-400 hover:underline">Compare with other players →</Link>
        </div>

        <div className="min-w-0 space-y-10">
          <Section
            title={`${p ? p.name : 'Player'} stats`}
            right={<Updated at={tab === 'games' ? games.data?.lastUpdated : career.data?.lastUpdated} />}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Chips items={TABS} value={tab} onChange={setTab} />
              {tab === 'games' && logSeasons.length > 0 && (
                <SeasonSelect seasons={logSeasons} value={gameSeason} onChange={setLogSeason} label="Game log season" />
              )}
            </div>
            {tab === 'games' ? (
              <>
                <Status {...games} />
                {games.data && (
                  <>
                    <p className="text-sm text-slate-400">{games.data.season} regular season, newest first</p>
                    <GameLog games={games.data.games} page={logPage} onPage={setLogPage} />
                  </>
                )}
                {!gameSeason && !career.loading && <p className="text-sm text-slate-400">No games found.</p>}
              </>
            ) : (
              <>
                <Status {...career} />
                {career.data && (
                  <SeasonTable
                    key={tab}
                    rows={tab === 'playoffs' ? career.data.playoffs : seasons}
                    career={tab === 'playoffs' ? career.data.careerPlayoffs : career.data.career}
                    playoffs={tab === 'playoffs'}
                  />
                )}
                <p className="text-xs text-slate-500">
                  Per-game averages. Arrows compare the current season with the previous one:
                  <span className="font-bold" style={{ color: TREND_COLORS.good }}> ↑ / ↓ </span>green is an improvement,
                  <span className="font-bold" style={{ color: TREND_COLORS.bad }}> ↑ / ↓ </span>red a decline (fewer fouls and turnovers count as improvement).
                </p>
              </>
            )}
          </Section>

          <Section
            title="Season profile"
            right={
              radarSeasons.length > 0 && (
                <SeasonSelect seasons={radarSeasons} value={season} onChange={setRadarSeason} />
              )
            }
          >
            {!career.loading && !radarSeasons.length && (
              <p className="text-sm text-slate-400">Percentiles and shot charts are available from {FIRST_LEAGUE_SEASON} onward.</p>
            )}
            {radarSeasons.length > 0 && salaries.error && <Status {...salaries} />}
            {radarSeasons.length > 0 && salaries.data && <SalaryPanel data={salaries.data} season={season} />}
            {radarSeasons.length > 0 && (
            <div className="grid gap-6 xl:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-300">Percentile vs league</h3>
              <Status {...percentiles} />
              {percentiles.data && (
                <>
                  <PercentileRadar data={percentiles.data} />
                  <p className="mt-4 text-xs text-slate-500">
                    Rank among players with at least {percentiles.data.minGames} games in {percentiles.data.season}
                    {' '}(100 = best; for TOV, fewer is better). * below the games or shot-volume minimum.
                    {' '}<Updated at={percentiles.data.lastUpdated} />
                  </p>
                </>
              )}
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-300">Shot chart</h3>
              <Status {...shots} />
              {shots.data && <ShotChart data={shots.data} />}
            </div>
            </div>
            )}
          </Section>

          <Section title="Career trends">
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <Status {...career} />
              {career.data && (
                <CareerTrends key={id} players={[{ id: Number(id), name: p?.name ?? 'Player' }]} careers={[seasons]} height={300} />
              )}
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
