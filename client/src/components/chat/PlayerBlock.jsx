// A player in a chat answer: the same card as the player page (face, team, accolades, stat line), with
// the sections the question asked for (career, percentiles, shot chart, salary, game log) under it.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api.js';
import useAsync from '../../hooks/useAsync.js';
import { Status } from '../layout/Page.jsx';
import { Chips, Updated } from '../layout/Controls.jsx';
import { Accolades } from '../player/PlayerCard.jsx';
import PlayerHeadshot from '../player/PlayerHeadshot.jsx';
import TeamLogo from '../team/TeamLogo.jsx';
import SeasonTable from '../player/SeasonTable.jsx';
import CareerTrends from '../player/CareerTrends.jsx';
import PercentileRadar from '../player/PercentileRadar.jsx';
import ShotChart from '../player/ShotChart.jsx';
import SalaryPanel from '../player/SalaryPanel.jsx';
import GameLog from '../player/GameLog.jsx';
import { currentSeason, pct, fmt } from '../../utils/format.js';

const STAT_TILES = [
  ['GP', 'gp', (v) => fmt(v, 0)], ['MIN', 'min'], ['PTS', 'pts'], ['REB', 'reb'], ['AST', 'ast'],
  ['STL', 'stl'], ['BLK', 'blk'], ['FG%', 'fg_pct', pct], ['3P%', 'fg3_pct', pct], ['FT%', 'ft_pct', pct],
];

