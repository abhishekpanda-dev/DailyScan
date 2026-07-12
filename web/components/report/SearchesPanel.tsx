import { formatClock } from '@/lib/format'
import type { SearchQuery } from '@/lib/types'

export function SearchesPanel({ searches }: { searches: SearchQuery[] }) {
  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-secondary">Searches today</p>
          <h2 className="mt-2 text-xl font-semibold text-primary">Google searches</h2>
        </div>
        <p className="font-mono text-sm text-primary">{searches.length}</p>
      </div>
      <div className="report-scroll-area mt-5 space-y-3">
        {searches.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-page p-4 text-sm text-secondary">
            No Google searches tracked today
          </p>
        ) : null}
        {searches.map((search) => (
          <article key={search.id} className="rounded-lg border border-border bg-page p-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-medium text-primary">{search.query}</h3>
              <p className="font-mono text-xs text-secondary">{formatClock(search.searchedAt)}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
