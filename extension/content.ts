import {
  getGoogleSearchQuery,
  getProviderFromHostname,
  getYouTubeVideoId,
  isGitHubHost,
  isLeetCodeHost,
  isYouTubeHost,
  isYouTubeWatchUrl,
  parseGitHubRepo,
  parseLeetCodeProblem
} from './utils/sites'
import type { Difficulty, SiteMetadata } from '../web/lib/types'

interface PageContextPayload {
  url: string
  title: string
  metadata: SiteMetadata | null
}

interface UserActivityPayload extends PageContextPayload {
  timestamp: number
}

interface YouTubeTrackerState {
  pageKey: string
  video: HTMLVideoElement | null
  watchedSeconds: number
  lastObservedTime: number | null
  cleanup: (() => void) | null
}

interface LeetCodeTrackerState {
  slug: string | null
  attempts: number
  accepted: boolean
}

const ACTIVITY_THROTTLE_MS = 10000
const ROUTE_POLL_MS = 1000
const CONTEXT_SYNC_MS = 15000

const youTubeState: YouTubeTrackerState = {
  pageKey: '',
  video: null,
  watchedSeconds: 0,
  lastObservedTime: null,
  cleanup: null
}

const leetCodeState: LeetCodeTrackerState = {
  slug: null,
  attempts: 0,
  accepted: false
}

let lastUrl = window.location.href
let lastTitle = document.title

function sendMessage(type: string, payload?: unknown): void {
  void chrome.runtime.sendMessage({ type, payload })
}

function throttle<T extends unknown[]>(fn: (...args: T) => void, delayMs: number) {
  let lastRun = 0
  return (...args: T) => {
    const now = Date.now()
    if (now - lastRun < delayMs) {
      return
    }

    lastRun = now
    fn(...args)
  }
}

function normalizeYouTubeTitle(title: string): string {
  return title.replace(/\s+-\s+YouTube$/i, '').trim()
}

function extractYouTubeChannelName(): string | null {
  const channel = document.querySelector('ytd-channel-name a, #channel-name a, #text-container.ytd-channel-name')
  const text = channel?.textContent?.trim() ?? ''
  return text.length > 0 ? text : null
}

function buildYouTubeMetadata(): SiteMetadata | null {
  if (!isYouTubeWatchUrl(window.location.href)) {
    return null
  }

  const video = document.querySelector('video') as HTMLVideoElement | null
  if (!video) {
    return null
  }

  return {
    type: 'youtube',
    videoTitle: normalizeYouTubeTitle(document.title),
    channelName: extractYouTubeChannelName(),
    durationSeconds: Number.isFinite(video.duration) ? Math.round(video.duration) : null,
    watchedSeconds: Math.round(youTubeState.watchedSeconds)
  }
}

function inferLeetCodeDifficulty(): Difficulty | null {
  const text = document.body.textContent ?? ''
  if (/\bEasy\b/i.test(text)) return 'easy'
  if (/\bMedium\b/i.test(text)) return 'medium'
  if (/\bHard\b/i.test(text)) return 'hard'
  return null
}

function extractLeetCodeMetadata(): SiteMetadata | null {
  const problem = parseLeetCodeProblem(window.location.href)
  if (!problem) {
    return null
  }

  const titleNode = document.querySelector('div.text-title-large a, div.text-title-large, [data-cy="question-title"]')
  const rawTitle = titleNode?.textContent?.trim() ?? document.title.replace(/\s+-\s+LeetCode$/i, '').trim()
  const titleMatch = rawTitle.match(/^(\d+)\.\s*(.+)$/)

  return {
    type: 'leetcode',
    problemSlug: problem.slug,
    problemNumber: titleMatch ? Number(titleMatch[1]) : null,
    problemTitle: titleMatch ? titleMatch[2] : rawTitle,
    difficulty: inferLeetCodeDifficulty(),
    passed: leetCodeState.accepted,
    attempts: leetCodeState.attempts
  }
}

function buildSearchMetadata(): SiteMetadata | null {
  const query = getGoogleSearchQuery(window.location.href)
  if (!query) {
    return null
  }

  return {
    type: 'google_search',
    query
  }
}

function buildGitHubMetadata(): SiteMetadata | null {
  const repo = parseGitHubRepo(window.location.href)
  if (!repo) {
    return null
  }

  return {
    type: 'github',
    owner: repo.owner,
    repo: repo.repo,
    surface: repo.surface
  }
}

function buildAiToolMetadata(): SiteMetadata | null {
  const provider = getProviderFromHostname(window.location.hostname)
  if (!provider) {
    return null
  }

  return {
    type: 'ai_tool',
    provider,
    context: document.title.trim() || null
  }
}

function buildPageMetadata(): SiteMetadata | null {
  return buildYouTubeMetadata()
    ?? extractLeetCodeMetadata()
    ?? buildSearchMetadata()
    ?? buildGitHubMetadata()
    ?? buildAiToolMetadata()
}

function buildPageContextPayload(): PageContextPayload {
  return {
    url: window.location.href,
    title: document.title,
    metadata: buildPageMetadata()
  }
}

function syncPageContext(): void {
  sendMessage('SYNC_PAGE_CONTEXT', buildPageContextPayload())
}

const syncPageContextThrottled = throttle(syncPageContext, CONTEXT_SYNC_MS)

