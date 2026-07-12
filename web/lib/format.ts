import { CATEGORY_LABELS } from '@/lib/constants'
import type { Category } from '@/lib/types'

export function formatDuration(durationMs: number): string {
  if (durationMs <= 0) {
    return '0m'
  }

  const totalMinutes = Math.round(durationMs / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  if (hours === 0) {
    return `${minutes}m`
  }

  if (minutes === 0) {
    return `${hours}h`
  }

  return `${hours}h ${minutes}m`
}

export function formatClock(value: string | number | Date): string {
  const date = typeof value === 'string' || typeof value === 'number' ? new Date(value) : value

  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date)
}

export function formatDateLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00`)

  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(parsed)
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`
}

export function categoryLabel(category: Category): string {
  return CATEGORY_LABELS[category]
}

export function toIsoFromDateAndTime(date: string, time: string): string {
  return new Date(`${date}T${time}:00`).toISOString()
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}