import { formatClock, formatDuration } from '@/lib/format'
import type { YouTubeWatch } from '@/lib/types'

export function YoutubeColumn({ watches }: { watches: YouTubeWatch[] }) {
  const totalMs = watches.reduce((total, watch) => total + watch.watchedSeconds * 1000, 0)

  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-secondary">YouTube</p>
          <h2 className="mt-2 text-xl font-semibold text-primary">Videos tracked today</h2>
        </div>
        <p className="font-mono text-sm text-primary">{formatDuration(totalMs)}</p>
      </div>
      <div className="report-scroll-area mt-5 space-y-3">
        {watches.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-page p-4 text-sm text-secondary">
            No YouTube videos tracked today
          </p>
        ) : null}
        {watches.map((watch) => (
          <article key={watch.id} className="rounded-lg border border-border bg-page p-4">
            <div className="flex gap-3">
              <div className="mt-1 h-8 w-8 rounded-md bg-[#DC2626]/12 text-center text-sm font-semibold leading-8 text-[#DC2626]">
                YT
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-medium text-primary">{watch.videoTitle}</h3>
                <p className="mt-1 text-xs text-secondary">{watch.channelName ?? 'Unknown channel'}</p>
                <p className="mt-2 font-mono text-xs text-secondary">
                  {formatClock(watch.watchedAt)} - {formatDuration(watch.watchedSeconds * 1000)} watched
                  {watch.percentWatched !== null ? ` - ${watch.percentWatched}%` : ''}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
