import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api.js';
import useAsync from '../hooks/useAsync.js';
import Page, { Status } from '../components/layout/Page.jsx';
import { SeasonSelect, Updated } from '../components/layout/Controls.jsx';
import TeamLogo from '../components/team/TeamLogo.jsx';
import { currentSeason, pct, seasonsSince, signed } from '../utils/format.js';

const FIRST_SEASON_YEAR = 1996;
const COLUMNS = [
  ['W', 'w'], ['L', 'l'], ['Pct', 'w_pct', pct], ['GB', 'conf_gb', (v) => (v ? v : '-')],
  ['Conf', 'conf_record'], ['Home', 'home'], ['Away', 'road'], ['L10', 'l10'], ['Strk', 'streak'], ['Diff', 'diff', signed],
];

// Clinch codes shown beside a team's name.
const CLINCH_KEY = {
  w: 'Clinched the Western Conference (best record)',
  x: 'Clinched a playoff spot',
  ps: 'Clinched a postseason spot',
  pi: 'Clinched a play-in spot',
  o: 'Eliminated from playoff contention',
  e: 'Clinched the Eastern Conference (best record)',
  a: 'Clinched the Atlantic Division',
  c: 'Clinched the Central Division',
  se: 'Clinched the Southeast Division',
  nw: 'Clinched the Northwest Division',
  p: 'Clinched the Pacific Division',
  sw: 'Clinched the Southwest Division',
};

const CONFERENCES = [['West', 'Western Conference'], ['East', 'Eastern Conference']];

function ConferenceTable({ rows, abbrById, highlight }) {
  const codes = Object.keys(CLINCH_KEY).filter((c) => rows.some((t) => t.clinch === c));
  const th = 'px-3 py-2 text-right text-xs font-semibold text-slate-400';
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-white/[0.08]">
              <th className="w-10 px-3 py-2 text-left text-xs font-semibold text-slate-400">#</th>
              <th className="px-3 py-2 text-left text-xs font-semibold text-slate-400">Team</th>
              {COLUMNS.map(([label]) => <th key={label} className={th}>{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => (
              <tr
                key={t.id}
                className={`border-b border-white/[0.04] last:border-0 ${String(t.id) === highlight ? 'bg-brand-500/10' : ''} ${i === 5 || i === 9 ? 'border-b-white/20' : ''}`}
              >
                <td className="px-3 py-2 text-slate-400">{t.conf_rank}</td>
                <td className="px-3 py-2">
                  <Link to={`/teams/${t.id}`} className="flex items-center gap-2 font-semibold hover:text-brand-400">
                    <TeamLogo abbr={abbrById[t.id]} size="size-6" />
                    {t.name}
                    {t.clinch && <span className="text-xs font-normal text-slate-500">{t.clinch}</span>}
                  </Link>
                </td>
                {COLUMNS.map(([label, key, format]) => (
                  <td key={label} className="px-3 py-2 text-right">{format ? format(t[key]) : (t[key] ?? '—')}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {codes.length > 0 && (
        <dl className="flex flex-wrap gap-x-5 gap-y-1 border-t border-white/[0.06] px-4 py-3 text-xs text-slate-400">
          {codes.map((c) => (
            <div key={c} className="flex gap-1.5">
              <dt className="font-semibold text-slate-300">{c}</dt>
              <dd>{CLINCH_KEY[c]}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

// League standings for one season, split by conference. /standings?season=2024-25&team=<id> highlights a team.
export default function StandingsPage() {
  const [params, setParams] = useSearchParams();
  const now = currentSeason();
  const seasons = seasonsSince(FIRST_SEASON_YEAR);
  const requested = params.get('season');
  const season = seasons.includes(requested) ? requested : now;
  const highlight = params.get('team');

  const standings = useAsync(() => api.getStandings(season), [season]);
  const teams = useAsync(() => api.getTeams(), []);
  const abbrById = Object.fromEntries((teams.data || []).map((t) => [t.id, t.abbreviation]));
  const [tab, setTab] = useState(null);
  const highlighted = standings.data?.teams?.find((t) => String(t.id) === highlight);
  const conference = tab || highlighted?.conference || 'West';
  const byConf = (conf) => (standings.data?.teams || [])
    .filter((t) => t.conference === conf)
    .sort((a, b) => a.conf_rank - b.conf_rank);

  const setSeason = (s) => {
    const next = new URLSearchParams(params);
    next.set('season', s);
    setParams(next, { replace: true });
  };

  return (
    <Page
      title={`${season} standings`}
      subtitle="Regular season. The top six teams in each conference qualify directly; seeds 7–10 enter the play-in."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SeasonSelect seasons={seasons} value={season} onChange={setSeason} />
        <Updated at={standings.data?.lastUpdated} />
      </div>
      <Status {...standings} />
      {standings.data && (
        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-slate-900">
          <div className="grid grid-cols-2" role="tablist">
            {CONFERENCES.map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={conference === key}
                onClick={() => setTab(key)}
                className={`border-b-2 px-4 py-3.5 text-sm font-semibold transition-colors ${
                  conference === key
                    ? 'border-white bg-white/[0.05] text-white'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <ConferenceTable rows={byConf(conference)} abbrById={abbrById} highlight={highlight} />
        </div>
      )}
    </Page>
  );
}
