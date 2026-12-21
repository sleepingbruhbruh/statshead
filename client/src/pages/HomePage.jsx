import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, USE_MOCK } from '../services/api.js';
import { STAT_COLUMNS, fmt } from '../utils/format.js';
import TeamLogo from '../components/team/TeamLogo.jsx';
import PlayerHeadshot from '../components/player/PlayerHeadshot.jsx';
import PlayerSearch from '../components/stats/PlayerSearch.jsx';

const GITHUB_URL = 'https://github.com/sleepingbruhbruh';
const EMAIL = 'korn.sd15@gmail.com';

const GUIDE = [
  { to: '/players', title: 'Players', text: 'Search any player for a percentile profile, shot chart, career trends, salary and accolades, or filter the list by stats like 25+ points and 40%+ from three.' },
  { to: '/compare', title: 'Compare', text: 'Put players side by side on one radar chart and a stat-by-stat table.' },
  { to: '/leaders', title: 'Leaders', text: 'See who tops the league in any stat, per game or in totals, for any season.' },
  { to: '/teams', title: 'Teams', text: 'Dig into rosters, rating trends and payroll against the salary cap.' },
  { to: '/chat', title: 'Ask AI', text: 'Optional: ask questions in plain English and get answers backed by the data.' },
];

// Pick up to `count` distinct players at random pages of the current-player list.
async function randomPlayers(count = 5) {
  const first = await api.listPlayers({ scope: 'current', limit: 1, page: 1 });
  const total = first.total || first.players.length;
  const pages = new Set();
  while (pages.size < Math.min(count, total)) pages.add(1 + Math.floor(Math.random() * total));
  const results = await Promise.all([...pages].map((page) => api.listPlayers({ scope: 'current', limit: 1, page })));
  const picked = results.flatMap((r) => r.players);
  // Attach each player's most recent regular season; a failed lookup just leaves the stats blank.
  return Promise.all(picked.map(async (p) => {
    try {
      const { seasons } = await api.getPlayerCareer(p.id);
      return { ...p, latest: seasons.at(-1) };
    } catch { return p; }
  }));
}

// The picked players (with their latest season) are kept in localStorage so a refresh doesn't refetch them.
const CACHE_KEY = `home:players:${USE_MOCK ? 'mock' : 'live'}`;
const CACHE_TTL = 24 * 60 * 60 * 1000;

function readCache() {
  try {
    const { at, players } = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (Date.now() - at < CACHE_TTL && players?.length) return players;
  } catch { /* missing or corrupt */ }
  return null;
}

