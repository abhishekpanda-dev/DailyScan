import Anthropic from '@anthropic-ai/sdk'
import {
  AI_TOOL_HOSTS,
  DISTRACTION_HOST_SNIPPETS,
  GITHUB_HOSTS,
  LEARNING_TITLE_KEYWORDS,
  LEETCODE_HOSTS,
  YOUTUBE_HOSTS
} from '@/lib/constants'
import { clamp, formatClock } from '@/lib/format'
import { logger } from '@/lib/logger'
import type { Category, InferenceResult, RawEvent } from '@/lib/types'

const MODEL = 'claude-sonnet-4-6'
const MAX_TOKENS = 2048
const GROUPING_WINDOW_MS = 30 * 60 * 1000
const MIN_SESSION_MINUTES = 2
const MAX_SESSION_COUNT = 10

type InferenceSession = InferenceResult['sessions'][number]

interface FallbackGroup {
  category: Category
  startedAt: number
  endedAt: number
  durationMinutes: number
  events: RawEvent[]
  domains: Set<string>
  projectHint: string | null
}

function createAnthropicClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) {
    return null
  }

  return new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY
  })
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return ''
  }
}

function cleanTitle(title: string): string {
  return title
    .replace(/\s+[-|·]\s+(YouTube|GitHub|LeetCode|Claude|ChatGPT|Gemini|v0)$/i, '')
    .replace(/\s+-\s+Google Search$/i, '')
    .trim()
}

function titleLooksTechnical(value: string): boolean {
  const normalized = value.toLowerCase()
  return LEARNING_TITLE_KEYWORDS.some((keyword) => normalized.includes(keyword))
}

function categorizeEvent(event: RawEvent): Category {
  if (event.metadata?.type === 'leetcode') {
    return 'solving'
  }

  if (event.metadata?.type === 'github' || event.metadata?.type === 'ai_tool') {
    return 'building'
  }

  if (event.metadata?.type === 'google_search') {
    return 'learning'
  }

  if (event.metadata?.type === 'youtube') {
    return titleLooksTechnical(`${event.metadata.videoTitle} ${event.metadata.channelName ?? ''}`)
      ? 'learning'
      : 'distraction'
  }

  const hostname = safeHostname(event.url)
  const combinedText = `${event.title} ${hostname}`

  if (LEETCODE_HOSTS.has(hostname)) {
    return 'solving'
  }

  if (GITHUB_HOSTS.has(hostname) || AI_TOOL_HOSTS.has(hostname) || hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'building'
  }

  if (
    hostname.includes('docs') ||
    hostname.includes('developer') ||
    hostname.includes('readthedocs') ||
    hostname.includes('mdn') ||
    titleLooksTechnical(combinedText)
  ) {
    return 'learning'
  }

  if (DISTRACTION_HOST_SNIPPETS.some((snippet) => hostname.includes(snippet))) {
    return 'distraction'
  }

  return 'building'
}

function buildEventLine(event: RawEvent): string {
  const durationMinutes = Math.max(1, Math.round(event.duration_ms / 60000))
  const activeMinutes = Math.max(0, Math.round(event.active_ms / 60000))
  return `${event.url} | ${cleanTitle(event.title)} | ${durationMinutes} | ${activeMinutes}`
}

function buildPrompt(params: { date: string; events: RawEvent[] }): string {
  const eventsText = params.events.map(buildEventLine).join('\n')

  return `You are analyzing a developer's browser activity for ${params.date}.

Raw tab visits (url | title | duration_minutes | active_minutes):
${eventsText || '- none'}

Your job is to GROUP these visits into 5-10 meaningful work sessions 
that tell the story of this developer's day.

Grouping rules:
- Same domain or related domains visited repeatedly = one session
- Sessions under 2 minutes = merge or drop  
- Max 10 sessions total, merge small ones if needed
- Title must describe the WORK being done, not the website
- If visits clearly show a pattern (claude.ai + github + localhost = building), 
  group them as one 'building' session
- Only use the visits provided above. Do not invent websites, videos, problems, repos, or work that are not represented in the raw visits.

Categories:
- building: coding, using AI tools to build, localhost, github, VSCode web
- learning: YouTube (educational), documentation, tutorials, courses  
- solving: LeetCode, HackerRank, competitive programming
- distraction: social media, news, YouTube (entertainment), Reddit
- break: <5 min gaps, unrelated browsing between work sessions

Return ONLY this JSON, no markdown:
{
  "sessions": [
    {
      "title": "string (describe the work, not the website)",
      "category": "building|learning|solving|distraction|break",
      "startedAt": "HH:MM",
      "duration_minutes": 0,
      "detail": "string (one sentence, specific details of what was done)"
    }
  ],
  "summary": "string (2-3 sentences, honest assessment of the day)",
  "headline": "string (one punchy sentence for share card)",
  "focus_score": 0
}`
}

