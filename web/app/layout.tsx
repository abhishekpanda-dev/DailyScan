import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'DevLog',
  description: 'Track what you actually did today.'
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="bg-page font-sans text-primary antialiased">{children}</body>
    </html>
  )
}