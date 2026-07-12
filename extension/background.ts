import { appendRawEvent, readDailySyncBundle, readPopupSnapshot, readRawEvents, storePopupSnapshot } from './utils/storage'
import {
  dateFromTimestamp,
  getGoogleSearchQuery,
  getHostnameFromUrl,
  getProviderFromHostname,
  getYouTubeVideoId,
  isTrackableUrl,
  normalizeDate,
  parseGitHubRepo
} from './utils/sites'
import type {
  AiProvider,
  DailyReport,
  Difficulty,
  GitHubSurface,
  PopupSnapshot,
  RawEvent,
  SiteMetadata
} from '../web/lib/types'

interface ActivityWindow {
  startedAt: number
  endedAt: number
}

interface ActiveSession {
  tabId: number
  windowId: number
  url: string
  title: string
  startedAt: number
  metadata: SiteMetadata | null
  activityWindows: ActivityWindow[]
}

interface PageContextPayload {
  url: string
  title: string
  metadata: SiteMetadata | null
}

interface UserActivityPayload extends PageContextPayload {
  timestamp: number
}

interface RuntimeMessage {
  type: string
  payload?: unknown
}

const ACTIVE_WINDOW_MS = 3 * 60 * 1000
const API_BASE_URL = 'http://localhost:3000'
const REPORT_EVENT_NAME = 'devlog-report-ready'
const REPORT_STORAGE_PREFIX = 'devlog-report:'

let activeSession: ActiveSession | null = null
let isIdle = false

function currentDate(): string {
  return normalizeDate(new Date())
}

function isSameTrackedPage(leftUrl: string, rightUrl: string): boolean {
  if (leftUrl === rightUrl) {
    return true
  }

  const leftVideoId = getYouTubeVideoId(leftUrl)
  return leftVideoId !== null && leftVideoId === getYouTubeVideoId(rightUrl)
}

function reportStorageKey(date: string): string {
  return `${REPORT_STORAGE_PREFIX}${date}`
}

function isDifficulty(value: unknown): value is Difficulty {
  return value === 'easy' || value === 'medium' || value === 'hard'
}

function isAiProvider(value: unknown): value is AiProvider {
  return value === 'claude' || value === 'chatgpt' || value === 'gemini' || value === 'v0'
}

function isGitHubSurface(value: unknown): value is GitHubSurface {
  return value === 'code' || value === 'pull_request' || value === 'issue' || value === 'other'
}

function fallbackMetadata(url: string, title: string): SiteMetadata | null {
  const searchQuery = getGoogleSearchQuery(url)
  if (searchQuery) {
    return {
      type: 'google_search',
      query: searchQuery
    }
  }

  const repo = parseGitHubRepo(url)
  if (repo) {
    return {
      type: 'github',
      owner: repo.owner,
      repo: repo.repo,
      surface: repo.surface
    }
  }

  const hostname = getHostnameFromUrl(url)
  const provider = getProviderFromHostname(hostname)
  if (provider) {
    return {
      type: 'ai_tool',
      provider,
      context: title || null
    }
  }

  return null
}

function mergeMetadata(url: string, title: string, metadata: SiteMetadata | null): SiteMetadata | null {
  return metadata ?? fallbackMetadata(url, title)
}

function createActiveSession(tab: chrome.tabs.Tab, startedAt: number): ActiveSession | null {
  if (!tab.id || typeof tab.windowId !== 'number' || !isTrackableUrl(tab.url)) {
    return null
  }

  const url = tab.url ?? ''
  const title = tab.title ?? url ?? 'Untitled tab'

  return {
    tabId: tab.id,
    windowId: tab.windowId,
    url,
    title,
    startedAt,
    metadata: fallbackMetadata(url, title),
    activityWindows: []
  }
}

function createActiveSessionFromContext(tabId: number, windowId: number, payload: PageContextPayload, startedAt: number): ActiveSession | null {
  if (!isTrackableUrl(payload.url)) {
    return null
  }

  return {
    tabId,
    windowId,
    url: payload.url,
    title: payload.title,
    startedAt,
    metadata: mergeMetadata(payload.url, payload.title, payload.metadata),
    activityWindows: []
  }
}

