import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Suspense, useEffect, useRef } from 'react';
import useAuth from '../../hooks/useAuth.jsx';
import { USE_MOCK } from '../../services/api.js';

const links = [
  { to: '/players', label: 'Players' },
  { to: '/compare', label: 'Compare' },
  { to: '/leaders', label: 'Leaders' },
  { to: '/teams', label: 'Teams' },
  { to: '/standings', label: 'Standings' },
  { to: '/chat', label: 'Ask AI' },
];

// Simple basketball mark; decorative, the wordmark next to it carries the name.
function LogoMark() {
  return (
    <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="sh-ball" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fdba74" />
          <stop offset="1" stopColor="#ea580c" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="14.5" fill="url(#sh-ball)" />
      <g fill="none" stroke="#431407" strokeWidth="1.6" strokeLinecap="round" opacity="0.85">
        <path d="M16 1.5v29M1.5 16h29" />
        <path d="M5.2 5.6c4.4 3.2 6.6 6.4 6.6 10.4s-2.2 7.2-6.6 10.4" />
        <path d="M26.8 5.6c-4.4 3.2-6.6 6.4-6.6 10.4s2.2 7.2 6.6 10.4" />
      </g>
    </svg>
  );
}

export default function Layout() {
  const { user, checking, logout } = useAuth();
  const { pathname } = useLocation();
  const main = useRef(null);

  // <main> is the scroll container, so reset it on navigation.
  useEffect(() => { main.current?.scrollTo({ top: 0 }); }, [pathname]);

  return (
    <div className="app-backdrop flex h-full flex-col">
      <a href="#main" className="skip-link">Skip to main content</a>
      <header className="z-30 border-b border-white/[0.07] bg-slate-950/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
          <NavLink to="/" className="flex items-center gap-2.5 rounded-md text-lg font-extrabold tracking-tight" translate="no" aria-label="StatsHead home">
            <LogoMark />
            <span>Stats<span className="text-brand-500">Head</span></span>
          </NavLink>
          <nav aria-label="Main" className="order-last -mx-1 flex w-full gap-1 overflow-x-auto px-1 sm:order-none sm:mx-0 sm:w-auto sm:overflow-visible sm:px-0">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-white/[0.08] text-white ring-1 ring-inset ring-white/10'
                      : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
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
              Demo Data
            </span>
          )}
          {!USE_MOCK && !checking && (
            <div className="ml-auto flex items-center gap-3 text-sm">
              {user ? (
                <>
                  <span className="hidden max-w-[12rem] truncate text-slate-400 sm:inline">{user.name || user.email}</span>
                  <button onClick={logout} className="rounded-md px-2 py-1 text-slate-400 transition-colors hover:text-white">Sign Out</button>
                </>
              ) : (
                <Link to="/login" className="rounded-md border border-white/15 px-3 py-1.5 text-slate-200 transition-colors hover:border-brand-500 hover:text-white">
                  Sign In
                </Link>
              )}
            </div>
          )}
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)] focus:outline-none">
        <Suspense fallback={<p role="status" aria-live="polite" className="p-8 text-sm text-slate-400">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
