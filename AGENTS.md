# DevLog - AGENTS.md

This file is the source of truth for how this project is built. Read it fully before touching any file.

---

## What this project is

**DevLog** is a Chrome extension plus a Next.js web app that tracks a developer's daily browser activity, uses the Claude API to infer what they were actually doing, and generates a beautiful daily report with a shareable card.

This project is **stateless and personal-only**.

Two parts:
- `extension/` - Chrome Extension (Manifest V3), runs in the browser, collects raw events locally
- `web/` - Next.js 14 App Router app, receives raw events, runs Claude inference, and renders the report UI

---

## Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 14 App Router, TypeScript, Tailwind CSS |
| Backend | Next.js API routes (no separate server) |
| Storage | `chrome.storage.local` in the extension only |
| AI | Claude API - model `claude-sonnet-4-6` |
| Deploy | Vercel (web), Chrome Web Store (extension) |
| Package manager | npm |

---

## Absolute rules - never break these

- **No `any` types.** Ever. Use `unknown` and narrow it.
- **No `console.log` in production code.** Use `logger` or remove the log before committing.
- **Server components by default.** Only add `'use client'` when browser APIs or interactivity are required.
- **No inline styles.** Tailwind classes only, except for truly dynamic values.
- **Never commit `.env` files.** Use `web/.env.local` for local secrets.
- **`ANTHROPIC_API_KEY` is the only environment variable.** Do not add database, auth, or API base URL env vars.
- **All Claude API calls go through `web/lib/claude.ts`.** Never call the Anthropic SDK directly from a route or component.
- **No database, no auth, no persistence on the server.** API routes return report data only.
- **The dashboard must load directly.** No login wall, middleware, or auth checks.

---

## Stateless architecture rules

- The extension is the only place that stores raw activity during the day.
- Raw events live in `chrome.storage.local`, keyed by date.
- Clicking `Generate report` sends the full daily payload directly to `POST /api/infer`.
- `/api/infer` returns a complete `DailyReport` object in the response.
- The report is not saved to a database or user account.
- The dashboard reads the generated report from ephemeral browser state for that tab or session.
- Do not introduce cookies, sessions, user IDs, JWTs, or server-side caches that pretend to be persistence.

---

## Design system

### Colors (use exact hex values)

```text
Background page:   #0A0A0A
Background card:   #111111
Background hover:  #1A1A1A
Border:            #1F1F1F
Border subtle:     #171717

Text primary:      #F5F5F5
Text secondary:    #A3A3A3
Text muted:        #525252

Accent blue:       #2563EB
Accent blue muted: #1D4ED8

Category - building:    #2563EB
Category - learning:    #059669
Category - solving:     #7C3AED
Category - distraction: #D97706
Category - break:       #6B7280

Difficulty - easy:   #059669
Difficulty - medium: #D97706
Difficulty - hard:   #DC2626
```

### Typography

```text
UI font:    Inter (system fallback: -apple-system, sans-serif)
Mono font:  JetBrains Mono (times, numbers, problem IDs, durations)
```

Apply mono font to: all duration values, timestamps, problem numbers, and stat numbers.

### Component style rules

- Cards: `bg-[#111111] border border-[#1F1F1F] rounded-lg`
- No box shadows except `ring-1 ring-[#1F1F1F]` for focus
- No gradients
- No `rounded-full` on cards - use `rounded-lg` or `rounded-md`
- Pills and tags: muted background version of the category color, `rounded-full px-2 py-0.5 text-xs`
- Buttons: primary uses `bg-[#2563EB] text-white`, secondary uses `bg-[#111111] border border-[#1F1F1F]`

---

## Project structure

```text
devlog/
|-- extension/
|   |-- manifest.json
|   |-- background.ts
|   |-- content.ts
|   |-- popup/
|   |   |-- popup.html
|   |   `-- popup.ts
|   `-- utils/
|       |-- storage.ts
|       `-- sites.ts
|-- web/
|   |-- app/
|   |   |-- layout.tsx
|   |   |-- page.tsx
|   |   |-- dashboard/
|   |   |   `-- page.tsx
|   |   `-- api/
|   |       `-- infer/
|   |           `-- route.ts
|   |-- components/
|   |   |-- layout/
|   |   |   `-- Topbar.tsx
|   |   |-- report/
|   |   |   |-- AISummary.tsx
|   |   |   |-- FocusBreakdown.tsx
|   |   |   |-- LeetcodeColumn.tsx
|   |   |   |-- StatsRow.tsx
|   |   |   |-- StreakTracker.tsx
|   |   |   |-- Timeline.tsx
|   |   |   `-- YoutubeColumn.tsx
|   |   `-- share/
|   |       `-- ShareCard.tsx
|   |-- lib/
|   |   |-- claude.ts
|   |   |-- report-service.ts
|   |   |-- report-utils.ts
|   |   |-- types.ts
|   |   `-- validators.ts
|   `-- .env.local
`-- README.md
```

---

## TypeScript types

Define shared types in `web/lib/types.ts` and import them everywhere.

