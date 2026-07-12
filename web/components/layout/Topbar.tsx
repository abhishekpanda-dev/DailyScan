import Link from 'next/link'
import { formatDateLabel } from '@/lib/format'

export function Topbar({ date }: { date: string }) {
  return (
    <header className="flex flex-col gap-4 rounded-lg border border-border bg-card px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <Link className="text-xs uppercase tracking-[0.3em] text-secondary" href="/">
          DevLog
        </Link>
        <p className="mt-1 text-lg font-semibold text-primary">{formatDateLabel(date)}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <form action="/dashboard" className="flex items-center gap-2">
          <input
            className="rounded-md border border-border bg-page px-3 py-2 text-sm text-primary"
            type="date"
            name="date"
            defaultValue={date}
          />
          <button className="rounded-md border border-border bg-card px-3 py-2 text-sm text-secondary" type="submit">
            Jump
          </button>
        </form>
        <a className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white" href="#share-card">
          Share day
        </a>
      </div>
    </header>
  )
}