function sanitizeJsonResponse(raw: string): string {
  return raw.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '')
}

function isCategory(value: unknown): value is Category {
  return value === 'building' || value === 'learning' || value === 'solving' || value === 'distraction' || value === 'break'
}

function isClock(value: unknown): value is string {
  return typeof value === 'string' && /^\d{2}:\d{2}$/.test(value)
}

function clockToMinutes(value: string): number {
  const [hoursText, minutesText] = value.split(':')
  return Number(hoursText) * 60 + Number(minutesText)
}

function minutesToClock(value: number): string {
  const normalized = ((value % (24 * 60)) + (24 * 60)) % (24 * 60)
  const hours = Math.floor(normalized / 60)
  const minutes = normalized % 60
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
}

function mergeIntoPrevious(sessions: InferenceSession[], index: number): void {
  if (index <= 0) {
    sessions.splice(index, 1)
    return
  }

  sessions[index - 1] = {
    ...sessions[index - 1],
    duration_minutes: sessions[index - 1].duration_minutes + sessions[index].duration_minutes
  }
  sessions.splice(index, 1)
}

function mergeIntoNext(sessions: InferenceSession[], index: number): void {
  if (index >= sessions.length - 1) {
    sessions.splice(index, 1)
    return
  }

  sessions[index + 1] = {
    ...sessions[index + 1],
    startedAt: sessions[index].startedAt,
    duration_minutes: sessions[index + 1].duration_minutes + sessions[index].duration_minutes
  }
  sessions.splice(index, 1)
}

function postProcessSessions(input: InferenceSession[]): InferenceSession[] {
  const sessions = [...input]
    .filter((session) => session.duration_minutes > 0)
    .sort((left, right) => clockToMinutes(left.startedAt) - clockToMinutes(right.startedAt))

  for (let index = 0; index < sessions.length; ) {
    const current = sessions[index]
    if (current.duration_minutes >= MIN_SESSION_MINUTES) {
      index += 1
      continue
    }

    const previous = sessions[index - 1] ?? null
    const next = sessions[index + 1] ?? null

    if (previous && previous.category === current.category) {
      mergeIntoPrevious(sessions, index)
      continue
    }

    if (next && next.category === current.category) {
      mergeIntoNext(sessions, index)
      continue
    }

    if (previous && next && previous.category === next.category) {
      if (previous.duration_minutes >= next.duration_minutes) {
        mergeIntoPrevious(sessions, index)
      } else {
        mergeIntoNext(sessions, index)
      }
      continue
    }

    if (previous && !next) {
      mergeIntoPrevious(sessions, index)
      continue
    }

    if (!previous && next) {
      mergeIntoNext(sessions, index)
      continue
    }

    sessions.splice(index, 1)
  }

  while (sessions.length > MAX_SESSION_COUNT) {
    let shortestIndex = 0
    for (let index = 1; index < sessions.length; index += 1) {
      if (sessions[index].duration_minutes < sessions[shortestIndex].duration_minutes) {
        shortestIndex = index
      }
    }

    const previous = sessions[shortestIndex - 1] ?? null
    const next = sessions[shortestIndex + 1] ?? null

    if (previous && previous.category === sessions[shortestIndex].category) {
      mergeIntoPrevious(sessions, shortestIndex)
      continue
    }

    if (next && next.category === sessions[shortestIndex].category) {
      mergeIntoNext(sessions, shortestIndex)
      continue
    }

    if (previous && !next) {
      mergeIntoPrevious(sessions, shortestIndex)
      continue
    }

    if (!previous && next) {
      mergeIntoNext(sessions, shortestIndex)
      continue
    }

    if (previous && next) {
      if (previous.duration_minutes >= next.duration_minutes) {
        mergeIntoPrevious(sessions, shortestIndex)
      } else {
        mergeIntoNext(sessions, shortestIndex)
      }
      continue
    }

    break
  }

  return sessions
}

