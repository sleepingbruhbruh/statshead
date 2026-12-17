import StatsTable from '../stats/StatsTable.jsx';
import StatChart from '../stats/StatChart.jsx';
import { STAT_COLUMNS, timeAgo } from '../../utils/format.js';

// Assistant messages may carry optional { table: { rows }, chart: { type, xKey, series, data } }.
export default function MessageBubble({ message }) {
  const isUser = message.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] space-y-3 rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser ? 'bg-brand-600 text-white' : 'border border-slate-800 bg-slate-900'
        } ${message.error ? 'border-red-500/50 text-red-300' : ''}`}
      >
        <p className="whitespace-pre-wrap">{message.content}</p>
        {message.table?.rows?.length > 0 && (
          <StatsTable
            rows={message.table.rows}
            columns={STAT_COLUMNS}
            firstColumn={{ key: 'name', label: 'Player' }}
          />
        )}
        {message.chart && <StatChart {...message.chart} height={220} />}
        {message.lastUpdated && (
          <p className="text-xs text-slate-500">Stats retrieved {timeAgo(message.lastUpdated)}</p>
        )}
      </div>
    </div>
  );
}
