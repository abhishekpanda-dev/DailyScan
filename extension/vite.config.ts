import { readFileSync } from 'node:fs'
import { crx } from '@crxjs/vite-plugin'
import { defineConfig } from 'vite'

const manifest = JSON.parse(
  readFileSync(new URL('./manifest.json', import.meta.url), 'utf8')
) as chrome.runtime.ManifestV3

export default defineConfig({
  plugins: [crx({ manifest })],
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
})