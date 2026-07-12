export function StreakTracker({ streakDays }: { streakDays: number }) {
  const dots = Array.from({ length: 7 }, (_, index) => index < Math.min(streakDays, 7))

  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <p className="text-xs uppercase tracking-[0.2em] text-secondary">Streak</p>
      <div className="mt-2 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-mono text-3xl text-primary">{streakDays}</h2>
          <p className="mt-1 text-sm text-secondary">consecutive report day{streakDays === 1 ? '' : 's'}</p>
        </div>
        <div className="flex gap-2">
          {dots.map((active, index) => (
            <span
              key={index}
              className={`h-3 w-3 rounded-full ${active ? 'bg-accent' : 'bg-page'}`}
            />
          ))}
        </div>
      </div>
    </section>
  )
}