import { EMPTY_CATEGORY_BREAKDOWN, LEETCODE_HOSTS, YOUTUBE_HOSTS } from '@/lib/constants'
import { toIsoFromDateAndTime } from '@/lib/format'
import { inferDaySummary } from '@/lib/claude'
import { createEmptyReport } from '@/lib/report-utils'
import type {
  AiToolUsage,
  Category,
  DailyReport,
  DomainVisit,
  GitHubRepoVisit,
  InferRequestBody,
  InferenceResult,
  LeetCodeSolve,
  RawEvent,
  SearchQuery,
  Session,
  YouTubeWatch
} from '@/lib/types'

const DEEP_FOCUS_MIN_MS = 30 * 60 * 1000
const LEETCODE_MIN_MS = 90 * 1000

interface DerivedYouTubeWatch {
  watch: YouTubeWatch
  watchedAtMs: number
}

function safeUrl(url: string): URL | null {
  try {
    return new URL(url)
  } catch {
    return null
  }
}

function getDomain(url: string): string {
  return safeUrl(url)?.hostname ?? 'unknown'
}

function getPathname(url: string): string {
  return safeUrl(url)?.pathname ?? ''
}

function getYouTubeVideoKey(url: string): string | null {
  const parsed = safeUrl(url)
  if (!parsed || !YOUTUBE_HOSTS.has(parsed.hostname) || parsed.pathname !== '/watch') {
    return null
  }

  const videoId = parsed.searchParams.get('v')?.trim() ?? ''
  return videoId.length > 0 ? videoId : null
}

function isProductiveCategory(category: Category): boolean {
  return category === 'building' || category === 'learning' || category === 'solving'
}

function mapInferenceSessions(date: string, inference: InferenceResult, totalActiveMs: number): Session[] {
  if (inference.sessions.length === 0) {
    return []
  }

  const inferredDurations = inference.sessions.map((session) => Math.max(1, Math.round(session.duration_minutes)) * 60000)
  const totalInferredMs = inferredDurations.reduce((total, duration) => total + duration, 0)
  const activeRatio = totalInferredMs > 0 ? Math.min(1, totalActiveMs / totalInferredMs) : 1
  let allocatedActiveMs = 0

  return inference.sessions.map((session, index) => {
    const durationMs = inferredDurations[index]
    const startedAt = toIsoFromDateAndTime(date, session.startedAt)
    const endedAt = new Date(new Date(startedAt).getTime() + durationMs).toISOString()
    const projectedActiveMs = Math.min(durationMs, Math.max(0, Math.round(durationMs * activeRatio)))
    const activeMs = index === inference.sessions.length - 1
      ? Math.min(durationMs, Math.max(0, totalActiveMs - allocatedActiveMs))
      : projectedActiveMs

    allocatedActiveMs += activeMs

    return {
      id: crypto.randomUUID(),
      date,
      title: session.title,
      category: session.category,
      startedAt,
      endedAt,
      duration_ms: durationMs,
      active_ms: activeMs,
      passive_ms: Math.max(0, durationMs - activeMs),
      domain: '',
      isDeepFocus: isProductiveCategory(session.category) && durationMs >= DEEP_FOCUS_MIN_MS,
      detail: session.detail
    }
  })
}

function deriveBreakdown(sessions: Session[]): DailyReport['categoryBreakdown'] {
  const breakdown = { ...EMPTY_CATEGORY_BREAKDOWN }

  for (const session of sessions) {
    breakdown[session.category] += session.active_ms
  }

  return breakdown
}

