import { formatClock, formatDuration } from '@/lib/format'
import type { GitHubRepoVisit } from '@/lib/types'

export function GitHubColumn({ repos }: { repos: GitHubRepoVisit[] }) {
  const totalActiveMs = repos.reduce((total, repo) => total + repo.activeMs, 0)

  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-secondary">GitHub</p>
          <h2 className="mt-2 text-xl font-semibold text-primary">Repos tracked today</h2>
        </div>
        <p className="font-mono text-sm text-primary">{formatDuration(totalActiveMs)}</p>
      </div>
      <div className="report-scroll-area mt-5 space-y-3">
        {repos.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-page p-4 text-sm text-secondary">
            No GitHub repos tracked today
          </p>
        ) : null}
        {repos.map((repo) => (
          <article key={repo.id} className="rounded-lg border border-border bg-page p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium text-primary">{repo.owner}/{repo.repo}</h3>
                <p className="mt-2 font-mono text-xs text-secondary">
                  {formatDuration(repo.openMs)} open - {formatDuration(repo.activeMs)} active
                </p>
                <p className="mt-1 text-xs text-secondary">
                  {repo.surfaces.join(', ') || 'other'} - last {formatClock(repo.lastVisitedAt)}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
