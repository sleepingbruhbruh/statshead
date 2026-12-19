import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, USE_MOCK } from '../services/api.js';
import { STAT_COLUMNS, fmt } from '../utils/format.js';
import TeamLogo from '../components/team/TeamLogo.jsx';
import PlayerHeadshot from '../components/player/PlayerHeadshot.jsx';

const GITHUB_URL = 'https://github.com/sleepingbruhbruh';
const EMAIL = 'korn.sd15@gmail.com';

const GUIDE = [
  { to: '/players', icon: '🔎', title: 'Players', text: 'Search any player for a percentile profile, shot chart, career trends, salary and accolades.' },
  { to: '/compare', icon: '⚖️', title: 'Compare', text: 'Put players side by side on one radar chart and a stat-by-stat table.' },
  { to: '/leaders', icon: '🏆', title: 'Leaders', text: 'See who tops the league in any stat, per game or in totals, for any season.' },
  { to: '/filter', icon: '🎚️', title: 'Stat filter', text: 'Find players who clear your thresholds, like 25+ points and 40%+ from three.' },
  { to: '/teams', icon: '🏟️', title: 'Teams', text: 'Dig into rosters, rating trends and payroll against the salary cap.' },
  { to: '/chat', icon: '💬', title: 'Ask AI', text: 'Optional: ask questions in plain English and get answers backed by the data.' },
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

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-800 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-950">
        <div className="pointer-events-none absolute -right-24 top-1/2 h-[28rem] w-[28rem] -translate-y-1/2 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-400">NBA stats, visualized</p>
            <h1 className="mt-4 font-serif text-4xl font-semibold leading-tight text-white sm:text-5xl">
              The Game <br />Behind the Numbers
            </h1>
            <p className="mt-5 max-w-md text-lg text-slate-300">
              Explore percentile profiles, shot charts, career trends and salaries for every player, all in one place.
            </p>
            <Link
              to="/players"
              className="mt-8 inline-block rounded-md bg-brand-500 px-6 py-3 text-xs font-bold uppercase tracking-widest text-slate-950 shadow-lg shadow-brand-500/20 transition hover:bg-brand-400"
            >
              Browse players
            </Link>
          </div>
          <div className="flex justify-center md:justify-end">
            <div className="relative h-72 w-72 sm:h-80 sm:w-80">
              <div className="absolute inset-0 rounded-full bg-gradient-to-b from-brand-400 to-brand-600" />
              <div className="absolute inset-0 overflow-hidden rounded-b-[10rem] rounded-t-full">
                {featured ? (
                  <Link to={`/players/${featured.id}`} title={featured.name}>
                    <PlayerHeadshot id={featured.id} name={featured.name} size="large" className="absolute bottom-0 h-full w-full object-cover object-bottom" />
                  </Link>
                ) : (
                  <div className="h-full w-full animate-pulse bg-slate-900/20" />
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Random players */}
      <section className="relative z-10 mx-auto -mt-14 max-w-6xl px-4 pb-12">
        <div>
          {error && <p className="text-sm text-red-400">⚠ {error.message}</p>}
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
                  <div className="w-full max-w-4xl overflow-hidden rounded-2xl bg-slate-900 shadow-2xl shadow-black/50 md:flex">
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
                                ? <Link to={`/teams/${teamId}`} className="font-semibold uppercase tracking-wide text-brand-400 hover:underline">{abbr}</Link>
                                : abbr}
                              {p.positions?.length ? ` · ${p.positions.join('-')}` : ''}
                            </span>
                          );
                        })()}
                      </p>
                      <p className="mt-4 text-xs uppercase tracking-widest text-brand-400">
                        {p.latest ? `${p.latest.season} season` : 'Latest season'}
                      </p>
                      <dl className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
                        {STAT_COLUMNS.map((c) => (
                          <div key={c.key} className="rounded-md bg-slate-950/60 px-2 py-2 text-center">
                            <dd className="font-semibold text-white">
                              {c.format ? c.format(p.latest?.[c.key]) : fmt(p.latest?.[c.key])}
                            </dd>
                            <dt className="text-[10px] uppercase tracking-wider text-slate-500">{c.label}</dt>
                          </div>
                        ))}
                      </dl>
                      <Link
                        to={`/players/${p.id}`}
                        className="mt-5 inline-block rounded-md border border-brand-500 px-6 py-2 text-center text-sm font-medium text-brand-400 transition hover:bg-brand-500 hover:text-slate-950"
                      >
                        View more
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="h-72 w-full max-w-4xl animate-pulse rounded-2xl bg-slate-900" />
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
                  aria-current={i === index}
                  className={`h-2 rounded-full transition-all ${i === index ? 'w-6 bg-brand-500' : 'w-2 bg-slate-600 hover:bg-slate-500'}`}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Navigation guide */}
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <h2 className="text-2xl font-bold">Find your way around</h2>
        <p className="mt-1 text-sm text-slate-400">Everything is a click away from the top bar. Here’s what each section does.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GUIDE.map((g) => (
            <Link key={g.to} to={g.to} className="group rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-brand-500">
              <div className="text-2xl">{g.icon}</div>
              <h3 className="mt-3 font-semibold group-hover:text-brand-400">{g.title}</h3>
              <p className="mt-1 text-sm text-slate-400">{g.text}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-900/60">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-xs">
              <p className="text-lg font-bold">Stats<span className="text-brand-500">Head</span></p>
              <p className="mt-2 text-sm text-slate-400">An NBA stats visualization project built for fun and learning.</p>
            </div>
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Contact</h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2.5 text-slate-300 transition hover:text-brand-400">
                    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
                      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
                    </svg>
                    github.com/sleepingbruhbruh
                  </a>
                </li>
                <li>
                  <a href={`mailto:${EMAIL}`} className="inline-flex items-center gap-2.5 text-slate-300 transition hover:text-brand-400">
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
          <p className="mt-8 border-t border-slate-800 pt-6 text-xs leading-relaxed text-slate-500">
            StatsHead is a personal project and is not affiliated with, endorsed by, or sponsored by the NBA or any of its teams.
            NBA and team names, logos and player images are trademarks of their respective owners and are used for informational purposes only.
          </p>
        </div>
      </footer>
    </div>
  );
}
