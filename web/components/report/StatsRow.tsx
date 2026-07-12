import { formatDuration, formatPercent } from '@/lib/format'
import type { DailyReport } from '@/lib/types'

export function StatsRow({ report }: { report: DailyReport }) {
  const solvedCount = report.leetcodeSolves.filter((solve) => solve.passed).length
  const distractionPercent = report.totalActiveMs > 0 ? (report.distractionMs / report.totalActiveMs) * 100 : 0
  const deepFocusSessions = report.sessions.filter((session) => session.isDeepFocus).length

  const items = [
    {
      label: 'Active time',
      value: formatDuration(report.totalActiveMs),
      sub: `Open ${formatDuration(report.totalOpenMs)}`
    },
    {
      label: 'Open time',
      value: formatDuration(report.totalOpenMs),
      sub: `${report.sessions.length} grouped sessions`
    },
    {
      label: 'Deep focus',
      value: formatDuration(report.deepFocusMs),
      sub: `${deepFocusSessions} focus sessions`
    },
    {
      label: 'Problems solved',
      value: solvedCount.toString(),
      sub: `${report.leetcodeSolves.length} real problems tracked`
    },
    {
      label: 'Distraction %',
      value: formatPercent(distractionPercent),
      sub: `${formatDuration(report.distractionMs)} active time`
    }
  ]

  return (
    <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
      {items.map((item) => (
        <article key={item.label} className="rounded-lg border border-border bg-card p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-secondary">{item.label}</p>
          <p className="mt-3 font-mono text-3xl text-primary">{item.value}</p>
          <p className="mt-2 text-sm text-secondary">{item.sub}</p>
        </article>
      ))}
    </section>
  )
}