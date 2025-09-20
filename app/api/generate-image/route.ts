// app/api/generate-image/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { isPromptSafe } from '@/lib/safety'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const {
    provider = 'pollinations',               // 👈 default to free provider
    style = 'Flat vector',
    description = '',
    orientation = 'portrait',                // 'portrait' | 'landscape'
  } = body || {}

  const size = orientation === 'landscape' ? { w: 1536, h: 1024 } : { w: 1024, h: 1536 }
  const prompt = `${description}. Style: ${style}. Portrait cover composition, centered subject, minimal background.`

  if (!isPromptSafe(prompt)) {
    return NextResponse.json({ error: 'Unsafe prompt' }, { status: 400 })
  }

  // -----------------------------
  // Provider: Pollinations (FREE)
  // -----------------------------
  if (provider === 'pollinations') {
    // Pollinations serves an image directly from the URL. No API key.
    // Width/height params are best-effort; if ignored by the service,
    // you'll still get an image back.
    const url =
      `https://image.pollinations.ai/prompt/` +
      `${encodeURIComponent(prompt)}?width=${size.w}&height=${size.h}&seed=${Date.now()}`
    return NextResponse.json({ url })
  }

  // -----------------------------
  // Provider: OpenAI (paid)
  // -----------------------------
  const OPENAI_API_KEY = process.env.OPENAI_API_KEY
  if (!OPENAI_API_KEY) {
    return NextResponse.json(
      { error: 'OPENAI_API_KEY not set and provider is not pollinations.' },
      { status: 400 }
    )
  }

  try {
    const r = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-image-1',
        prompt,
        size: `${size.w}x${size.h}`,
        n: 1,
      }),
    })

    const text = await r.text()
    if (!r.ok) {
      return NextResponse.json({ error: `OpenAI error (${r.status}): ${text}` }, { status: r.status })
    }

    let data: any
    try { data = JSON.parse(text) } catch {
      return NextResponse.json({ error: `Unexpected response from OpenAI: ${text.slice(0,300)}...` }, { status: 500 })
    }

    const url: string | undefined = data?.data?.[0]?.url
    const b64: string | undefined = data?.data?.[0]?.b64_json
    if (url) return NextResponse.json({ url })
    if (b64) return NextResponse.json({ url: `data:image/png;base64,${b64}` })

    return NextResponse.json({ error: 'Image generation returned no URL or base64 data' }, { status: 500 })
  } catch (e: any) {
    return NextResponse.json({ error: `Request failed: ${e?.message || String(e)}` }, { status: 500 })
  }
}
