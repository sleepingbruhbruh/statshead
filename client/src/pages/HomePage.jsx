import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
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
  return results.flatMap((r) => r.players);
}

export default function HomePage() {
  const [players, setPlayers] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    randomPlayers().then(setPlayers).catch(setError);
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
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Meet some players</h2>
            <button
              onClick={() => { setPlayers(null); randomPlayers().then(setPlayers).catch(setError); }}
              className="text-sm text-slate-400 hover:text-brand-400"
            >
              Shuffle ↻
            </button>
          </div>
          {error && <p className="text-sm text-red-400">⚠ {error.message}</p>}
          <div className="flex snap-x gap-4 overflow-x-auto pb-3">
            {(players || Array.from({ length: 5 })).map((p, i) => (
              <div key={p?.id ?? i} className="w-44 shrink-0 snap-start overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
                {p ? (
                  <>
                    <div className="bg-gradient-to-b from-brand-500/20 to-transparent">
                      <PlayerHeadshot id={p.id} name={p.name} className="h-32 w-full object-contain object-bottom" />
                    </div>
                    <div className="p-3">
                      <Link to={`/players/${p.id}`} className="block truncate font-medium text-slate-100 hover:text-brand-400">
                        {p.name}
                      </Link>
                      <p className="text-xs text-slate-500">{[p.team, p.positions?.join('-')].filter(Boolean).join(' · ')}</p>
                    </div>
                  </>
                ) : (
                  <div className="h-52 animate-pulse bg-slate-900" />
                )}
              </div>
            ))}
          </div>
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
        <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 text-sm text-slate-400">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="hover:text-brand-400">GitHub: sleepingbruhbruh</a>
            <a href={`mailto:${EMAIL}`} className="hover:text-brand-400">{EMAIL}</a>
          </div>
          <p className="text-xs text-slate-500">
            StatsHead is a personal project and is not affiliated with, endorsed by, or sponsored by the NBA or any of its teams.
            NBA and team names, logos and player images are trademarks of their respective owners and are used for informational purposes only.
          </p>
        </div>
      </footer>
    </div>
  );
}
