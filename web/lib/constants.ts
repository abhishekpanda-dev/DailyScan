import type { AiProvider, Category, Difficulty } from '@/lib/types'

export const CATEGORY_LABELS: Record<Category, string> = {
  building: 'Building',
  learning: 'Learning',
  solving: 'Solving',
  distraction: 'Distraction',
  break: 'Break'
}

export const CATEGORY_COLORS: Record<Category, string> = {
  building: '#2563EB',
  learning: '#059669',
  solving: '#7C3AED',
  distraction: '#D97706',
  break: '#6B7280'
}

export const CATEGORY_BADGE_CLASSES: Record<Category, string> = {
  building: 'bg-[#2563EB]/15 text-[#2563EB]',
  learning: 'bg-[#059669]/15 text-[#059669]',
  solving: 'bg-[#7C3AED]/15 text-[#7C3AED]',
  distraction: 'bg-[#D97706]/15 text-[#D97706]',
  break: 'bg-[#6B7280]/15 text-[#6B7280]'
}

export const CATEGORY_DOT_CLASSES: Record<Category, string> = {
  building: 'bg-[#2563EB]',
  learning: 'bg-[#059669]',
  solving: 'bg-[#7C3AED]',
  distraction: 'bg-[#D97706]',
  break: 'bg-[#6B7280]'
}

export const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  easy: '#059669',
  medium: '#D97706',
  hard: '#DC2626'
}

export const DIFFICULTY_BADGE_CLASSES: Record<Difficulty, string> = {
  easy: 'bg-[#059669]/15 text-[#059669]',
  medium: 'bg-[#D97706]/15 text-[#D97706]',
  hard: 'bg-[#DC2626]/15 text-[#DC2626]'
}

export const AI_PROVIDER_LABELS: Record<AiProvider, string> = {
  claude: 'Claude',
  chatgpt: 'ChatGPT',
  gemini: 'Gemini',
  v0: 'v0'
}

export const AI_PROVIDER_BADGE_CLASSES: Record<AiProvider, string> = {
  claude: 'bg-[#2563EB]/15 text-[#2563EB]',
  chatgpt: 'bg-[#059669]/15 text-[#059669]',
  gemini: 'bg-[#D97706]/15 text-[#D97706]',
  v0: 'bg-[#7C3AED]/15 text-[#7C3AED]'
}

export const CATEGORY_ORDER: Category[] = [
  'building',
  'learning',
  'solving',
  'distraction',
  'break'
]

export const EMPTY_CATEGORY_BREAKDOWN: Record<Category, number> = {
  building: 0,
  learning: 0,
  solving: 0,
  distraction: 0,
  break: 0
}

export const AI_TOOL_HOSTS = new Set(['claude.ai', 'chat.openai.com', 'gemini.google.com', 'v0.dev'])
export const GOOGLE_HOSTS = new Set(['google.com', 'www.google.com'])
export const YOUTUBE_HOSTS = new Set(['www.youtube.com', 'youtube.com', 'm.youtube.com'])
export const LEETCODE_HOSTS = new Set(['leetcode.com', 'www.leetcode.com'])
export const GITHUB_HOSTS = new Set(['github.com', 'www.github.com'])

export const DISTRACTION_HOST_SNIPPETS = [
  'reddit.com',
  'twitter.com',
  'x.com',
  'instagram.com',
  'facebook.com',
  'tiktok.com',
  'netflix.com',
  'youtube.com',
  'm.youtube.com'
]

export const LEARNING_TITLE_KEYWORDS = [
  'algorithm',
  'api',
  'build',
  'claude',
  'code',
  'coding',
  'data structure',
  'debug',
  'design',
  'developer',
  'development',
  'docs',
  'dsa',
  'engineering',
  'interview',
  'javascript',
  'leetcode',
  'next.js',
  'openai',
  'programming',
  'python',
  'react',
  'software',
  'system design',
  'typescript',
  'tutorial',
  'web dev'
]