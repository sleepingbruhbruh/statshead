import TeamLogo from './TeamLogo.jsx';

// 'LAL vs. BOS' / 'LAL @ BOS': the opponent is the last word; only it gets a logo.
export default function Matchup({ text }) {
  if (!text) return '—';
  const cut = text.lastIndexOf(' ');
  const opp = text.slice(cut + 1);
  return (
    <span className="inline-flex items-center gap-1.5">
      {text.slice(0, cut + 1)}
      {opp}
      <TeamLogo abbr={opp} size="size-4" />
    </span>
  );
}
