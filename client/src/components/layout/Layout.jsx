import { Link, NavLink, Outlet } from 'react-router-dom';
import useAuth from '../../hooks/useAuth.jsx';
import { USE_MOCK } from '../../services/api.js';

const links = [
  { to: '/', label: 'Chat', end: true },
  { to: '/players', label: 'Players' },
  { to: '/compare', label: 'Compare' },
  { to: '/leaders', label: 'Leaders' },
  { to: '/filter', label: 'Stat filter' },
  { to: '/teams', label: 'Teams' },
];

export default function Layout() {
  const { user, checking, logout } = useAuth();
  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
          <NavLink to="/" className="flex items-center gap-2 text-lg font-bold">
            <span>🏀</span>
            <span>Stats<span className="text-brand-500">Head</span></span>
          </NavLink>
          <nav className="flex flex-wrap gap-1">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 text-sm font-medium transition ${
                    isActive ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          {USE_MOCK && (
            <span
              className="ml-auto rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs text-amber-300"
              title="VITE_USE_MOCK=true — numbers are illustrative, not real NBA stats"
            >
              Demo data
            </span>
          )}
          {!USE_MOCK && !checking && (
            <div className="ml-auto flex items-center gap-3 text-sm">
              {user ? (
                <>
                  <span className="hidden text-slate-400 sm:inline">{user.name || user.email}</span>
                  <button onClick={logout} className="text-slate-400 hover:text-white">Sign out</button>
                </>
              ) : (
                <Link to="/login" className="rounded-md border border-slate-700 px-3 py-1.5 text-slate-300 hover:border-brand-500">
                  Sign in
                </Link>
              )}
            </div>
          )}
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
