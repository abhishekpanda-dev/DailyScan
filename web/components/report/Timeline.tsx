import { CATEGORY_BADGE_CLASSES, CATEGORY_DOT_CLASSES } from '@/lib/constants'
import { categoryLabel, formatClock, formatDuration } from '@/lib/format'
import type { Session } from '@/lib/types'

export function Timeline({ sessions }: { sessions: Session[] }) {
  const totalTrackedMs = sessions.reduce((total, session) => total + session.duration_ms, 0)

  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-secondary">Timeline</p>
          <h2 className="mt-2 text-2xl font-semibold text-primary">What the day turned into</h2>
          <p className="mt-2 text-sm text-secondary">{sessions.length} sessions · {formatDuration(totalTrackedMs)} tracked</p>
        </div>
      </div>
      <div className="mt-6 space-y-4">
        {sessions.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-page p-4 text-sm text-secondary">
            No sessions yet. Generate a report from the extension popup to load grouped activity for this date.
          </p>
        ) : null}
        {sessions.map((session) => (
          <article key={session.id} className="rounded-lg border border-border bg-page p-4">
            <div className="flex items-start gap-4">
              <div className={`mt-1 h-3 w-3 rounded-full ${CATEGORY_DOT_CLASSES[session.category]}`} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-mono text-sm text-secondary">
                      {formatClock(session.startedAt)} - {formatClock(session.endedAt)}
                    </p>
                    <h3 className="mt-1 text-lg font-medium text-primary">{session.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-secondary">{session.detail ?? 'No extra detail recorded.'}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_BADGE_CLASSES[session.category]}`}>
                      {categoryLabel(session.category)}
                    </span>
                    <span className="font-mono text-sm text-primary">{formatDuration(session.duration_ms)}</span>
                  </div>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}