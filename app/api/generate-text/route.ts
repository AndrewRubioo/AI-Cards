import { NextRequest, NextResponse } from 'next/server'
import { isPromptSafe } from '@/lib/safety'

export async function POST(req: NextRequest) {
  const { occasion, tone, wantsSecondary, desc } = await req.json()
  const OPENAI_API_KEY = process.env.OPENAI_API_KEY

  const prompt = `${occasion} greeting card. Tone: ${tone}. Context: ${desc}`
  if (!isPromptSafe(prompt)) {
    return NextResponse.json({ error: 'Unsafe prompt' }, { status: 400 })
  }

  if (!OPENAI_API_KEY) {
    const primary = occasion === 'Congratulations' ? 'So proud of you—cheers to what’s next!' : occasion === 'Thank You' ? 'Thanks a ton—you made my day!' : 'Wishing you all the joy today and always!'
    const secondary = wantsSecondary ? (occasion === 'Thank You' ? 'Your kindness means the world.' : 'Here’s to another wonderful chapter.') : ''
    return NextResponse.json({ primary, secondary })
  }

  const system = 'You write ultra‑concise, warm greeting card copy. Keep primary line under ~80 characters (≈ two short lines at 48px on 5.5x8.5in). If asked for a secondary, keep under ~70 characters.'
  const user = `Occasion: ${occasion}\nTone: ${tone}\nContext: ${desc}\nReturn JSON: {"primary":"...","secondary":""}`

  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.6,
      messages: [ { role: 'system', content: system }, { role: 'user', content: user } ],
      response_format: { type: 'json_object' }
    })
  })
  const data = await r.json()
  try {
    const j = JSON.parse(data.choices[0].message.content)
    return NextResponse.json({ primary: j.primary?.slice(0, 120) || '', secondary: wantsSecondary ? (j.secondary?.slice(0, 110) || '') : '' })
  } catch {
    return NextResponse.json({ primary: 'Warm wishes!', secondary: wantsSecondary ? 'With lots of love.' : '' })
  }
}