function deriveYouTubeWatches(date: string, events: RawEvent[]): YouTubeWatch[] {
  const watches = new Map<string, DerivedYouTubeWatch>()

  for (const event of events) {
    if (event.metadata?.type !== 'youtube') {
      continue
    }

    if (!YOUTUBE_HOSTS.has(getDomain(event.url)) || getPathname(event.url) !== '/watch') {
      continue
    }

    if (event.metadata.watchedSeconds < 60) {
      continue
    }

    const videoKey = getYouTubeVideoKey(event.url) ?? event.url
    const durationSeconds = event.metadata.durationSeconds
    const watchedSeconds = Math.round(event.metadata.watchedSeconds)
    const percentWatched = durationSeconds && durationSeconds > 0
      ? Math.min(100, Math.round((watchedSeconds / durationSeconds) * 100))
      : null

    const existing = watches.get(videoKey)
    if (!existing) {
      watches.set(videoKey, {
        watch: {
          id: crypto.randomUUID(),
          date,
          videoTitle: event.metadata.videoTitle,
          channelName: event.metadata.channelName,
          durationSeconds,
          watchedSeconds,
          percentWatched,
          watchedAt: new Date(event.endedAt).toISOString()
        },
        watchedAtMs: event.endedAt
      })
      continue
    }

    existing.watch.videoTitle = event.endedAt >= existing.watchedAtMs
      ? event.metadata.videoTitle
      : existing.watch.videoTitle
    existing.watch.channelName = existing.watch.channelName ?? event.metadata.channelName
    existing.watch.durationSeconds = Math.max(existing.watch.durationSeconds ?? 0, durationSeconds ?? 0) || null
    existing.watch.watchedSeconds = Math.max(existing.watch.watchedSeconds, watchedSeconds)
    existing.watch.percentWatched = Math.max(existing.watch.percentWatched ?? 0, percentWatched ?? 0) || null
    existing.watchedAtMs = Math.max(existing.watchedAtMs, event.endedAt)
    existing.watch.watchedAt = new Date(existing.watchedAtMs).toISOString()
  }

  return Array.from(watches.values())
    .sort((left, right) => right.watchedAtMs - left.watchedAtMs)
    .map((entry) => entry.watch)
}

function deriveLeetCodeSolves(date: string, events: RawEvent[]): LeetCodeSolve[] {
  const grouped = new Map<string, LeetCodeSolve>()

  for (const event of events) {
    if (event.metadata?.type !== 'leetcode') {
      continue
    }

    if (!LEETCODE_HOSTS.has(getDomain(event.url)) || !getPathname(event.url).startsWith('/problems/')) {
      continue
    }

    const existing = grouped.get(event.metadata.problemSlug)
    const next: LeetCodeSolve = existing ?? {
      id: crypto.randomUUID(),
      date,
      problemSlug: event.metadata.problemSlug,
      problemNumber: event.metadata.problemNumber,
      problemTitle: event.metadata.problemTitle,
      difficulty: event.metadata.difficulty,
      timeSpentMs: 0,
      attempts: 0,
      passed: false,
      solvedAt: new Date(event.endedAt).toISOString()
    }

    next.problemNumber = next.problemNumber ?? event.metadata.problemNumber
    next.problemTitle = next.problemTitle || event.metadata.problemTitle
    next.difficulty = next.difficulty ?? event.metadata.difficulty
    const wasPassed = next.passed
    next.timeSpentMs += event.duration_ms
    next.attempts = Math.max(next.attempts, event.metadata.attempts)
    next.passed = next.passed || event.metadata.passed
    if (!wasPassed && event.metadata.passed) {
      next.solvedAt = new Date(event.endedAt).toISOString()
    }

    grouped.set(event.metadata.problemSlug, next)
  }

  return Array.from(grouped.values())
    .filter((solve) => solve.timeSpentMs >= LEETCODE_MIN_MS)
    .sort((left, right) => new Date(left.solvedAt).getTime() - new Date(right.solvedAt).getTime())
}

function deriveSearches(date: string, events: RawEvent[]): SearchQuery[] {
  const searches: SearchQuery[] = []

  for (const event of events) {
    if (event.metadata?.type !== 'google_search') {
      continue
    }

    searches.push({
      id: event.id,
      date,
      query: event.metadata.query,
      searchedAt: new Date(event.startedAt).toISOString()
    })
  }

  return searches
}

