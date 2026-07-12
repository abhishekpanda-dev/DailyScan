export type Category = 'building' | 'learning' | 'solving' | 'distraction' | 'break'
export type Difficulty = 'easy' | 'medium' | 'hard'
export type GitHubSurface = 'code' | 'pull_request' | 'issue' | 'other'
export type AiProvider = 'claude' | 'chatgpt' | 'gemini' | 'v0'

export interface YouTubeMetadata {
  type: 'youtube'
  videoTitle: string
  channelName: string | null
  durationSeconds: number | null
  watchedSeconds: number
}

export interface LeetCodeMetadata {
  type: 'leetcode'
  problemSlug: string
  problemNumber: number | null
  problemTitle: string
  difficulty: Difficulty | null
  passed: boolean
  attempts: number
}

export interface AiToolMetadata {
  type: 'ai_tool'
  provider: AiProvider
  context: string | null
}

export interface GitHubMetadata {
  type: 'github'
  owner: string
  repo: string
  surface: GitHubSurface
}

export interface SearchMetadata {
  type: 'google_search'
  query: string
}

export type SiteMetadata =
  | YouTubeMetadata
  | LeetCodeMetadata
  | AiToolMetadata
  | GitHubMetadata
  | SearchMetadata

export interface RawEvent {
  id: string
  url: string
  title: string
  startedAt: number
  endedAt: number
  duration_ms: number
  active_ms: number
  passive_ms: number
  eventType: 'tab_visit'
  metadata?: SiteMetadata | null
}

export interface Session {
  id: string
  date: string
  title: string
  category: Category
  startedAt: string
  endedAt: string
  duration_ms: number
  active_ms: number
  passive_ms: number
  domain: string
  isDeepFocus: boolean
  detail: string | null
}

export interface YouTubeWatch {
  id: string
  date: string
  videoTitle: string
  channelName: string | null
  durationSeconds: number | null
  watchedSeconds: number
  percentWatched: number | null
  watchedAt: string
}

export interface LeetCodeSolve {
  id: string
  date: string
  problemSlug: string
  problemNumber: number | null
  problemTitle: string
  difficulty: Difficulty | null
  timeSpentMs: number
  attempts: number
  passed: boolean
  solvedAt: string
}

export interface SearchQuery {
  id: string
  date: string
  query: string
  searchedAt: string
}

export interface AiToolUsage {
  provider: AiProvider
  openMs: number
  activeMs: number
  visits: number
}

export interface DomainVisit {
  domain: string
  openMs: number
  activeMs: number
}

export interface GitHubRepoVisit {
  id: string
  date: string
  owner: string
  repo: string
  openMs: number
  activeMs: number
  visits: number
  surfaces: GitHubSurface[]
  lastVisitedAt: string
}

export interface DailyReport {
  id: string
  date: string
  summary: string
  headline: string
  focusScore: number
  totalActiveMs: number
  totalOpenMs: number
  deepFocusMs: number
  distractionMs: number
  categoryBreakdown: Record<Category, number>
  streakDays: number
  sessions: Session[]
  youtubeWatches: YouTubeWatch[]
  leetcodeSolves: LeetCodeSolve[]
  searches: SearchQuery[]
  aiToolUsage: AiToolUsage[]
  topDomains: DomainVisit[]
  githubRepos: GitHubRepoVisit[]
}

export interface InferenceResult {
  sessions: Array<{
    title: string
    category: Category
    startedAt: string
    duration_minutes: number
    detail: string
  }>
  summary: string
  headline: string
  focus_score: number
}

export interface InferRequestBody {
  date: string
  events: RawEvent[]
}

export interface ApiSuccess<T> {
  success: true
  data: T
}

export interface ApiError {
  success: false
  error: string
}

export interface PopupSnapshot {
  currentTitle: string | null
  currentDurationMs: number
  totalActiveMs: number
}
