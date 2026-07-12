import { EMPTY_CATEGORY_BREAKDOWN } from '@/lib/constants'
import type { DailyReport } from '@/lib/types'

export function createEmptyReport(date: string): DailyReport {
  return {
    id: crypto.randomUUID(),
    date,
    summary: 'No activity recorded yet',
    headline: 'No activity recorded yet',
    focusScore: 0,
    totalActiveMs: 0,
    totalOpenMs: 0,
    deepFocusMs: 0,
    distractionMs: 0,
    categoryBreakdown: { ...EMPTY_CATEGORY_BREAKDOWN },
    streakDays: 1,
    sessions: [],
    youtubeWatches: [],
    leetcodeSolves: [],
    searches: [],
    aiToolUsage: [],
    topDomains: [],
    githubRepos: []
  }
}
