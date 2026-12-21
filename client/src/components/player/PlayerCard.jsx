import { Link } from 'react-router-dom';
import TeamLogo from '../team/TeamLogo.jsx';
import PlayerHeadshot from './PlayerHeadshot.jsx';

function Headshot({ id, name, jersey }) {
  return (
    <div className="relative flex h-56 items-end justify-center overflow-hidden bg-gradient-to-b from-brand-600/40 to-slate-800">
      {jersey && (
        <span className="absolute right-4 top-2 text-7xl font-black text-white/10" aria-hidden="true">{jersey}</span>
      )}
      <PlayerHeadshot id={id} name={name} size="large" className="relative h-52 w-auto object-contain object-bottom" />
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-[11px]  text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-semibold text-slate-100">{children ?? '—'}</dd>
    </div>
  );
}

const age = (iso) => {
  if (!iso) return null;
  const b = new Date(iso);
  const now = new Date();
  return now.getFullYear() - b.getFullYear() - (now < new Date(now.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0);
};

const born = (iso) => {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return `${m}/${d}/${y}`;
};

// Highest honours get a gold badge; the rest a neutral one.
const TOP_AWARDS = new Set([
  'Hall of Fame Inductee', 'NBA Champion', 'NBA Most Valuable Player', 'NBA Finals Most Valuable Player',
  'NBA Defensive Player of the Year',
]);

const seasonsText = (a) => a.seasons.map((s) => (s.team ? `${s.season} (${s.team})` : s.season)).join(', ');

export function Accolades({ items }) {
  if (!items?.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5 border-t border-white/[0.08] pt-4" aria-label="Accolades">
      {items.map((a) => (
        <li key={a.award}>
          <Link
            to={`/players?${new URLSearchParams({ award: a.award, min: String(a.count || 1) })}`}
            title={`${a.award}: ${seasonsText(a)}. Find players with ${a.count || 1}+`}
            className={`block rounded-md border px-2 py-0.5 text-xs font-semibold transition-colors hover:brightness-125 ${TOP_AWARDS.has(a.award)
              ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
              : 'border-white/10 bg-slate-800 text-slate-200'}`}
          >
            {a.count > 1 && <span className="tabular-nums">{a.count}× </span>}{a.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function PlayerCard({ player: p, accolades }) {
  const draft = p.draft_year && p.draft_year !== 'Undrafted'
    ? `${p.draft_year}${p.draft_number && p.draft_number !== 'Undrafted' ? ` · Pick ${p.draft_number}` : ''}`
    : 'Undrafted';
  const playerAge = p.is_active ? age(p.birthdate) : null;

  return (
    <aside className="overflow-hidden rounded-xl border border-white/[0.08] bg-slate-900">
      <Headshot id={p.id} name={p.name} jersey={p.jersey} />
      <div className="space-y-5 p-5">
        <div>
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight">{p.name}</h1>
          {p.is_active && p.team_name ? (
            p.team_id
              ? (
                <Link to={`/teams/${p.team_id}`} className="mt-1 flex items-center gap-2 font-semibold  text-brand-400 hover:underline">
                  <TeamLogo abbr={p.team} size="size-7" />{p.team_name}
                </Link>
              ) : (
                <p className="mt-1 flex items-center gap-2 font-semibold  text-brand-400">
                  <TeamLogo abbr={p.team} size="size-7" />{p.team_name}
                </p>
              )
          ) : (
            <p className="mt-1 text-sm  text-slate-500">{p.is_active ? 'Free agent' : 'No team'}</p>
          )}
        </div>

        <Accolades items={accolades} />

        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-white/[0.08] pt-4 text-sm">
          <Field label="Born">
            {born(p.birthdate)}
            {playerAge != null && <span className="font-normal text-slate-400"> ({playerAge})</span>}
          </Field>
          <Field label="Position">{p.position}</Field>
          <Field label="Height">{p.height}</Field>
          <Field label="Weight">{p.weight ? `${p.weight} lb` : null}</Field>
          <Field label="Jersey">{p.jersey ? `#${p.jersey}` : null}</Field>
          <Field label="Experience">{p.from_year ? `${p.from_year}–${p.is_active ? 'now' : p.to_year}` : null}</Field>
        </dl>

        <dl className="grid grid-cols-1 gap-y-4 border-t border-white/[0.08] pt-4 text-sm">
          <Field label="Draft">{draft}</Field>
          <Field label="School">{p.school}</Field>
          <Field label="Country">{p.country}</Field>
        </dl>
      </div>
    </aside>
  );
}