function deriveAiToolUsage(events: RawEvent[]): AiToolUsage[] {
  const usage = new Map<string, AiToolUsage>()

  for (const event of events) {
    if (event.metadata?.type !== 'ai_tool') {
      continue
    }

    const existing = usage.get(event.metadata.provider) ?? {
      provider: event.metadata.provider,
      openMs: 0,
      activeMs: 0,
      visits: 0
    }

    existing.openMs += event.duration_ms
    existing.activeMs += event.active_ms
    existing.visits += 1
    usage.set(event.metadata.provider, existing)
  }

  return Array.from(usage.values()).sort((left, right) => right.openMs - left.openMs)
}

function deriveTopDomains(events: RawEvent[]): DomainVisit[] {
  const visits = new Map<string, DomainVisit>()

  for (const event of events) {
    const domain = getDomain(event.url)
    if (!domain) {
      continue
    }

    const existing = visits.get(domain) ?? {
      domain,
      openMs: 0,
      activeMs: 0
    }

    existing.openMs += event.duration_ms
    existing.activeMs += event.active_ms
    visits.set(domain, existing)
  }

  return Array.from(visits.values())
    .sort((left, right) => right.openMs - left.openMs)
    .slice(0, 5)
}

function deriveGitHubRepos(date: string, events: RawEvent[]): GitHubRepoVisit[] {
  const repos = new Map<string, GitHubRepoVisit>()

  for (const event of events) {
    if (event.metadata?.type !== 'github') {
      continue
    }

    const key = `${event.metadata.owner}/${event.metadata.repo}`
    const existing = repos.get(key) ?? {
      id: crypto.randomUUID(),
      date,
      owner: event.metadata.owner,
      repo: event.metadata.repo,
      openMs: 0,
      activeMs: 0,
      visits: 0,
      surfaces: [],
      lastVisitedAt: new Date(event.endedAt).toISOString()
    }

    existing.openMs += event.duration_ms
    existing.activeMs += event.active_ms
    existing.visits += 1
    existing.lastVisitedAt = new Date(event.endedAt).toISOString()
    if (!existing.surfaces.includes(event.metadata.surface)) {
      existing.surfaces.push(event.metadata.surface)
    }

    repos.set(key, existing)
  }

  return Array.from(repos.values()).sort((left, right) => right.openMs - left.openMs)
}

export async function buildDailyReport(payload: InferRequestBody): Promise<DailyReport> {
  if (payload.events.length === 0) {
    return createEmptyReport(payload.date)
  }

  const events = [...payload.events].sort((left, right) => left.startedAt - right.startedAt)
  const totalActiveMs = events.reduce((total, event) => total + event.active_ms, 0)
  const totalOpenMs = events.reduce((total, event) => total + event.duration_ms, 0)
  const inference = await inferDaySummary({
    date: payload.date,
    events
  })
  const sessions = mapInferenceSessions(payload.date, inference, totalActiveMs)
  const categoryBreakdown = deriveBreakdown(sessions)
  const deepFocusMs = sessions
    .filter((session) => session.isDeepFocus)
    .reduce((total, session) => total + session.active_ms, 0)
  const distractionMs = sessions
    .filter((session) => session.category === 'distraction')
    .reduce((total, session) => total + session.active_ms, 0)

  return {
    id: crypto.randomUUID(),
    date: payload.date,
    summary: inference.summary,
    headline: inference.headline,
    focusScore: inference.focus_score,
    totalActiveMs,
    totalOpenMs,
    deepFocusMs,
    distractionMs,
    categoryBreakdown,
    streakDays: 1,
    sessions,
    youtubeWatches: deriveYouTubeWatches(payload.date, events),
    leetcodeSolves: deriveLeetCodeSolves(payload.date, events),
    searches: deriveSearches(payload.date, events),
    aiToolUsage: deriveAiToolUsage(events),
    topDomains: deriveTopDomains(events),
    githubRepos: deriveGitHubRepos(payload.date, events)
  }
}



