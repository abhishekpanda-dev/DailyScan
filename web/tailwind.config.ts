import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        page: '#0A0A0A',
        card: '#111111',
        hover: '#1A1A1A',
        border: '#1F1F1F',
        subtle: '#171717',
        primary: '#F5F5F5',
        secondary: '#A3A3A3',
        muted: '#525252',
        accent: '#2563EB'
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace']
      }
    }
  },
  plugins: []
}

export default config