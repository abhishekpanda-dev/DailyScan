import { formatDuration } from '@/lib/format'
import type { DomainVisit } from '@/lib/types'

export function TopDomainsPanel({ domains }: { domains: DomainVisit[] }) {
  const maxOpenMs = domains[0]?.openMs ?? 0

  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-secondary">Top domains</p>
        <h2 className="mt-2 text-xl font-semibold text-primary">Where tabs stayed open</h2>
      </div>
      <div className="report-scroll-area mt-5 space-y-4">
        {domains.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-page p-4 text-sm text-secondary">
            No domains tracked today
          </p>
        ) : null}
        {domains.map((domain) => {
          const width = maxOpenMs === 0 ? 0 : (domain.openMs / maxOpenMs) * 100

          return (
            <article key={domain.domain} className="space-y-2">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate text-primary">{domain.domain}</span>
                <span className="font-mono text-secondary">{formatDuration(domain.openMs)}</span>
              </div>
              <div className="h-2 rounded-full bg-page">
                <div className="h-2 rounded-full bg-accent" style={{ width: `${width}%` }} />
              </div>
              <p className="font-mono text-xs text-secondary">{formatDuration(domain.activeMs)} active</p>
            </article>
          )
        })}
      </div>
    </section>
  )
}
