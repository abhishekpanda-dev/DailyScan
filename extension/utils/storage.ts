import type { PopupSnapshot, RawEvent } from '../../web/lib/types'

const POPUP_SNAPSHOT_KEY = 'popup_snapshot'

function eventsKey(date: string): string {
  return `events_${date}`
}

async function readLocalArray<T>(key: string): Promise<T[]> {
  const result = await chrome.storage.local.get(key)
  const value = result[key]
  return Array.isArray(value) ? (value as T[]) : []
}

async function writeLocalArray<T>(key: string, value: T[]): Promise<void> {
  await chrome.storage.local.set({ [key]: value })
}

export async function readRawEvents(date: string): Promise<RawEvent[]> {
  return readLocalArray<RawEvent>(eventsKey(date))
}

export async function appendRawEvent(date: string, event: RawEvent): Promise<void> {
  const existing = await readRawEvents(date)
  existing.push(event)
  await writeLocalArray(eventsKey(date), existing)
}

export async function readDailySyncBundle(date: string): Promise<{ events: RawEvent[] }> {
  return {
    events: await readRawEvents(date)
  }
}

export async function storePopupSnapshot(snapshot: PopupSnapshot): Promise<void> {
  await chrome.storage.local.set({ [POPUP_SNAPSHOT_KEY]: snapshot })
}

export async function readPopupSnapshot(): Promise<PopupSnapshot> {
  const result = await chrome.storage.local.get(POPUP_SNAPSHOT_KEY)
  const value = result[POPUP_SNAPSHOT_KEY]
  if (typeof value === 'object' && value !== null) {
    return value as PopupSnapshot
  }

  return {
    currentTitle: null,
    currentDurationMs: 0,
    totalActiveMs: 0
  }
}