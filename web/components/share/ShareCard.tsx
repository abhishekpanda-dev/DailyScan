'use client'

import html2canvas from 'html2canvas'
import { startTransition, useRef, useState } from 'react'
import { AI_PROVIDER_LABELS, CATEGORY_BADGE_CLASSES, CATEGORY_ORDER } from '@/lib/constants'
import { categoryLabel, formatDateLabel, formatDuration } from '@/lib/format'
import type { DailyReport, LeetCodeSolve } from '@/lib/types'

const GENERIC_HEADLINE_PATTERNS = [
  /^no activity recorded yet$/i,
  /focused work/i,
  /grouped .* sessions/i,
  /meaningful sessions/i,
  /productive work/i
]

interface FocusTone {
  label: string
  badgeClass: string
  barClass: string
}

function trimText(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value
  }

  return `${value.slice(0, Math.max(0, maxLength - 3)).trimEnd()}...`
}

function isGenericHeadline(value: string): boolean {
  return GENERIC_HEADLINE_PATTERNS.some((pattern) => pattern.test(value.trim()))
}

function extractSummarySentence(summary: string): string | null {
  const sentence = summary
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .find((part) => part.length > 0)

  return sentence ?? null
}

function pushUnique(values: string[], next: string | null): void {
  if (!next || values.includes(next)) {
    return
  }

  values.push(next)
}

function problemLabel(solve: LeetCodeSolve): string {
  if (solve.problemNumber !== null) {
    return `#${solve.problemNumber}`
  }

  return trimText(solve.problemTitle, 28)
}

function buildLeetCodeHighlight(report: DailyReport): string | null {
  const solved = report.leetcodeSolves.filter((solve) => solve.passed)
  if (solved.length === 0) {
    return null
  }

  if (solved.length === 1) {
    return `Solved LeetCode ${problemLabel(solved[0])}`
  }

  if (solved.length === 2) {
    return `Solved LeetCode ${problemLabel(solved[0])} and ${problemLabel(solved[1])}`
  }

  return `Solved ${solved.length} LeetCode problems`
}

function buildGitHubHighlight(report: DailyReport): string | null {
  const topRepo = report.githubRepos[0]
  if (!topRepo) {
    return null
  }

  const timeSpentMs = topRepo.activeMs > 0 ? topRepo.activeMs : topRepo.openMs
  return timeSpentMs > 0 ? `${formatDuration(timeSpentMs)} on ${topRepo.owner}/${topRepo.repo}` : null
}

function buildYouTubeHighlight(report: DailyReport): string | null {
  const { youtubeWatches } = report
  if (youtubeWatches.length === 0) {
    return null
  }

  if (youtubeWatches.length === 1) {
    return `Watched ${trimText(youtubeWatches[0].videoTitle, 34)}`
  }

  const totalWatchMs = youtubeWatches.reduce((total, watch) => total + watch.watchedSeconds * 1000, 0)
  return `Watched ${youtubeWatches.length} videos (${formatDuration(totalWatchMs)})`
}

function buildAiToolHighlight(report: DailyReport): string | null {
  const topTool = report.aiToolUsage[0]
  if (!topTool) {
    return null
  }

  const activeMs = topTool.activeMs > 0 ? topTool.activeMs : topTool.openMs
  return activeMs > 0 ? `${formatDuration(activeMs)} in ${AI_PROVIDER_LABELS[topTool.provider]}` : null
}

function buildSessionHighlight(report: DailyReport): string | null {
  const primarySession = [...report.sessions]
    .filter((session) => session.category !== 'distraction' && session.category !== 'break')
    .sort((left, right) => right.active_ms - left.active_ms)[0]

  if (!primarySession) {
    return null
  }

  return trimText(primarySession.detail ?? primarySession.title, 42)
}

function buildHighlights(report: DailyReport): string[] {
  const highlights: string[] = []

  pushUnique(highlights, buildLeetCodeHighlight(report))
  pushUnique(highlights, buildGitHubHighlight(report))
  pushUnique(highlights, buildYouTubeHighlight(report))
  pushUnique(highlights, buildAiToolHighlight(report))

  if (highlights.length < 3 && report.searches.length > 0) {
    pushUnique(highlights, `${report.searches.length} search${report.searches.length === 1 ? '' : 'es'} captured`)
  }

  if (highlights.length < 3) {
    pushUnique(highlights, buildSessionHighlight(report))
  }

  return highlights.slice(0, 3)
}

function resolveFocusScore(report: DailyReport): number {
  if (Number.isFinite(report.focusScore)) {
    return Math.max(0, Math.min(100, Math.round(report.focusScore)))
  }

  if (report.totalActiveMs <= 0) {
    return 0
  }

  return Math.max(0, Math.min(100, Math.round((report.deepFocusMs / report.totalActiveMs) * 100)))
}