export default function HomePage() {
  const [players, setPlayers] = useState(readCache);
  const [error, setError] = useState(null);
  const scroller = useRef(null);
  const [index, setIndex] = useState(0);
  const drag = useRef(null);
  const [teamIds, setTeamIds] = useState({});
  useEffect(() => {
    api.getTeams()
      .then((teams) => setTeamIds(Object.fromEntries(teams.map((t) => [t.abbreviation, t.id]))))
      .catch(() => {});
  }, []);

  const goTo = (i) => scroller.current?.scrollTo({ left: i * scroller.current.clientWidth, behavior: 'smooth' });
  const onScroll = (e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth));

  // Mouse drag-to-scroll (touch already swipes natively). Snapping is switched off while dragging.
  const onPointerDown = (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 5) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.classList.remove('snap-mandatory', 'scroll-smooth');
    }
    if (d.moved) e.currentTarget.scrollLeft = d.left - dx;
  };
  const endDrag = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    const el = e.currentTarget;
    const target = Math.round(el.scrollLeft / el.clientWidth);
    el.classList.add('snap-mandatory', 'scroll-smooth');
    el.scrollTo({ left: target * el.clientWidth, behavior: 'smooth' });
  };
  // A drag that ends over a link shouldn't navigate.
  const onClickCapture = (e) => {
    if (drag.current?.moved) { e.preventDefault(); e.stopPropagation(); }
  };

  useEffect(() => {
    if (players) return;
    randomPlayers()
      .then((list) => {
        setPlayers(list);
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), players: list })); } catch { /* storage full */ }
      })
      .catch(setError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const featured = players?.[0];
  const navigate = useNavigate();

  return (
    <div>
      {/* Hero */}
      <section className="overflow-x-clip border-b border-white/[0.08]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-[1.15fr_1fr] md:py-20">
          <div className="min-w-0">
            <h1 className="font-serif text-4xl font-semibold leading-[1.08] text-white sm:text-6xl">
              The Game <br />Behind the Numbers
            </h1>
            <p className="mt-5 max-w-md text-lg text-slate-300">
              Percentile profiles, shot charts, career trends and salaries for every NBA player.
            </p>
            <div className="mt-8 max-w-md">
              <PlayerSearch onSelect={(p) => navigate(`/players/${p.id}`)} placeholder="Search a player, e.g. Curry…" />
              <p className="mt-3 text-sm text-slate-400">
                or <Link to="/players" className="font-semibold text-brand-400 underline-offset-4 hover:underline">browse all players</Link>
              </p>
            </div>
          </div>
          <div className="flex justify-center md:justify-end">
            <div className="relative h-56 w-56 sm:h-80 sm:w-80">
              <div className="absolute inset-0 rounded-full bg-brand-500" />
              <div className="absolute inset-0 overflow-hidden rounded-b-[10rem] rounded-t-full">
                {featured ? (
                  <Link to={`/players/${featured.id}`} title={featured.name}>
                    <PlayerHeadshot id={featured.id} name={featured.name} size="large" className="absolute bottom-0 h-full w-full object-cover object-bottom" />
                  </Link>
                ) : (
                  <div className="h-full w-full motion-safe:animate-pulse bg-slate-950/20" />
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Random players */}
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div>
          {error && <p role="alert" className="text-sm text-red-400"><span aria-hidden="true">⚠ </span>{error.message}</p>}
          <div
            ref={scroller}
            onScroll={onScroll}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onClickCapture={onClickCapture}
            onDragStart={(e) => e.preventDefault()}
            className="flex cursor-grab touch-pan-x select-none snap-x snap-mandatory overflow-x-auto scroll-smooth pb-3 [scrollbar-width:none] active:cursor-grabbing [&::-webkit-scrollbar]:hidden"
          >
            {(players || [null]).map((p, i) => (
              <div key={p?.id ?? i} className="flex w-full shrink-0 snap-center justify-center px-1 py-3">
                {p ? (
                  <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/[0.08] bg-slate-900 shadow-2xl shadow-black/50 md:flex">
                    <div className="bg-gradient-to-b from-brand-500/30 to-transparent pt-4 md:flex md:w-72 md:shrink-0 md:items-center md:bg-gradient-to-r md:pt-0">
                      <PlayerHeadshot id={p.id} name={p.name} size="large" className="h-48 w-full object-contain object-bottom md:h-auto md:max-h-80 md:object-center" />
                    </div>
                    <div className="flex-1 p-5 md:p-6">
                      <Link to={`/players/${p.id}`} className="text-xl font-bold text-slate-100 hover:text-brand-400 md:text-2xl">
                        {p.name}
                      </Link>
                      <p className="mt-2 flex items-center gap-2 text-sm text-slate-300">
                        <TeamLogo abbr={p.latest?.team || p.team} size="size-6" />
                        {(() => {
                          const abbr = p.latest?.team || p.team;
                          const teamId = p.latest?.team_id ?? p.team_id ?? teamIds[abbr];
                          return (
                            <span>
                              {teamId != null
                                ? <Link to={`/teams/${teamId}`} className="font-semibold  text-brand-400 hover:underline">{abbr}</Link>
                                : abbr}
                              {p.positions?.length ? ` · ${p.positions.join('-')}` : ''}
                            </span>
                          );
                        })()}
                      </p>
                      <p className="mt-4 text-xs  text-brand-400">
                        {p.latest ? `${p.latest.season} season` : 'Latest season'}
                      </p>
                      <dl className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
                        {STAT_COLUMNS.map((c) => (
                          <div key={c.key} className="rounded-lg border border-white/[0.05] bg-slate-950/60 px-2 py-2.5 text-center">
                            <dd className="text-lg font-bold tabular-nums text-white">
                              {c.format ? c.format(p.latest?.[c.key]) : fmt(p.latest?.[c.key])}
                            </dd>
                            <dt className="text-[10px]  text-slate-400">{c.label}</dt>
                          </div>
                        ))}
                      </dl>
                      <Link
                        to={`/players/${p.id}`}
                        className="mt-5 inline-block rounded-md border border-brand-500 px-6 py-2 text-center text-sm font-semibold text-brand-400 transition-colors hover:bg-brand-500 hover:text-slate-950"
                      >
                        View More
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="h-72 w-full max-w-4xl motion-safe:animate-pulse rounded-2xl bg-slate-900" />
                )}
              </div>
            ))}
          </div>
          {players && (
            <div className="mt-2 flex items-center justify-center gap-2">
              {players.map((p, i) => (
                <button
                  key={p.id}
                  onClick={() => goTo(i)}
                  aria-label={`Show ${p.name}`}
                  aria-current={i === index ? 'true' : undefined}
                  className="group flex h-6 items-center px-1"
                >
                  <span className={`block h-2 rounded-full transition-[width,background-color] ${i === index ? 'w-6 bg-brand-500' : 'w-2 bg-slate-600 group-hover:bg-slate-400'}`} />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Navigation guide */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <h2 className="text-2xl font-bold tracking-tight">Find Your Way Around</h2>
        <ul className="mt-5 divide-y divide-white/[0.08] border-y border-white/[0.08]">
          {GUIDE.map((g) => (
            <li key={g.to}>
              <Link to={g.to} className="group grid gap-1 px-1 py-4 transition-colors hover:bg-white/[0.03] sm:grid-cols-[11rem_1fr_auto] sm:items-baseline sm:gap-6">
                <span className="font-semibold text-white transition-colors group-hover:text-brand-400">{g.title}</span>
                <span className="text-sm text-slate-400">{g.text}</span>
                <span className="hidden text-slate-500 transition-transform group-hover:translate-x-1 group-hover:text-brand-400 sm:inline" aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-slate-900/60 pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-xs">
              <p className="text-lg font-bold" translate="no">Stats<span className="text-brand-500">Head</span></p>
              <p className="mt-2 text-sm text-slate-400">An NBA stats visualization project built for fun and learning.</p>
            </div>
            <div>
              <h2 className="text-xs font-semibold tracking-[0.2em] text-slate-500">Contact</h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <a href={GITHUB_URL} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-2.5 text-slate-300 transition-colors hover:text-brand-400">
                    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
                      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
                    </svg>
                    github.com/sleepingbruhbruh
                  </a>
                </li>
                <li>
                  <a href={`mailto:${EMAIL}`} className="inline-flex items-center gap-2.5 text-slate-300 transition-colors hover:text-brand-400">
                    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="m3 7 9 6 9-6" />
                    </svg>
                    {EMAIL}
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <p className="mt-8 border-t border-white/[0.08] pt-6 text-xs leading-relaxed text-slate-400">
            StatsHead is a personal project and is not affiliated with, endorsed by, or sponsored by the NBA or any of its teams.
            NBA and team names, logos and player images are trademarks of their respective owners and are used for informational purposes only.
          </p>
        </div>
      </footer>
    </div>
  );
}
