import StatsTable from '../stats/StatsTable.jsx';
import StatChart from '../stats/StatChart.jsx';
import Blocks from './Blocks.jsx';
import { STAT_COLUMNS, timeAgo } from '../../utils/format.js';

// Renders **bold** spans in the model's text (everything else stays plain text).
function RichText({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={i} className="font-semibold text-slate-50">{part.slice(2, -2)}</strong>
      : part
  ));
}

// Assistant messages may carry `blocks` (player/team cards, comparisons, lists: see Blocks.jsx).
// Messages saved before blocks existed may have { table: { rows }, chart: { type, xKey, series, data } }.
export default function MessageBubble({ message }) {
  const isUser = message.role === 'user';
  const hasBlocks = message.blocks?.length > 0;
  return (
    <div className={isUser ? 'flex justify-end' : ''}>
      <div
        className={`space-y-3 rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser ? 'max-w-[85%] bg-brand-500 text-slate-950' : `border border-white/[0.08] bg-slate-900 ${hasBlocks ? 'w-full' : 'w-fit max-w-3xl'}`
        } ${message.error ? 'border-red-500/50 text-red-300' : ''}`}
      >
        {message.content && <p className="whitespace-pre-wrap">{isUser ? message.content : <RichText text={message.content} />}</p>}
        {hasBlocks && <Blocks blocks={message.blocks} />}
        {!hasBlocks && message.table?.rows?.length > 0 && (
          <StatsTable rows={message.table.rows} columns={STAT_COLUMNS} firstColumn={{ key: 'name', label: 'Player' }} />
        )}
        {!hasBlocks && message.chart && <StatChart {...message.chart} height={220} />}
        {message.lastUpdated && (
          <p className="text-xs text-slate-500">Stats retrieved {timeAgo(message.lastUpdated)}</p>
        )}
      </div>
    </div>
  );
}
