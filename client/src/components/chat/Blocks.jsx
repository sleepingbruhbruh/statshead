import PlayerBlock from './PlayerBlock.jsx';
import TeamBlock from './TeamBlock.jsx';
import Comparison from '../compare/Comparison.jsx';
import useAsync from '../../hooks/useAsync.js';
import { api } from '../../services/api.js';
import { Status } from '../layout/Page.jsx';
import { SERIES_COLORS } from '../../utils/format.js';
import { LeadersBlock, PlayersBlock, QueryBlock } from './ListBlocks.jsx';

function CompareBlock({ block: b }) {
  const players = useAsync(() => Promise.all(b.ids.map((id) => api.getPlayer(id))), [b.ids.join(',')]);
  if (!players.data) return <div className="rounded-xl border border-white/[0.08] bg-slate-900 p-5"><Status {...players} /></div>;
  return (
    <div className="rounded-xl border border-white/[0.08] bg-slate-900 p-5">
      <Comparison players={players.data.map((p, i) => ({ ...p, color: SERIES_COLORS[i] }))} stats={b.stats} height={260} />
    </div>
  );
}

const VIEWS = {
  player: PlayerBlock, team: TeamBlock, compare: CompareBlock, leaders: LeadersBlock, query: QueryBlock, players: PlayersBlock,
};

export default function Blocks({ blocks }) {
  return (
    <div className="space-y-4">
      {blocks.map((b, i) => {
        const View = VIEWS[b.type];
        return View ? <View key={`${b.type}-${b.id ?? i}`} block={b} /> : null;
      })}
    </div>
  );
}