function normalizeSession(value: unknown): InferenceSession | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }

  const record = value as Record<string, unknown>
  if (
    typeof record.title !== 'string' ||
    !isCategory(record.category) ||
    !isClock(record.startedAt) ||
    typeof record.duration_minutes !== 'number' ||
    !Number.isFinite(record.duration_minutes)
  ) {
    return null
  }

  return {
    title: record.title.trim() || 'Untitled session',
    category: record.category,
    startedAt: record.startedAt,
    duration_minutes: Math.max(1, Math.round(record.duration_minutes)),
    detail: typeof record.detail === 'string' && record.detail.trim().length > 0
      ? record.detail.trim()
      : 'Worked across the grouped visits in this session.'
  }
}

function eventProjectHint(event: RawEvent): string | null {
  if (event.metadata?.type === 'github') {
    return event.metadata.repo
  }

  const text = `${event.title} ${event.url}`
  const devlogMatch = text.match(/devlog/i)
  if (devlogMatch) {
    return 'DevLog'
  }

  const nextMatch = text.match(/next\.js/i)
  if (nextMatch) {
    return 'Next.js app'
  }

  const reactMatch = text.match(/react/i)
  if (reactMatch) {
    return 'React app'
  }

  return null
}

function fallbackTitle(group: FallbackGroup): string {
  const firstEvent = group.events[0]
  const firstTitle = cleanTitle(firstEvent?.title ?? 'Tracked work')
  const domains = Array.from(group.domains)

  if (group.category === 'solving') {
    return `LeetCode Practice — ${firstTitle}`
  }

  if (group.category === 'learning') {
    return firstTitle.toLowerCase().includes('leetcode')
      ? `Learning Algorithms — ${firstTitle}`
      : `Learning Session — ${firstTitle}`
  }

  if (group.category === 'distraction') {
    return `Browsing Break — ${domains[0] ?? 'general web'}`
  }

  if (group.category === 'break') {
    return 'Short break'
  }

  const tools: string[] = []
  if (domains.some((domain) => AI_TOOL_HOSTS.has(domain))) tools.push('Claude')
  if (domains.some((domain) => GITHUB_HOSTS.has(domain))) tools.push('GitHub')
  if (domains.some((domain) => domain === 'localhost' || domain === '127.0.0.1')) tools.push('Localhost')

  const suffix = tools.length > 0 ? ` — ${Array.from(new Set(tools)).join(' + ')}` : ''
  return `Building ${group.projectHint ?? 'App Work'}${suffix}`
}

function fallbackDetail(group: FallbackGroup): string {
  const domains = Array.from(group.domains).join(', ')

  if (group.category === 'solving') {
    return `Solved or worked through problem-solving visits across ${domains}.`
  }

  if (group.category === 'learning') {
    return `Spent time learning from grouped visits across ${domains}.`
  }

  if (group.category === 'distraction') {
    return `Browsed non-work visits across ${domains}.`
  }

  if (group.category === 'break') {
    return 'Took a short break between longer work blocks.'
  }

  return `Worked across ${domains} to build and iterate on the current project.`
}

function shouldMergeIntoGroup(group: FallbackGroup, event: RawEvent): boolean {
  const gapMs = event.startedAt - group.endedAt
  if (gapMs > GROUPING_WINDOW_MS) {
    return false
  }

  const currentDomain = safeHostname(event.url)
  if (group.domains.has(currentDomain)) {
    return true
  }

  const category = categorizeEvent(event)
  if (category !== group.category) {
    return false
  }

  if (category === 'building') {
    return true
  }

  if (category === 'solving') {
    return true
  }

  return titleLooksTechnical(`${event.title} ${currentDomain}`)
}

