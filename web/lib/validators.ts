import type {
  AiProvider,
  Difficulty,
  GitHubSurface,
  InferRequestBody,
  RawEvent,
  SiteMetadata
} from '@/lib/types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || isNumber(value)
}

function isNullableString(value: unknown): value is string | null {
  return value === null || isString(value)
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

function isDifficulty(value: unknown): value is Difficulty {
  return value === 'easy' || value === 'medium' || value === 'hard'
}

function isNullableDifficulty(value: unknown): value is Difficulty | null {
  return value === null || isDifficulty(value)
}

function isAiProvider(value: unknown): value is AiProvider {
  return value === 'claude' || value === 'chatgpt' || value === 'gemini' || value === 'v0'
}

function isGitHubSurface(value: unknown): value is GitHubSurface {
  return value === 'code' || value === 'pull_request' || value === 'issue' || value === 'other'
}

function parseMetadata(value: unknown): SiteMetadata | null {
  if (value === null || value === undefined) {
    return null
  }

  if (!isRecord(value) || !isString(value.type)) {
    return null
  }

  if (
    value.type === 'youtube' &&
    isString(value.videoTitle) &&
    isNullableString(value.channelName) &&
    isNullableNumber(value.durationSeconds) &&
    isNumber(value.watchedSeconds)
  ) {
    return {
      type: 'youtube',
      videoTitle: value.videoTitle,
      channelName: value.channelName,
      durationSeconds: value.durationSeconds,
      watchedSeconds: value.watchedSeconds
    }
  }

  if (
    value.type === 'leetcode' &&
    isString(value.problemSlug) &&
    isNullableNumber(value.problemNumber) &&
    isString(value.problemTitle) &&
    isNullableDifficulty(value.difficulty) &&
    isBoolean(value.passed) &&
    isNumber(value.attempts)
  ) {
    return {
      type: 'leetcode',
      problemSlug: value.problemSlug,
      problemNumber: value.problemNumber,
      problemTitle: value.problemTitle,
      difficulty: value.difficulty,
      passed: value.passed,
      attempts: value.attempts
    }
  }

  if (
    value.type === 'ai_tool' &&
    isAiProvider(value.provider) &&
    isNullableString(value.context)
  ) {
    return {
      type: 'ai_tool',
      provider: value.provider,
      context: value.context
    }
  }

  if (
    value.type === 'github' &&
    isString(value.owner) &&
    isString(value.repo) &&
    isGitHubSurface(value.surface)
  ) {
    return {
      type: 'github',
      owner: value.owner,
      repo: value.repo,
      surface: value.surface
    }
  }

  if (value.type === 'google_search' && isString(value.query)) {
    return {
      type: 'google_search',
      query: value.query
    }
  }

  return null
}

function parseRawEvent(value: unknown): RawEvent {
  if (!isRecord(value)) {
    throw new Error('Invalid raw event payload')
  }

  if (
    !isString(value.url) ||
    !isString(value.title) ||
    !isNumber(value.startedAt) ||
    !isNumber(value.duration_ms)
  ) {
    throw new Error('Invalid raw event shape')
  }

  const durationMs = Math.max(0, value.duration_ms)
  const endedAt = isNumber(value.endedAt) ? value.endedAt : value.startedAt + durationMs
  const activeMsCandidate = isNumber(value.active_ms) ? Math.max(0, value.active_ms) : durationMs
  const activeMs = Math.min(durationMs, activeMsCandidate)
  const remainingMs = Math.max(0, durationMs - activeMs)
  const passiveMsCandidate = isNumber(value.passive_ms) ? Math.max(0, value.passive_ms) : remainingMs
  const passiveMs = Math.min(durationMs, passiveMsCandidate)

  return {
    id: isString(value.id) ? value.id : crypto.randomUUID(),
    url: value.url,
    title: value.title,
    startedAt: value.startedAt,
    endedAt,
    duration_ms: durationMs,
    active_ms: activeMs,
    passive_ms: passiveMs,
    eventType: 'tab_visit',
    metadata: parseMetadata(value.metadata)
  }
}

export function ensureIsoDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Expected date in YYYY-MM-DD format')
  }

  return value
}

export function parseInferRequestBody(body: unknown): InferRequestBody {
  if (!isRecord(body) || !isString(body.date) || !Array.isArray(body.events)) {
    throw new Error('Invalid inference request body')
  }

  return {
    date: ensureIsoDate(body.date),
    events: body.events.map(parseRawEvent)
  }
}