function extendActivityWindow(session: ActiveSession, timestamp: number): void {
  const windowStart = Math.max(timestamp, session.startedAt)
  const windowEnd = windowStart + ACTIVE_WINDOW_MS
  const lastWindow = session.activityWindows[session.activityWindows.length - 1]

  if (lastWindow && windowStart <= lastWindow.endedAt) {
    lastWindow.endedAt = Math.max(lastWindow.endedAt, windowEnd)
    return
  }

  session.activityWindows.push({
    startedAt: windowStart,
    endedAt: windowEnd
  })
}

function calculateActiveMs(session: ActiveSession, endedAt: number): number {
  return session.activityWindows.reduce((total, window) => {
    const rangeStart = Math.max(window.startedAt, session.startedAt)
    const rangeEnd = Math.min(window.endedAt, endedAt)
    if (rangeEnd <= rangeStart) {
      return total
    }

    return total + (rangeEnd - rangeStart)
  }, 0)
}

function buildRawEvent(session: ActiveSession, endedAt: number): RawEvent | null {
  const durationMs = Math.max(0, endedAt - session.startedAt)
  if (durationMs < 1000) {
    return null
  }

  const activeMs = Math.min(durationMs, Math.max(0, calculateActiveMs(session, endedAt)))
  const passiveMs = Math.max(0, durationMs - activeMs)

  return {
    id: crypto.randomUUID(),
    url: session.url,
    title: session.title,
    startedAt: session.startedAt,
    endedAt,
    duration_ms: durationMs,
    active_ms: activeMs,
    passive_ms: passiveMs,
    eventType: 'tab_visit',
    metadata: mergeMetadata(session.url, session.title, session.metadata)
  }
}

function currentSessionActiveMs(now: number): number {
  if (!activeSession) {
    return 0
  }

  return Math.min(Math.max(now - activeSession.startedAt, 0), calculateActiveMs(activeSession, now))
}

async function readPopupState(): Promise<PopupSnapshot> {
  const date = currentDate()
  const events = await readRawEvents(date)
  const storedTotal = events.reduce((total, event) => total + event.active_ms, 0)
  const currentDuration = activeSession ? Math.max(Date.now() - activeSession.startedAt, 0) : 0

  const snapshot: PopupSnapshot = {
    currentTitle: activeSession?.title ?? null,
    currentDurationMs: currentDuration,
    totalActiveMs: storedTotal + currentSessionActiveMs(Date.now())
  }

  await storePopupSnapshot(snapshot)
  return snapshot
}

async function finalizeActiveSessionAt(endedAt: number): Promise<void> {
  if (!activeSession) {
    await readPopupState()
    return
  }

  const session = activeSession
  activeSession = null
  const event = buildRawEvent(session, endedAt)
  if (event) {
    await appendRawEvent(dateFromTimestamp(session.startedAt), event)
  }

  await readPopupState()
}

async function finalizeActiveSession(): Promise<void> {
  await finalizeActiveSessionAt(Date.now())
}

async function beginTrackingTab(tab: chrome.tabs.Tab, startedAt = Date.now()): Promise<void> {
  const session = createActiveSession(tab, startedAt)
  activeSession = session
  await readPopupState()
}

async function switchToTab(tab: chrome.tabs.Tab): Promise<void> {
  if (isIdle) {
    return
  }

  if (!tab.id || !isTrackableUrl(tab.url)) {
    await finalizeActiveSession()
    return
  }

  if (activeSession && activeSession.tabId === tab.id && isSameTrackedPage(activeSession.url, tab.url ?? '')) {
    activeSession.url = tab.url ?? activeSession.url
    activeSession.title = tab.title ?? activeSession.title
    activeSession.metadata = mergeMetadata(activeSession.url, activeSession.title, activeSession.metadata)
    await readPopupState()
    return
  }

  await finalizeActiveSession()
  await beginTrackingTab(tab)
}

async function startTrackingActiveTab(): Promise<void> {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
  const tab = tabs[0]
  if (tab) {
    await switchToTab(tab)
  }
}

function scheduleDailyAlarm(): void {
  const next = new Date()
  next.setHours(23, 50, 0, 0)
  if (next.getTime() <= Date.now()) {
    next.setDate(next.getDate() + 1)
  }

  chrome.alarms.create('daily-rollover', {
    when: next.getTime(),
    periodInMinutes: 24 * 60
  })
}

