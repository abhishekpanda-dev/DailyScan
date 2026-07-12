import type { AiProvider, GitHubSurface } from '../../web/lib/types'

const AI_TOOL_HOSTS = new Set(['claude.ai', 'chat.openai.com', 'gemini.google.com', 'v0.dev'])
const GOOGLE_HOSTS = new Set(['google.com', 'www.google.com'])
const YOUTUBE_HOSTS = new Set(['www.youtube.com', 'youtube.com', 'm.youtube.com'])
const LEETCODE_HOSTS = new Set(['leetcode.com', 'www.leetcode.com'])
const GITHUB_HOSTS = new Set(['github.com', 'www.github.com'])

export function normalizeDate(date: Date): string {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function dateFromTimestamp(timestamp: number): string {
  return normalizeDate(new Date(timestamp))
}

export function isTrackableUrl(url: string | undefined): boolean {
  if (!url) {
    return false
  }

  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function safeUrl(url: string): URL | null {
  try {
    return new URL(url)
  } catch {
    return null
  }
}

export function getHostnameFromUrl(url: string): string {
  return safeUrl(url)?.hostname ?? ''
}

export function getProviderFromHostname(hostname: string): AiProvider | null {
  if (hostname === 'claude.ai') return 'claude'
  if (hostname === 'chat.openai.com') return 'chatgpt'
  if (hostname === 'gemini.google.com') return 'gemini'
  if (hostname === 'v0.dev') return 'v0'
  return null
}

export function isGoogleSearchUrl(url: string): boolean {
  const parsed = safeUrl(url)
  return parsed !== null && GOOGLE_HOSTS.has(parsed.hostname) && parsed.pathname === '/search'
}

export function getGoogleSearchQuery(url: string): string | null {
  const parsed = safeUrl(url)
  if (!parsed || !GOOGLE_HOSTS.has(parsed.hostname) || parsed.pathname !== '/search') {
    return null
  }

  const query = parsed.searchParams.get('q')?.trim() ?? ''
  return query.length > 0 ? query : null
}

export function isYouTubeHost(hostname: string): boolean {
  return YOUTUBE_HOSTS.has(hostname)
}

export function isYouTubeWatchUrl(url: string): boolean {
  const parsed = safeUrl(url)
  return parsed !== null && YOUTUBE_HOSTS.has(parsed.hostname) && parsed.pathname === '/watch'
}

export function getYouTubeVideoId(url: string): string | null {
  const parsed = safeUrl(url)
  if (!parsed || !YOUTUBE_HOSTS.has(parsed.hostname) || parsed.pathname !== '/watch') {
    return null
  }

  const videoId = parsed.searchParams.get('v')?.trim() ?? ''
  return videoId.length > 0 ? videoId : null
}

export function isLeetCodeHost(hostname: string): boolean {
  return LEETCODE_HOSTS.has(hostname)
}

export function parseLeetCodeProblem(url: string): { slug: string } | null {
  const parsed = safeUrl(url)
  if (!parsed || !LEETCODE_HOSTS.has(parsed.hostname)) {
    return null
  }

  const match = parsed.pathname.match(/^\/problems\/([^/]+)\/?/)
  if (!match) {
    return null
  }

  return {
    slug: match[1]
  }
}

export function isGitHubHost(hostname: string): boolean {
  return GITHUB_HOSTS.has(hostname)
}

export function getGitHubSurface(pathname: string): GitHubSurface {
  if (pathname.includes('/pull/')) return 'pull_request'
  if (pathname.includes('/issues/')) return 'issue'
  if (pathname.includes('/blob/') || pathname.includes('/tree/')) return 'code'
  return 'other'
}

export function parseGitHubRepo(url: string): { owner: string; repo: string; surface: GitHubSurface } | null {
  const parsed = safeUrl(url)
  if (!parsed || !isGitHubHost(parsed.hostname)) {
    return null
  }

  const parts = parsed.pathname.split('/').filter(Boolean)
  if (parts.length < 2) {
    return null
  }

  return {
    owner: parts[0],
    repo: parts[1],
    surface: getGitHubSurface(parsed.pathname)
  }
}
