import type { PopupSnapshot } from '../../web/lib/types'

const API_BASE_URL = 'http://localhost:3000'

function formatDuration(durationMs: number): string {
  if (durationMs <= 0) return '0m'
  const minutes = Math.round(durationMs / 60000)
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return hours > 0 ? `${hours}h ${remainder}m` : `${remainder}m`
}

async function readSnapshot(): Promise<PopupSnapshot> {
  const response = await chrome.runtime.sendMessage({ type: 'GET_POPUP_STATE' })
  return response as PopupSnapshot
}

async function generateReport(): Promise<{ success: boolean; error?: string }> {
  const response = await chrome.runtime.sendMessage({ type: 'GENERATE_REPORT' })
  return response as { success: boolean; error?: string }
}

function render(snapshot: PopupSnapshot): void {
  const total = document.getElementById('total')
  const current = document.getElementById('current')
  if (!total || !current) return

  total.textContent = formatDuration(snapshot.totalActiveMs)
  current.textContent = snapshot.currentTitle
    ? `${snapshot.currentTitle} | ${formatDuration(snapshot.currentDurationMs)}`
    : 'No active session'
}

function setStatus(text: string): void {
  const status = document.getElementById('status')
  if (status) {
    status.textContent = text
  }
}

async function main(): Promise<void> {
  render(await readSnapshot())

  const reportButton = document.getElementById('report')
  reportButton?.addEventListener('click', () => {
    const date = new Date().toISOString().slice(0, 10)
    chrome.tabs.create({ url: `${API_BASE_URL}/dashboard?date=${date}` })
  })

  const generateButton = document.getElementById('generate')
  generateButton?.addEventListener('click', async () => {
    setStatus('Generating report...')
    const result = await generateReport()
    setStatus(result.success ? 'Report opened in a new tab.' : result.error ?? 'Report generation failed.')
    render(await readSnapshot())
  })
}

void main()