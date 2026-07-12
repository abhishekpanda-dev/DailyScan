'use client'

import { useEffect, useState } from 'react'
import { Topbar } from '@/components/layout/Topbar'
import { AISummary } from '@/components/report/AISummary'
import { AIToolsPanel } from '@/components/report/AIToolsPanel'
import { FocusBreakdown } from '@/components/report/FocusBreakdown'
import { GitHubColumn } from '@/components/report/GitHubColumn'
import { LeetcodeColumn } from '@/components/report/LeetcodeColumn'
import { SearchesPanel } from '@/components/report/SearchesPanel'
import { StatsRow } from '@/components/report/StatsRow'
import { StreakTracker } from '@/components/report/StreakTracker'
import { Timeline } from '@/components/report/Timeline'
import { TopDomainsPanel } from '@/components/report/TopDomainsPanel'
import { YoutubeColumn } from '@/components/report/YoutubeColumn'
import { ShareCard } from '@/components/share/ShareCard'
import { createEmptyReport } from '@/lib/report-utils'
import type { DailyReport } from '@/lib/types'
import { ensureIsoDate } from '@/lib/validators'

const REPORT_EVENT_NAME = 'devlog-report-ready'
const STORAGE_PREFIX = 'devlog-report:'

function resolveDate(input: string | null): string {
  const fallback = new Date().toISOString().slice(0, 10)

  try {
    return ensureIsoDate(input ?? fallback)
  } catch {
    return fallback
  }
}

function parseReport(date: string): DailyReport {
  const stored = window.sessionStorage.getItem(`${STORAGE_PREFIX}${date}`)
  if (!stored) {
    return createEmptyReport(date)
  }

  try {
    return JSON.parse(stored) as DailyReport
  } catch {
    return createEmptyReport(date)
  }
}

export default function DashboardPage() {
  const [date, setDate] = useState(() => resolveDate(null))
  const [report, setReport] = useState<DailyReport>(() => createEmptyReport(resolveDate(null)))

  useEffect(() => {
    const syncFromLocation = () => {
      const params = new URLSearchParams(window.location.search)
      const nextDate = resolveDate(params.get('date'))
      setDate(nextDate)
      setReport(parseReport(nextDate))
    }

    syncFromLocation()
    window.addEventListener(REPORT_EVENT_NAME, syncFromLocation)
    window.addEventListener('popstate', syncFromLocation)

    return () => {
      window.removeEventListener(REPORT_EVENT_NAME, syncFromLocation)
      window.removeEventListener('popstate', syncFromLocation)
    }
  }, [])

  return (
    <main className="min-h-screen bg-page px-6 py-8 text-primary">
      <div className="mx-auto max-w-7xl space-y-6">
        <Topbar date={date} />
        {report.sessions.length === 0 ? (
          <section className="rounded-lg border border-dashed border-border bg-card p-6 text-sm leading-7 text-secondary">
            This page is ready, but no report is loaded for {date} yet. Generate one from the extension popup and DevLog will open this dashboard with the fresh result.
          </section>
        ) : null}
        <StatsRow report={report} />
        <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <Timeline sessions={report.sessions} />
          <div className="space-y-6">
            <YoutubeColumn watches={report.youtubeWatches} />
            <LeetcodeColumn solves={report.leetcodeSolves} />
            <GitHubColumn repos={report.githubRepos} />
          </div>
        </div>
        <div className="grid gap-6 xl:grid-cols-3">
          <SearchesPanel searches={report.searches} />
          <AIToolsPanel usage={report.aiToolUsage} />
          <TopDomainsPanel domains={report.topDomains} />
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <FocusBreakdown breakdown={report.categoryBreakdown} />
          <div className="space-y-6">
            <AISummary summary={report.summary} headline={report.headline} />
            <StreakTracker streakDays={report.streakDays} />
          </div>
        </div>
        <ShareCard report={report} />
      </div>
    </main>
  )
}