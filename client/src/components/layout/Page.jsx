export default function Page({ title, subtitle, children }) {
  return (
    <div className="rise-in mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-400">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, children, right }) {
  return (
    <section className="rounded-2xl border border-white/[0.08] bg-slate-900/70 p-5 shadow-card">
      {(title || right) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-100">{title}</h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Status({ loading, error }) {
  if (loading) return <p role="status" aria-live="polite" className="text-sm text-slate-400">Loading…</p>;
  if (error) return <p role="alert" className="text-sm text-red-400"><span aria-hidden="true">⚠ </span>{error.message}</p>;
  return null;
}