export function SubSection({ title, right, children }) {
  return (
    <section className="space-y-3 border-t border-slate-800 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold uppercase tracking-wide text-slate-300">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

// Picks the season row (the combined "TOT" row for traded players) or, with no season, the latest/career line.
function statLine(b, player, career) {
  if (!career) return null;
  const playoffs = b.seasonType === 'Playoffs';
  const rows = playoffs ? career.playoffs : career.seasons;
  const pick = (season) => rows.filter((r) => r.season === season).find((r) => r.team === 'TOT') ?? rows.find((r) => r.season === season);
  const kind = playoffs ? 'playoffs' : 'regular season';
  if (b.season) {
    const row = pick(b.season);
    return row ? { row, label: `${b.season} ${kind}, per game` } : null;
  }
  if (player.is_active && career.seasons.length) {
    const season = career.seasons.at(-1).season;
    return { row: pick(season), label: `${season} ${kind}, per game` };
  }
  return career.career ? { row: career.career, label: 'Career, per game' } : null;
}

// Only what the question is about is shown: the stat line for stats/profile questions, accolades for
// profile/award questions. A salary or shot chart question gets just the face, name and team.
function Summary({ b, player, awards, career }) {
  const p = player;
  const line = b.statLine || b.profile ? statLine(b, p, career.data) : null;
  const showAwards = b.profile || b.awards;
  const info = [p.position, p.height, p.weight ? `${p.weight} lb` : null, p.jersey ? `#${p.jersey}` : null].filter(Boolean);
  return (
    <div className="grid sm:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="relative flex h-40 items-end justify-center overflow-hidden bg-gradient-to-b from-brand-600/40 to-slate-800 sm:h-auto sm:min-h-44">
        {p.jersey && <span className="absolute right-3 top-1 text-6xl font-black text-white/10" aria-hidden="true">{p.jersey}</span>}
        <PlayerHeadshot id={p.id} name={p.name} size="large" className="relative h-40 w-auto object-contain object-bottom" />
      </div>
      <div className="min-w-0 space-y-4 p-5">
        <div>
          <Link to={`/players/${p.id}`} className="text-2xl font-extrabold uppercase leading-tight tracking-wide hover:text-brand-400">{p.name}</Link>
          {p.is_active && p.team_name ? (
            <Link to={`/teams/${p.team_id}`} className="mt-1 flex items-center gap-2 font-semibold uppercase tracking-wide text-brand-400 hover:underline">
              <TeamLogo abbr={p.team} size="size-6" />{p.team_name}
            </Link>
          ) : (
            <p className="mt-1 text-sm uppercase tracking-wide text-slate-500">{p.is_active ? 'Free agent' : 'Retired'}</p>
          )}
          <p className="mt-1 text-sm text-slate-400">{info.join(' · ')}{p.from_year ? ` · ${p.from_year}–${p.is_active ? 'now' : p.to_year}` : ''}</p>
        </div>
        {showAwards && <Accolades items={awards.data?.accolades} />}
        {line?.row && (
          <div>
            <p className="mb-2 text-xs uppercase tracking-wide text-slate-500">{line.label}</p>
            <dl className="grid grid-cols-5 gap-2 sm:grid-cols-10">
              {STAT_TILES.map(([label, key, f = fmt]) => (
                <div key={key} className="rounded-lg border border-slate-800 bg-slate-950/60 px-2 py-1.5 text-center">
                  <dt className="text-[10px] uppercase tracking-wide text-slate-500">{label}</dt>
                  <dd className="text-sm font-semibold tabular-nums">{f(line.row[key])}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}

function CareerSection({ b, player, career }) {
  const [view, setView] = useState('trends');
  const c = career.data;
  if (!c) return <Status {...career} />;
  return (
    <SubSection
      title="Career"
      right={<Chips items={[{ key: 'trends', label: 'Trends' }, { key: 'seasons', label: 'By season' }]} value={view} onChange={setView} />}
    >
      {view === 'trends' ? (
        <CareerTrends
          players={[{ id: player.id, name: player.name }]} careers={[c.seasons]} height={260}
          initialStats={b.career.stats} initialScale={b.career.scale}
        />
      ) : (
        <div className="overflow-x-auto"><SeasonTable rows={c.seasons} career={c.career} /></div>
      )}
    </SubSection>
  );
}

function PercentilesSection({ id, season }) {
  const r = useAsync(() => api.getPlayerPercentiles(id, season), [id, season]);
  return (
    <SubSection title={`Percentile vs league${season ? ` · ${season}` : ''}`} right={<Updated at={r.data?.lastUpdated} />}>
      <Status {...r} />
      {r.data && (
        <>
          <PercentileRadar data={r.data} />
          <p className="text-xs text-slate-500">
            Rank among players with at least {r.data.minGames} games (100 = best; for TOV, fewer is better). * below the games or shot-volume minimum.
          </p>
        </>
      )}
    </SubSection>
  );
}

function ShotsSection({ id, season }) {
  const r = useAsync(() => api.getPlayerShots(id, season), [id, season]);
  return (
    <SubSection title={`Shot chart${season ? ` · ${season}` : ''}`} right={<Updated at={r.data?.lastUpdated} />}>
      <Status {...r} />
      {r.data && <ShotChart data={r.data} />}
    </SubSection>
  );
}

function SalarySection({ id, season }) {
  const r = useAsync(() => api.getPlayerSalaries(id), [id]);
  const covered = r.data?.seasonsCovered ?? [];
  const now = currentSeason();
  const shown = season ?? (covered.includes(now) ? now : covered[0] ?? now);
  return (
    <SubSection title="Salary">
      <Status {...r} />
      {r.data && <SalaryPanel data={r.data} season={shown} />}
    </SubSection>
  );
}

function GamesSection({ id, season }) {
  const [page, setPage] = useState(0);
  const r = useAsync(() => api.getPlayerGames(id, season), [id, season]);
  return (
    <SubSection title={`Game log${r.data ? ` · ${r.data.season}` : ''}`} right={<Updated at={r.data?.lastUpdated} />}>
      <Status {...r} />
      {r.data && <GameLog games={r.data.games} page={page} onPage={setPage} />}
    </SubSection>
  );
}

export default function PlayerBlock({ block: b }) {
  const player = useAsync(() => api.getPlayer(b.id), [b.id]);
  // Optional extras: the card still shows if these fail.
  const awards = useAsync(() => (b.profile || b.awards ? api.getPlayerAwards(b.id).catch(() => null) : Promise.resolve(null)), [b.id, b.profile, b.awards]);
  const career = useAsync(() => api.getPlayerCareer(b.id), [b.id]);

  if (!player.data) {
    return <div className="rounded-xl border border-slate-800 bg-slate-900 p-5"><Status {...player} /></div>;
  }
  return (
    <article className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
      <Summary b={b} player={player.data} awards={awards} career={career} />
      {b.career && <CareerSection b={b} player={player.data} career={career} />}
      {b.percentiles && <PercentilesSection id={b.id} season={b.percentiles.season} />}
      {b.shots && <ShotsSection id={b.id} season={b.shots.season} />}
      {b.salary && <SalarySection id={b.id} season={b.salary.season} />}
      {b.games && <GamesSection id={b.id} season={b.games.season} />}
    </article>
  );
}
