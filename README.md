# DailyScan

DailyScan is a personal developer activity tracker made of a Chrome extension and a Next.js dashboard. It records browser sessions locally, enriches visits for a few developer-heavy sites, sends one batched request to Claude to infer the story of the day, and opens a polished dashboard without a database, login flow, or server-side persistence.

## What it does right now

- Tracks active browser sessions with open time and active time.
- Stores raw events locally in `chrome.storage.local`, keyed by date.
- Detects and enriches visits for:
  - YouTube watches
  - LeetCode problem-solving sessions
  - Google search queries
  - AI tool usage (`Claude`, `ChatGPT`, `Gemini`, `v0`)
  - GitHub repository activity and surfaces
- Finalizes the current session from the extension popup or daily rollover alarm.
- Sends the full day's event bundle to `POST /api/infer` in one request.
- Uses Claude `claude-sonnet-4-6` with defensive fallback grouping when `ANTHROPIC_API_KEY` is missing or inference fails.
- Opens a dashboard tab that reads the generated report from browser `sessionStorage`.

## Dashboard features

- Daily headline and AI summary
- Focus score and active/open time stats
- Deep-focus and distraction totals
- Session timeline grouped into meaningful work blocks
- Category breakdown across building, learning, solving, distraction, and break
- YouTube watch history
- LeetCode solve summary
- GitHub repository activity
- Google search history panel
- AI tools usage panel
- Top domains panel
- Shareable report card

## Tech stack

- `web/`: Next.js 14 App Router, React 18, TypeScript, Tailwind CSS
- `extension/`: Chrome Extension Manifest V3, TypeScript, Vite, CRXJS
- AI: Anthropic Claude via `@anthropic-ai/sdk`
- Storage: `chrome.storage.local` only

## Project structure

```text
Daily-scanner/
|-- extension/
|   |-- background.ts
|   |-- content.ts
|   |-- manifest.json
|   |-- popup/
|   `-- utils/
|-- web/
|   |-- app/
|   |-- components/
|   |-- lib/
|   `-- .env.example
|-- AGENTS.md
`-- README.md
```

## Local setup

1. Install web dependencies:

```bash
cd web
npm install
```

2. Install extension dependencies:

```bash
cd extension
npm install
```

3. Create the local env file from the example:

```bash
cd web
copy .env.example .env.local
```

4. Set your Anthropic key in `web/.env.local`:

```bash
ANTHROPIC_API_KEY=your_anthropic_api_key_here
```

5. Start the web app:

```bash
cd web
npm run dev
```

6. Build the extension:

```bash
cd extension
npm run build
```

7. Load `extension/dist` as an unpacked extension in Chrome.

## How the flow works

1. The content script gathers site-specific context from supported pages.
2. The background worker tracks tab activity, idle state, window focus changes, and daily rollover.
3. Clicking `Generate report` finalizes the current session and posts that day's events to the web app.
4. The API route validates the payload, builds the daily report, and calls Claude once for grouped session inference.
5. The extension opens `/dashboard?date=YYYY-MM-DD` and writes the report into browser `sessionStorage` for that tab.

## Security and secrets

- API keys are not committed.
- `.env` files are gitignored.
- The only required secret is `ANTHROPIC_API_KEY`.
- Use `web/.env.local` locally and keep it out of version control.
- `web/.env.example` is included as a safe placeholder template.

## Commands

### Web app

```bash
cd web
npm run dev
npm run build
npm run type-check
```

### Extension

```bash
cd extension
npm run build
npm run watch
```

## Current limitations

- No database
- No user accounts
- No cross-device sync
- No saved server-side report history
- Local development assumes the web app runs at `http://localhost:3000`
