import { CATEGORY_COLORS, CATEGORY_ORDER } from '@/lib/constants'
import { categoryLabel, formatDuration } from '@/lib/format'
import type { DailyReport } from '@/lib/types'

export function FocusBreakdown({ breakdown }: { breakdown: DailyReport['categoryBreakdown'] }) {
  const total = Object.values(breakdown).reduce((sum, value) => sum + value, 0)

  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <p className="text-xs uppercase tracking-[0.2em] text-secondary">Breakdown</p>
      <h2 className="mt-2 text-xl font-semibold text-primary">Where active time landed</h2>
      <div className="mt-6 space-y-4">
        {CATEGORY_ORDER.map((category) => {
          const value = breakdown[category]
          const width = total === 0 ? 0 : (value / total) * 100

          return (
            <div key={category} className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-secondary">{categoryLabel(category)}</span>
                <span className="font-mono text-primary">{formatDuration(value)}</span>
              </div>
              <div className="h-2 rounded-full bg-page">
                <div className="h-2 rounded-full" style={{ width: `${width}%`, backgroundColor: CATEGORY_COLORS[category] }} />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}