function buildFallbackSessions(events: RawEvent[]): InferenceSession[] {
  const groups: FallbackGroup[] = []
  const sortedEvents = [...events].sort((left, right) => left.startedAt - right.startedAt)

  for (const event of sortedEvents) {
    const durationMinutes = Math.max(1, Math.round(event.duration_ms / 60000))
    const previous = groups[groups.length - 1]
    const category = categorizeEvent(event)
    const hostname = safeHostname(event.url)

    if (previous && shouldMergeIntoGroup(previous, event)) {
      previous.endedAt = Math.max(previous.endedAt, event.endedAt)
      previous.durationMinutes += durationMinutes
      previous.events.push(event)
      previous.domains.add(hostname)
      previous.projectHint = previous.projectHint ?? eventProjectHint(event)
      continue
    }

    groups.push({
      category,
      startedAt: event.startedAt,
      endedAt: event.endedAt,
      durationMinutes,
      events: [event],
      domains: new Set([hostname]),
      projectHint: eventProjectHint(event)
    })
  }

  return postProcessSessions(groups.map((group) => ({
    title: fallbackTitle(group),
    category: group.category,
    startedAt: minutesToClock(new Date(group.startedAt).getHours() * 60 + new Date(group.startedAt).getMinutes()),
    duration_minutes: group.durationMinutes,
    detail: fallbackDetail(group)
  })))
}

function buildFallbackInference(events: RawEvent[]): InferenceResult {
  if (events.length === 0) {
    return {
      sessions: [],
      summary: 'No activity recorded yet',
      headline: 'No activity recorded yet',
      focus_score: 0
    }
  }

  const sessions = buildFallbackSessions(events)
  const productiveMinutes = sessions
    .filter((session) => session.category === 'building' || session.category === 'learning' || session.category === 'solving')
    .reduce((total, session) => total + session.duration_minutes, 0)
  const totalMinutes = Math.max(1, sessions.reduce((total, session) => total + session.duration_minutes, 0))
  const focusScore = Math.round(clamp((productiveMinutes / totalMinutes) * 100, 0, 100))

  return {
    sessions,
    summary: `Grouped the day into ${sessions.length} meaningful sessions. Most tracked time went into ${productiveMinutes} minutes of productive work with a few shorter context switches in between.`,
    headline: `${productiveMinutes}m of focused work across ${sessions.length} grouped sessions.`,
    focus_score: focusScore
  }
}

function normalizeInference(value: unknown, fallback: InferenceResult): InferenceResult {
  if (typeof value !== 'object' || value === null) {
    return fallback
  }

  const record = value as Record<string, unknown>
  const parsedSessions = Array.isArray(record.sessions)
    ? postProcessSessions(record.sessions.map(normalizeSession).filter((session): session is InferenceSession => session !== null))
    : fallback.sessions
  const summary = typeof record.summary === 'string' && record.summary.trim().length > 0
    ? record.summary.trim()
    : fallback.summary
  const headline = typeof record.headline === 'string' && record.headline.trim().length > 0
    ? record.headline.trim()
    : fallback.headline
  const focusScore = typeof record.focus_score === 'number' && Number.isFinite(record.focus_score)
    ? Math.round(clamp(record.focus_score, 0, 100))
    : fallback.focus_score

  return {
    sessions: parsedSessions.length > 0 ? parsedSessions : fallback.sessions,
    summary,
    headline,
    focus_score: focusScore
  }
}

export async function inferDaySummary(params: { date: string; events: RawEvent[] }): Promise<InferenceResult> {
  const fallback = buildFallbackInference(params.events)
  const client = createAnthropicClient()

  if (!client) {
    logger.warn('[claude] Missing ANTHROPIC_API_KEY, using grouped summary fallback')
    return fallback
  }

  try {
    const message = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      messages: [
        {
          role: 'user',
          content: buildPrompt(params)
        }
      ]
    })

    const rawBlock = message.content.find((block) => block.type === 'text')
    const raw = rawBlock?.type === 'text' ? rawBlock.text : ''
    return normalizeInference(JSON.parse(sanitizeJsonResponse(raw)) as unknown, fallback)
  } catch (error) {
    logger.error('[claude] Daily summary inference failed', {
      error: error instanceof Error ? error.message : 'Unknown error'
    })
    return fallback
  }
}