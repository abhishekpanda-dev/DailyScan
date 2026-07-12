import { AI_PROVIDER_BADGE_CLASSES, AI_PROVIDER_LABELS } from '@/lib/constants'
import { formatDuration } from '@/lib/format'
import type { AiToolUsage } from '@/lib/types'

export function AIToolsPanel({ usage }: { usage: AiToolUsage[] }) {
  const totalActiveMs = usage.reduce((total, tool) => total + tool.activeMs, 0)

  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-secondary">AI tools</p>
          <h2 className="mt-2 text-xl font-semibold text-primary">Time per tool</h2>
        </div>
        <p className="font-mono text-sm text-primary">{formatDuration(totalActiveMs)}</p>
      </div>
      <div className="report-scroll-area mt-5 space-y-3">
        {usage.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-page p-4 text-sm text-secondary">
            No AI tool usage tracked today
          </p>
        ) : null}
        {usage.map((tool) => (
          <article key={tool.provider} className="rounded-lg border border-border bg-page p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${AI_PROVIDER_BADGE_CLASSES[tool.provider]}`}>
                  {AI_PROVIDER_LABELS[tool.provider]}
                </span>
                <p className="mt-3 font-mono text-sm text-primary">{formatDuration(tool.openMs)} open</p>
                <p className="mt-1 font-mono text-xs text-secondary">
                  {formatDuration(tool.activeMs)} active - {tool.visits} visits
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