function getFocusTone(score: number): FocusTone {
  if (score >= 80) {
    return {
      label: 'Locked in',
      badgeClass: 'bg-[#2563EB]/15 text-[#2563EB]',
      barClass: 'bg-[#2563EB]'
    }
  }

  if (score >= 60) {
    return {
      label: 'Steady',
      badgeClass: 'bg-[#059669]/15 text-[#059669]',
      barClass: 'bg-[#059669]'
    }
  }

  if (score >= 40) {
    return {
      label: 'Mixed',
      badgeClass: 'bg-[#D97706]/15 text-[#D97706]',
      barClass: 'bg-[#D97706]'
    }
  }

  return {
    label: 'Scattered',
    badgeClass: 'bg-[#6B7280]/15 text-[#6B7280]',
    barClass: 'bg-[#6B7280]'
  }
}

function resolveShareHeadline(report: DailyReport, highlights: string[]): string {
  const summarySentence = extractSummarySentence(report.summary)
  if (summarySentence && !isGenericHeadline(summarySentence)) {
    return trimText(summarySentence, 118)
  }

  if (!isGenericHeadline(report.headline)) {
    return trimText(report.headline, 118)
  }

  if (highlights.length > 0) {
    return trimText(highlights.join(', '), 118)
  }

  const fallbackSession = buildSessionHighlight(report)
  if (fallbackSession) {
    return fallbackSession
  }

  return trimText(report.headline, 118)
}

export function ShareCard({ report }: { report: DailyReport }) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const solvedCount = report.leetcodeSolves.filter((solve) => solve.passed).length
  const focusScore = resolveFocusScore(report)
  const focusTone = getFocusTone(focusScore)
  const highlights = buildHighlights(report)
  const shareHeadline = resolveShareHeadline(report, highlights)
  const visibleCategories = CATEGORY_ORDER.filter((category) => report.categoryBreakdown[category] > 0)

  function handleCopy() {
    startTransition(() => {
      void (async () => {
        if (!cardRef.current) {
          setStatus('Share card is not ready yet.')
          return
        }

        const canvas = await html2canvas(cardRef.current, {
          backgroundColor: '#111111',
          scale: 3
        })

        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob((value) => resolve(value), 'image/png')
        })

        if (!blob || typeof ClipboardItem === 'undefined') {
          setStatus('Copy image is not available in this browser.')
          return
        }

        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        setStatus('Share card copied to clipboard.')
      })().catch(() => {
        setStatus('Could not copy the share card image.')
      })
    })
  }

  return (
    <section id="share-card" className="rounded-lg border border-border bg-card p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-secondary">Share card</p>
          <h2 className="mt-2 text-xl font-semibold text-primary">Screenshot-ready recap</h2>
        </div>
        <button className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white" onClick={handleCopy} type="button">
          Copy image
        </button>
      </div>
      <div className="mt-5 overflow-x-auto">
        <div ref={cardRef} className="w-[560px] rounded-lg border border-border bg-card p-6">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-secondary">DevLog</p>
              <p className="mt-2 text-sm text-secondary">{formatDateLabel(report.date)}</p>
            </div>
            <div className="text-right">
              <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${focusTone.badgeClass}`}>
                <span>Focus score</span>
                <span className="font-mono text-sm text-primary">{focusScore}</span>
                <span>{focusTone.label}</span>
              </div>
              <p className="mt-4 font-mono text-3xl font-semibold text-primary">{formatDuration(report.totalActiveMs)}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.2em] text-secondary">active today</p>
            </div>
          </div>

          <div className="mt-6 border-t border-border pt-5">
            <h3 className="max-w-[470px] text-[26px] font-semibold leading-tight text-primary">{shareHeadline}</h3>
            {highlights.length > 0 ? (
              <p className="mt-3 max-w-[500px] text-sm leading-6 text-secondary">{highlights.join(', ')}</p>
            ) : null}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {(visibleCategories.length > 0 ? visibleCategories : CATEGORY_ORDER).map((category) => (
              <span
                key={category}
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${CATEGORY_BADGE_CLASSES[category]}`}
              >
                <span>{categoryLabel(category)}</span>
                <span className="font-mono text-sm text-primary">{formatDuration(report.categoryBreakdown[category])}</span>
              </span>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-4 gap-3 border-t border-border pt-5">
            <div className="rounded-lg border border-border bg-page px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.2em] text-secondary">Sessions</p>
              <p className="mt-2 font-mono text-xl text-primary">{report.sessions.length}</p>
            </div>
            <div className="rounded-lg border border-border bg-page px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.2em] text-secondary">Solved</p>
              <p className="mt-2 font-mono text-xl text-primary">{solvedCount}</p>
            </div>
            <div className="rounded-lg border border-border bg-page px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.2em] text-secondary">Videos</p>
              <p className="mt-2 font-mono text-xl text-primary">{report.youtubeWatches.length}</p>
            </div>
            <div className="rounded-lg border border-border bg-page px-3 py-3">
              <p className="text-[11px] uppercase tracking-[0.2em] text-secondary">Deep focus</p>
              <p className="mt-2 font-mono text-xl text-primary">{formatDuration(report.deepFocusMs)}</p>
            </div>
          </div>

          <div className="mt-4">
            <div className="h-1.5 overflow-hidden rounded-full bg-page">
              <div className={`h-full ${focusTone.barClass}`} style={{ width: `${focusScore}%` }} />
            </div>
          </div>
        </div>
      </div>
      {status ? <p className="mt-4 text-sm text-secondary">{status}</p> : null}
    </section>
  )
}