function registerUserActivityListeners(): void {
  const notify = throttle(() => {
    const payload: UserActivityPayload = {
      ...buildPageContextPayload(),
      timestamp: Date.now()
    }
    sendMessage('USER_ACTIVITY', payload)
  }, ACTIVITY_THROTTLE_MS)

  window.addEventListener('mousemove', notify, { passive: true })
  window.addEventListener('keydown', notify)
  window.addEventListener('scroll', notify, { passive: true })
  window.addEventListener('pointerdown', notify, { passive: true })
}

function teardownYouTubeVideo(): void {
  if (youTubeState.cleanup) {
    youTubeState.cleanup()
  }

  youTubeState.cleanup = null
  youTubeState.video = null
  youTubeState.lastObservedTime = null
}

function resetYouTubeState(pageKey: string): void {
  teardownYouTubeVideo()
  youTubeState.pageKey = pageKey
  youTubeState.watchedSeconds = 0
}

function attachYouTubeTrackingIfNeeded(): void {
  if (!isYouTubeHost(window.location.hostname)) {
    resetYouTubeState('')
    return
  }

  const pageKey = getYouTubeVideoId(window.location.href) ?? window.location.href
  if (youTubeState.pageKey !== pageKey) {
    resetYouTubeState(pageKey)
  }

  if (!isYouTubeWatchUrl(window.location.href)) {
    teardownYouTubeVideo()
    return
  }

  const video = document.querySelector('video') as HTMLVideoElement | null
  if (!video || video === youTubeState.video) {
    return
  }

  teardownYouTubeVideo()
  youTubeState.video = video
  youTubeState.lastObservedTime = video.currentTime

  const handleTimeUpdate = () => {
    const currentTime = video.currentTime
    if (youTubeState.lastObservedTime !== null) {
      const delta = currentTime - youTubeState.lastObservedTime
      if (delta > 0 && delta <= 5) {
        youTubeState.watchedSeconds += delta
      }
    }

    youTubeState.lastObservedTime = currentTime
    syncPageContextThrottled()
  }

  const handleReset = () => {
    youTubeState.lastObservedTime = video.currentTime
    syncPageContext()
  }

  const events: Array<[keyof HTMLMediaElementEventMap, EventListener]> = [
    ['timeupdate', handleTimeUpdate],
    ['loadedmetadata', handleReset],
    ['seeking', handleReset],
    ['play', handleReset],
    ['pause', handleReset],
    ['ended', handleReset]
  ]

  for (const [eventName, listener] of events) {
    video.addEventListener(eventName, listener)
  }

  youTubeState.cleanup = () => {
    for (const [eventName, listener] of events) {
      video.removeEventListener(eventName, listener)
    }
  }

  syncPageContext()
}

function detectAcceptedSubmission(): boolean {
  const selectors = [
    '[data-e2e-locator="submission-result"]',
    '[data-e2e-locator="console-result"]',
    '[data-e2e-locator="result-pane"]',
    '[role="dialog"]'
  ]

  for (const selector of selectors) {
    const nodes = document.querySelectorAll(selector)
    for (const node of nodes) {
      if (/\bAccepted\b/i.test(node.textContent ?? '')) {
        return true
      }
    }
  }

  return false
}

function resetLeetCodeStateIfNeeded(): void {
  const problem = parseLeetCodeProblem(window.location.href)
  const slug = problem?.slug ?? null

  if (leetCodeState.slug === slug) {
    return
  }

  leetCodeState.slug = slug
  leetCodeState.attempts = 0
  leetCodeState.accepted = false
}

function setupLeetCodeTracking(): void {
  if (!isLeetCodeHost(window.location.hostname)) {
    return
  }

  document.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement | null)?.closest('button')
    if (!button || !parseLeetCodeProblem(window.location.href)) {
      return
    }

    const label = button.textContent?.trim().toLowerCase() ?? ''
    if (label.includes('submit')) {
      leetCodeState.attempts += 1
      syncPageContext()
    }
  }, true)

  const observer = new MutationObserver(() => {
    resetLeetCodeStateIfNeeded()
    if (!parseLeetCodeProblem(window.location.href)) {
      return
    }

    if (detectAcceptedSubmission()) {
      leetCodeState.accepted = true
      syncPageContextThrottled()
    }
  })

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  })
}

function setupGitHubTracking(): void {
  if (!isGitHubHost(window.location.hostname)) {
    return
  }

  syncPageContext()
}

function handleRouteOrTitleChange(): void {
  const nextUrl = window.location.href
  const nextTitle = document.title
  const urlChanged = nextUrl !== lastUrl
  const titleChanged = nextTitle !== lastTitle

  if (!urlChanged && !titleChanged) {
    return
  }

  lastUrl = nextUrl
  lastTitle = nextTitle
  resetLeetCodeStateIfNeeded()
  attachYouTubeTrackingIfNeeded()
  syncPageContext()
}

function setupRouteWatcher(): void {
  window.setInterval(() => {
    attachYouTubeTrackingIfNeeded()
    handleRouteOrTitleChange()
  }, ROUTE_POLL_MS)
}

function setupUnloadSync(): void {
  window.addEventListener('pagehide', syncPageContext)
  window.addEventListener('beforeunload', syncPageContext)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      syncPageContext()
    }
  })
}

resetLeetCodeStateIfNeeded()
attachYouTubeTrackingIfNeeded()
registerUserActivityListeners()
setupLeetCodeTracking()
setupGitHubTracking()
setupRouteWatcher()
setupUnloadSync()
syncPageContext()

