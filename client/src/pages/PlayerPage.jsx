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
import GameLog from '../components/player/GameLog.jsx';
import { TREND_COLORS } from '../utils/format.js';
import { Chips, SeasonSelect, Section, Updated } from '../components/layout/Controls.jsx';

const TABS = [
  { key: 'regular', label: 'Regular season' },
  { key: 'playoffs', label: 'Playoffs' },
  { key: 'games', label: 'Game logs' },
];

// LeagueDashPlayerStats (used for percentiles) starts in 1996-97.
const FIRST_LEAGUE_SEASON = '1996-97';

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
  // Every season has a radar; before the league-wide data starts its percentiles are N/A.
  const radarSeasons = logSeasons;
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
    () => (season && season >= FIRST_LEAGUE_SEASON ? api.getPlayerShots(id, season) : Promise.resolve(null)),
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
            {radarSeasons.length > 0 && salaries.error && <Status {...salaries} />}
            {radarSeasons.length > 0 && salaries.data && <SalaryPanel data={salaries.data} season={season} />}
            {radarSeasons.length > 0 && (
            <div className="grid gap-6 xl:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-slate-900 p-5">
              <h3 className="mb-4 text-sm font-bold  text-slate-300">Percentile vs league</h3>
              <Status {...percentiles} />
              {percentiles.data && (
                <>
                  <PercentileRadar data={percentiles.data} />
                  <p className="mt-4 text-xs text-slate-500">
                    {percentiles.data.noLeagueData
                      ? `Note: percentile data only exists from ${FIRST_LEAGUE_SEASON} onward, so percentiles for ${percentiles.data.season} are shown as 0. Per-game values come from the player's season line (N/A where not recorded).`
                      : `Rank among players with at least ${percentiles.data.minGames} games in ${percentiles.data.season} (100 = best; for TOV, fewer is better). * below the games or shot-volume minimum.`}
                    {' '}<Updated at={percentiles.data.lastUpdated} />
                  </p>
                </>
              )}
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-slate-900 p-5">
              <h3 className="mb-4 text-sm font-bold  text-slate-300">Shot chart</h3>
              {season < FIRST_LEAGUE_SEASON && (
                <p className="text-sm text-slate-400">Shot charts are available from {FIRST_LEAGUE_SEASON} onward.</p>
              )}
              <Status {...shots} />
              {shots.data && <ShotChart data={shots.data} />}
            </div>
            </div>
            )}
          </Section>

          <Section title="Career trends">
            <div className="rounded-xl border border-white/[0.08] bg-slate-900 p-5">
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
