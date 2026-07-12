import { DIFFICULTY_BADGE_CLASSES } from '@/lib/constants'
import { formatClock, formatDuration } from '@/lib/format'
import type { LeetCodeSolve } from '@/lib/types'

function difficultyLabel(value: LeetCodeSolve['difficulty']): string {
  return value ?? 'unknown'
}

export function LeetcodeColumn({ solves }: { solves: LeetCodeSolve[] }) {
  const totalMs = solves.reduce((total, solve) => total + solve.timeSpentMs, 0)

  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-secondary">LeetCode</p>
          <h2 className="mt-2 text-xl font-semibold text-primary">Problems tracked today</h2>
        </div>
        <p className="font-mono text-sm text-primary">{formatDuration(totalMs)}</p>
      </div>
      <div className="report-scroll-area mt-5 space-y-3">
        {solves.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-page p-4 text-sm text-secondary">
            No LeetCode problems tracked today
          </p>
        ) : null}
        {solves.map((solve) => (
          <article key={solve.id} className="rounded-lg border border-border bg-page p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs text-secondary">
                  {solve.problemNumber !== null ? `#${solve.problemNumber}` : solve.problemSlug}
                </p>
                <h3 className="mt-1 text-sm font-medium text-primary">{solve.problemTitle}</h3>
                <p className="mt-2 font-mono text-xs text-secondary">
                  {formatClock(solve.solvedAt)} - {solve.attempts} submits - {formatDuration(solve.timeSpentMs)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${solve.difficulty ? DIFFICULTY_BADGE_CLASSES[solve.difficulty] : 'bg-[#6B7280]/15 text-[#6B7280]'}`}
                >
                  {difficultyLabel(solve.difficulty)}
                </span>
                <span className={solve.passed ? 'text-[#059669]' : 'text-[#D97706]'}>{solve.passed ? 'Solved' : 'Attempted'}</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
