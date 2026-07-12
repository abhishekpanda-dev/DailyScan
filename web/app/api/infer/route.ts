import { NextRequest, NextResponse } from 'next/server'
import { logger } from '@/lib/logger'
import { buildDailyReport } from '@/lib/report-service'
import { parseInferRequestBody } from '@/lib/validators'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.json()
    const body = parseInferRequestBody(rawBody)
    const report = await buildDailyReport(body)
    return NextResponse.json({ success: true, data: report })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    logger.error('[/api/infer]', { error: message })
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}