async function waitForTabComplete(tabId: number): Promise<void> {
  const existing = await chrome.tabs.get(tabId)
  if (existing.status === 'complete') {
    return
  }

  await new Promise<void>((resolve) => {
    const listener = (updatedTabId: number, changeInfo: chrome.tabs.TabChangeInfo) => {
      if (updatedTabId === tabId && changeInfo.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener)
        resolve()
      }
    }

    chrome.tabs.onUpdated.addListener(listener)
  })
}

async function openDashboardWithReport(date: string, report: DailyReport): Promise<void> {
  const tab = await chrome.tabs.create({ url: `${API_BASE_URL}/dashboard?date=${date}` })
  if (!tab.id) {
    return
  }

  await waitForTabComplete(tab.id)
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    args: [reportStorageKey(date), report, REPORT_EVENT_NAME],
    func: (storageKey: string, payload: DailyReport, eventName: string) => {
      window.sessionStorage.setItem(storageKey, JSON.stringify(payload))
      window.dispatchEvent(new CustomEvent(eventName, { detail: { storageKey } }))
    }
  })
}

async function generateReport(): Promise<{ success: boolean; error?: string }> {
  await finalizeActiveSession()

  const date = currentDate()
  const bundle = await readDailySyncBundle(date)
  if (bundle.events.length === 0) {
    if (!isIdle) {
      await startTrackingActiveTab()
    }
    return { success: false, error: 'No tracked activity is available yet.' }
  }

  const response = await fetch(`${API_BASE_URL}/api/infer`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      date,
      events: bundle.events
    })
  })

  const parsed = (await response.json()) as { success: boolean; data?: DailyReport; error?: string }
  if (!response.ok || !parsed.success || !parsed.data) {
    if (!isIdle) {
      await startTrackingActiveTab()
    }
    return { success: false, error: parsed.error ?? 'Report generation failed.' }
  }

  await openDashboardWithReport(date, parsed.data)
  await readPopupState()
  return { success: true }
}

function parseSiteMetadata(payload: unknown): SiteMetadata | null {
  if (typeof payload !== 'object' || payload === null) {
    return null
  }

  const record = payload as Record<string, unknown>
  if (
    record.type === 'youtube' &&
    typeof record.videoTitle === 'string' &&
    (typeof record.channelName === 'string' || record.channelName === null) &&
    (typeof record.durationSeconds === 'number' || record.durationSeconds === null) &&
    typeof record.watchedSeconds === 'number'
  ) {
    return {
      type: 'youtube',
      videoTitle: record.videoTitle,
      channelName: record.channelName,
      durationSeconds: record.durationSeconds,
      watchedSeconds: record.watchedSeconds
    }
  }

  if (
    record.type === 'leetcode' &&
    typeof record.problemSlug === 'string' &&
    (typeof record.problemNumber === 'number' || record.problemNumber === null) &&
    typeof record.problemTitle === 'string' &&
    (isDifficulty(record.difficulty) || record.difficulty === null) &&
    typeof record.passed === 'boolean' &&
    typeof record.attempts === 'number'
  ) {
    return {
      type: 'leetcode',
      problemSlug: record.problemSlug,
      problemNumber: record.problemNumber,
      problemTitle: record.problemTitle,
      difficulty: record.difficulty,
      passed: record.passed,
      attempts: record.attempts
    }
  }

  if (
    record.type === 'ai_tool' &&
    isAiProvider(record.provider) &&
    (typeof record.context === 'string' || record.context === null || record.context === undefined)
  ) {
    return {
      type: 'ai_tool',
      provider: record.provider,
      context: typeof record.context === 'string' ? record.context : null
    }
  }

  if (
    record.type === 'github' &&
    typeof record.owner === 'string' &&
    typeof record.repo === 'string' &&
    isGitHubSurface(record.surface)
  ) {
    return {
      type: 'github',
      owner: record.owner,
      repo: record.repo,
      surface: record.surface
    }
  }

  if (record.type === 'google_search' && typeof record.query === 'string') {
    return {
      type: 'google_search',
      query: record.query
    }
  }

  return null
}

