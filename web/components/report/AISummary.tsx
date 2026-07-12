export function AISummary({ summary, headline }: { summary: string; headline: string }) {
  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <p className="text-xs uppercase tracking-[0.2em] text-secondary">AI summary</p>
      <h2 className="mt-2 text-xl font-semibold text-primary">{headline}</h2>
      <p className="mt-4 text-sm leading-7 text-secondary">{summary}</p>
    </section>
  )
}