```typescript
export type Category = 'building' | 'learning' | 'solving' | 'distraction' | 'break'
export type Difficulty = 'easy' | 'medium' | 'hard'

export interface RawEvent {
  id: string
  url: string
  title: string
  startedAt: number
  endedAt: number
  duration_ms: number
  eventType: 'tab_visit'
  metadata?: YouTubeMetadata | LeetCodeMetadata | null
}

export interface YouTubeMetadata {
  type: 'youtube'
  videoTitle: string
  channelName: string
  durationSeconds: number
  percentWatched: number
}

export interface LeetCodeMetadata {
  type: 'leetcode'
  problemNumber: number
  problemTitle: string
  difficulty: Difficulty
  passed: boolean
  attempts: number
}

export interface Session {
  id: string
  date: string
  title: string
  category: Category
  startedAt: string
  endedAt: string
  duration_ms: number
  detail: string | null
}

export interface YouTubeWatch {
  id: string
  date: string
  videoTitle: string
  channelName: string | null
  durationSeconds: number | null
  percentWatched: number | null
  watchedAt: string
  inferredTopic: string | null
}

export interface LeetCodeSolve {
  id: string
  date: string
  problemNumber: number
  problemTitle: string
  difficulty: Difficulty
  timeSpentMs: number | null
  attempts: number
  passed: boolean
  solvedAt: string
}

export interface DailyReport {
  id: string
  date: string
  summary: string
  headline: string
  totalActiveMs: number
  deepFocusMs: number
  distractionMs: number
  categoryBreakdown: Record<Category, number>
  streakDays: number
  sessions: Session[]
  youtubeWatches: YouTubeWatch[]
  leetcodeSolves: LeetCodeSolve[]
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
  youtube_topics: string[]
  focus_score: number
}

export interface InferRequestBody {
  date: string
  events: RawEvent[]
  youtubeWatches: YouTubeWatch[]
  leetcodeSolves: LeetCodeSolve[]
}

export interface PopupSnapshot {
  currentTitle: string | null
  currentDurationMs: number
  totalActiveMs: number
}
```

---

## Claude API rules

- Always use model `claude-sonnet-4-6`
- Always set `max_tokens: 2048` for the daily inference call
- Inference is batched once per generated report - never per page visit
- The inference prompt lives in `web/lib/claude.ts` - do not duplicate it in routes
- Always parse Claude JSON defensively with a fallback path
- Never expose `ANTHROPIC_API_KEY` to the client

---

## API route pattern

All API routes should follow this shape:

```typescript
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    // validate body shape here
    // do the work
    return NextResponse.json({ success: true, data: result })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
```

For this project, `POST /api/infer` is the main route and returns the full report without saving anything.

---

## Chrome extension rules

- Manifest V3 only - no Manifest V2 patterns
- All persistent storage uses `chrome.storage.local`
- Events are keyed by date: `events_2026-06-19` -> `RawEvent[]`
- The background service worker must be bundled with Vite and CRXJS
- Content scripts communicate with background through `chrome.runtime.sendMessage`
- The daily alarm at `23:50` can finalize the active session, but it does not sync to a server automatically
- The popup is the user action that triggers report generation
- Do not add auth tokens, cookies, JWT storage, or account state to the extension
- Because `ANTHROPIC_API_KEY` is the only env var, keep the local web app base URL in code unless the architecture intentionally changes

---

## Data flow

```text
Browser activity
  -> content.ts enriches YouTube and LeetCode pages
  -> background.ts records RawEvent items to chrome.storage.local

User clicks Generate report in popup
  -> popup.ts sends a runtime message to background.ts
  -> background.ts finalizes the active tab session
  -> background.ts POSTs the day's payload to /api/infer

/api/infer
  -> validates the body
  -> calls Claude once with the full day
  -> maps inference output into DailyReport
  -> returns the report JSON

Dashboard page
  -> opens with ?date=YYYY-MM-DD
  -> reads the generated report from browser session storage
  -> renders StatsRow, Timeline, YoutubeColumn, LeetcodeColumn, AISummary, and ShareCard
```

---

## Build order

Follow this sequence when rebuilding or extending the scaffold:

1. `web/lib/types.ts`
2. `web/lib/claude.ts`
3. `web/lib/report-utils.ts`
4. `web/lib/report-service.ts`
5. `web/app/api/infer/route.ts`
6. `web/components/report/*`
7. `web/components/share/ShareCard.tsx`
8. `web/app/dashboard/page.tsx`
9. `web/app/page.tsx`
10. `extension/utils/storage.ts`
11. `extension/utils/sites.ts`
12. `extension/background.ts`
13. `extension/content.ts`
14. `extension/popup/*`

---

## Commands

```bash
# Web app
cd web
npm install
npm run dev
npm run build
npm run type-check

# Extension
cd extension
npm install
npm run build
npm run watch
```

---

## Environment variables

```bash
# web/.env.local
ANTHROPIC_API_KEY=
```

No other env vars are allowed in this project unless this file is updated first.

---

## What not to build

- No database
- No user accounts or sign-in
- No server-side persistence
- No automatic background sync to a backend
- No mobile app
- No team or shared reports
- No social feed or following
- No payments
- No browser history import