function parsePageContextPayload(payload: unknown): PageContextPayload | null {
  if (typeof payload !== 'object' || payload === null) {
    return null
  }

  const record = payload as Record<string, unknown>
  if (typeof record.url !== 'string' || typeof record.title !== 'string') {
    return null
  }

  return {
    url: record.url,
    title: record.title,
    metadata: parseSiteMetadata(record.metadata)
  }
}

function parseUserActivityPayload(payload: unknown): UserActivityPayload | null {
  const context = parsePageContextPayload(payload)
  if (!context || typeof (payload as { timestamp?: unknown }).timestamp !== 'number') {
    return null
  }

  return {
    ...context,
    timestamp: (payload as { timestamp: number }).timestamp
  }
}

async function syncActiveSessionFromContext(sender: chrome.runtime.MessageSender, payload: PageContextPayload, timestamp: number): Promise<void> {
  const tabId = sender.tab?.id
  const windowId = sender.tab?.windowId
  const senderIsActive = sender.tab?.active === true
  if (!tabId || typeof windowId !== 'number') {
    return
  }

  if (!activeSession) {
    if (!senderIsActive) {
      return
    }

    activeSession = createActiveSessionFromContext(tabId, windowId, payload, timestamp)
    await readPopupState()
    return
  }

  if (activeSession.tabId !== tabId) {
    if (!senderIsActive) {
      return
    }

    await finalizeActiveSessionAt(timestamp)
    activeSession = createActiveSessionFromContext(tabId, windowId, payload, timestamp)
    await readPopupState()
    return
  }

  if (!isSameTrackedPage(payload.url, activeSession.url)) {
    await finalizeActiveSessionAt(timestamp)
    activeSession = createActiveSessionFromContext(tabId, windowId, payload, timestamp)
    await readPopupState()
    return
  }

  activeSession.url = payload.url
  activeSession.title = payload.title
  activeSession.metadata = mergeMetadata(payload.url, payload.title, payload.metadata)
  await readPopupState()
}

async function handleRuntimeMessage(message: RuntimeMessage, sender: chrome.runtime.MessageSender): Promise<unknown> {
  if (message.type === 'GET_POPUP_STATE') {
    return readPopupState()
  }

  if (message.type === 'GENERATE_REPORT') {
    return generateReport()
  }

  if (message.type === 'SYNC_PAGE_CONTEXT') {
    const payload = parsePageContextPayload(message.payload)
    if (payload) {
      await syncActiveSessionFromContext(sender, payload, Date.now())
    }
    return { success: true }
  }

  if (message.type === 'USER_ACTIVITY') {
    const payload = parseUserActivityPayload(message.payload)
    if (payload) {
      await syncActiveSessionFromContext(sender, payload, payload.timestamp)
      if (activeSession && sender.tab?.id === activeSession.tabId) {
        extendActivityWindow(activeSession, payload.timestamp)
      }
      await readPopupState()
    }
    return { success: true }
  }

  return readPopupSnapshot()
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.idle.setDetectionInterval(180)
  scheduleDailyAlarm()
  void startTrackingActiveTab()
})

chrome.runtime.onStartup.addListener(() => {
  chrome.idle.setDetectionInterval(180)
  scheduleDailyAlarm()
  void startTrackingActiveTab()
})

chrome.tabs.onActivated.addListener(({ tabId }) => {
  if (isIdle) return
  void chrome.tabs.get(tabId).then((tab) => switchToTab(tab))
})

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (isIdle) return
  if (!activeSession || activeSession.tabId !== tabId) return
  if (changeInfo.url || changeInfo.title || changeInfo.status === 'complete') {
    void switchToTab(tab)
  }
})

chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    isIdle = true
    void finalizeActiveSession()
    return
  }

  isIdle = false
  void startTrackingActiveTab()
})

chrome.idle.onStateChanged.addListener((state) => {
  if (state === 'active') {
    isIdle = false
    void startTrackingActiveTab()
    return
  }

  isIdle = true
  void finalizeActiveSession()
})

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'daily-rollover') {
    void finalizeActiveSession()
  }
})

chrome.runtime.onMessage.addListener((message: RuntimeMessage, sender, sendResponse) => {
  void handleRuntimeMessage(message, sender).then((result) => sendResponse(result))
  return true
})



