import { fmt } from '../../utils/format.js';

// columns: [{ key, label, format? }]
export default function StatsTable({ rows, columns, firstColumn }) {
  if (!rows?.length) return <p className="text-sm text-slate-400">No data.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wide text-slate-400">
            {firstColumn && <th className="py-2 pr-4">{firstColumn.label}</th>}
            {columns.map((c) => (
              <th key={c.key} className="px-2 py-2 text-right">{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-slate-800/60 hover:bg-slate-800/40">
              {firstColumn && (
                <td className="py-2 pr-4 font-medium">
                  {firstColumn.render ? firstColumn.render(r) : r[firstColumn.key]}
                </td>
              )}
              {columns.map((c) => (
                <td key={c.key} className="px-2 py-2 text-right tabular-nums">
                  {(c.format || fmt)(r[c.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
