export default function Page({ title, subtitle, children }) {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, children, right }) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      {(title || right) && (
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Status({ loading, error }) {
  if (loading) return <p className="text-sm text-slate-400">Loading…</p>;
  if (error) return <p className="text-sm text-red-400">⚠ {error.message}</p>;
  return null;
}
