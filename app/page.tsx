'use client'

import { useMemo, useState } from 'react'
import { Download, Image as ImageIcon, Wand2, RefreshCw } from 'lucide-react'
import { motion } from 'framer-motion'
import {
  OCCASIONS,
  STYLES,
  PAGE_W,
  PAGE_H,
  SAFE,
  BLEED,
} from '@/lib/constants'
import { FONT_STACK } from '@/lib/fonts'
import {
  renderDuplexSide,
  wrapTextCenter,
  drawImageCover,
} from '@/lib/render'
import { fitsTwoLines } from '@/lib/fit'

export default function Page() {
  const [provider, setProvider] = useState<'pollinations' | 'openai'>('pollinations')
  const [occasion, setOccasion] = useState<typeof OCCASIONS[number]>('Birthday')
  const [templateType, setTemplateType] =
    useState<'front_only' | 'front_inside'>('front_only')
  const [style, setStyle] = useState<typeof STYLES[number]>('Flat vector')
  const [desc, setDesc] = useState('balloons and confetti')
  const [tone, setTone] = useState('sweet')
  const [primary, setPrimary] = useState('Your message here')
  const [secondary, setSecondary] = useState('')
  const [wantsSecondary, setWantsSecondary] = useState(false)

  const [fullBleed, setFullBleed] = useState(true) // 👈 new toggle
  const [seed, setSeed] = useState<number>(() => Date.now()) // 👈 regenerate control

  const [imageUrl, setImageUrl] = useState<string | undefined>()
  const [imgError, setImgError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const primaryFont = `${48}px ${FONT_STACK.primary}`
  const twoLineOk = useMemo(
    () => fitsTwoLines(primary, primaryFont, 1600),
    [primary]
  )

  async function genText() {
    setBusy(true)
    try {
      const r = await fetch('/api/generate-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ occasion, tone, wantsSecondary, desc }),
      })
      const data = await r.json()
      setPrimary(data.primary)
      if (wantsSecondary) setSecondary(data.secondary || '')
    } finally {
      setBusy(false)
    }
  }

  function handleRegenerate() {
    setSeed(Date.now())
    // Simply call genImage again; the backend (Pollinations path) seeds by time,
    // and we also pass a seed below for future compatibility.
    void genImage()
  }

  async function genImage() {
    setBusy(true)
    setImgError(null)

    const descWithHints = `${occasion} card, ${style.toLowerCase()} style, ${desc}, portrait cover composition, centered subject, minimal background`

    const ac = new AbortController()
    const timeout = setTimeout(() => ac.abort(), 30_000)

    try {
      const r = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: ac.signal,
        body: JSON.stringify({
          provider,                 // 👈 use chosen provider
          style,
          description: descWithHints,
          orientation: 'portrait',
          seed,                    // 👈 passed for providers that support it
        }),
      })

      const text = await r.text()
      let data: any = {}
      try { data = text ? JSON.parse(text) : {} } catch { data = {} }

      if (!r.ok) {
        setImgError(data?.error || `Image generation failed (${r.status}). ${text.slice(0,200)}`)
        setImageUrl(undefined)
        return
      }

      const url: string | undefined = data?.url
      if (!url) {
        setImgError('No image URL returned')
        setImageUrl(undefined)
        return
      }

      // Bust cache for Pollinations if needed by appending seed as a fragment (safe for any provider)
      const finalUrl = `${url}${url.includes('#') ? '' : '#'}s=${seed}`
      setImageUrl(finalUrl)
    } catch (e: any) {
      if (e?.name === 'AbortError') setImgError('Image request timed out. Try again.')
      else setImgError(e?.message || 'Network error')
      setImageUrl(undefined)
    } finally {
      clearTimeout(timeout)
      setBusy(false)
    }
  }

  // Local helper (can move to lib/render.ts if you prefer)
  function autoFitFontPx(
    ctx: CanvasRenderingContext2D,
    text: string,
    family: string,
    maxPx: number,
    minPx: number,
    maxWidth: number,
    maxLines: number
  ) {
    let size = maxPx
    while (size >= minPx) {
      ctx.font = `${size}px ${family}`
      const words = text.split(/\s+/)
      let lines = 1
      let line = ''
      for (const w of words) {
        const test = line ? line + ' ' + w : w
        if (ctx.measureText(test).width > maxWidth) {
          lines++
          line = w
          if (lines > maxLines) break
        } else {
          line = test
        }
      }
      if (lines <= maxLines) return size
      size -= 2
    }
    return minPx
  }

  async function exportPdf() {
    setBusy(true)
    try {
      // ---- Common sizes (portrait constants -> landscape swap) ----
      const SHEET_W = PAGE_H + 2 * BLEED  // 11in worth of pixels (landscape width)
      const SHEET_H = PAGE_W + 2 * BLEED  // 8.5in worth of pixels (landscape height)
      const PANEL_W = (SHEET_W - 2 * BLEED) / 2
      const PANEL_H = SHEET_H - 2 * BLEED
  
      function makeLandscapeCanvas() {
        const c = document.createElement('canvas')
        c.width = SHEET_W
        c.height = SHEET_H
        const ctx = c.getContext('2d')!
        // paper background
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, c.width, c.height)
        // fold guide (center line)
        ctx.strokeStyle = '#e2e8f0'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(SHEET_W / 2, BLEED)
        ctx.lineTo(SHEET_W / 2, SHEET_H - BLEED)
        ctx.stroke()
        return c
      }
  
      // ===== OUTSIDE (Back | Front) =====
      const outside = makeLandscapeCanvas()
      {
        const ctx = outside.getContext('2d')!
  
        // LEFT: BACK
        const back = { x: BLEED, y: BLEED, w: PANEL_W, h: PANEL_H, safe: SAFE }
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(back.x, back.y, back.w, back.h)
        // small brand mark
        ctx.fillStyle = '#9aa2b1'
        ctx.font = `14px ${FONT_STACK.secondary}`
        ctx.fillText('Made with AI Card Studio', back.x + back.safe, back.y + back.h - back.safe / 2)
  
        // RIGHT: FRONT (COVER)
        const front = { x: BLEED + PANEL_W, y: BLEED, w: PANEL_W, h: PANEL_H, safe: SAFE }
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(front.x, front.y, front.w, front.h)
  
        if (imageUrl) {
          // Full-bleed vs classic (respect safe)
          const target = fullBleed
            ? { x: front.x, y: front.y, w: front.w, h: front.h, safe: 0 }
            : { x: front.x, y: front.y, w: front.w, h: front.h, safe: front.safe }
          await drawImageCover(outside, target, imageUrl)
  
          if (fullBleed) {
            // Gradient + auto-fit title
            const bandH = Math.floor(front.h * 0.32)
            const bandY = front.y + front.h - bandH
            const grad = ctx.createLinearGradient(0, bandY, 0, bandY + bandH)
            grad.addColorStop(0, 'rgba(0,0,0,0.0)')
            grad.addColorStop(0.35, 'rgba(0,0,0,0.35)')
            grad.addColorStop(1, 'rgba(0,0,0,0.55)')
            ctx.fillStyle = grad
            ctx.fillRect(front.x, bandY, front.w, bandH)
  
            const maxW = front.w - 2 * SAFE
            const size = autoFitFontPx(ctx, primary, FONT_STACK.primary, 84, 34, maxW, 2)
            ctx.font = `${size}px ${FONT_STACK.primary}`
            ctx.fillStyle = '#ffffff'
            ctx.textAlign = 'center'
            ctx.textBaseline = 'bottom'
            ctx.shadowColor = 'rgba(0,0,0,0.45)'
            ctx.shadowBlur = 8
            ctx.shadowOffsetY = 2
            wrapTextCenter(
              ctx,
              primary,
              front.x + SAFE,
              front.y + front.h - Math.floor(bandH * 0.28),
              maxW,
              Math.round(size * 1.2)
            )
            ctx.shadowColor = 'transparent'
            ctx.shadowBlur = 0
            ctx.shadowOffsetY = 0
          } else {
            // Title below image area (classic)
            ctx.fillStyle = '#111'
            ctx.textAlign = 'center'
            ctx.textBaseline = 'alphabetic'
            ctx.font = `48px ${FONT_STACK.primary}`
            ctx.fillText(primary, front.x + front.w / 2, front.y + front.h - SAFE * 0.7)
          }
        } else {
          // Placeholder if no image
          ctx.fillStyle = '#f1f5f9'
          ctx.fillRect(front.x, front.y, front.w, front.h)
          ctx.fillStyle = '#94a3b8'
          ctx.font = `18px ${FONT_STACK.secondary}`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText('Cover image', front.x + front.w / 2, front.y + front.h / 2)
        }
      }
  
      // ===== INSIDE (Left | Right) =====
      const inside = makeLandscapeCanvas()
      {
        const ctx = inside.getContext('2d')!
  
        // LEFT: inside-left (optional graphic)
        const leftIn = { x: BLEED, y: BLEED, w: PANEL_W, h: PANEL_H, safe: SAFE }
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(leftIn.x, leftIn.y, leftIn.w, leftIn.h)
        if (templateType === 'front_inside') {
          ctx.fillStyle = '#cbd5e1'
          ctx.font = `18px ${FONT_STACK.secondary}`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText('(Optional inside-left graphic)', leftIn.x + leftIn.w / 2, leftIn.y + leftIn.h / 2)
        }
  
        // RIGHT: inside-right (message)
        const rightIn = { x: BLEED + PANEL_W, y: BLEED, w: PANEL_W, h: PANEL_H, safe: SAFE }
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(rightIn.x, rightIn.y, rightIn.w, rightIn.h)
        if (templateType === 'front_inside') {
          const maxW = rightIn.w - 2 * rightIn.safe
          ctx.fillStyle = '#111111'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.font = `36px ${FONT_STACK.primary}`
          wrapTextCenter(
            ctx,
            primary,
            rightIn.x + rightIn.safe,
            rightIn.y + rightIn.h / 2 - 20,
            maxW,
            44
          )
          if (wantsSecondary && secondary) {
            ctx.font = `24px ${FONT_STACK.secondary}`
            wrapTextCenter(
              ctx,
              secondary,
              rightIn.x + rightIn.safe,
              rightIn.y + rightIn.h / 2 + 40,
              maxW,
              32
            )
          }
        }
      }
  
      // ---- Export PDF in LANDSCAPE 11×8.5 ----
      const { jsPDF } = await import('jspdf')
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'in', format: [11, 8.5] })
      pdf.addImage(outside.toDataURL('image/png'), 'PNG', 0, 0, 11, 8.5, undefined, 'FAST')
      pdf.addPage([11, 8.5], 'landscape')
      pdf.addImage(inside.toDataURL('image/png'), 'PNG', 0, 0, 11, 8.5, undefined, 'FAST')
      pdf.save('card_landscape_8.5x11.pdf')
    } finally {
      setBusy(false)
    }
  }  

  return (
    <div className="max-w-6xl mx-auto p-6">
      <motion.h1
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-3xl font-semibold"
      >
        AI Card Studio
      </motion.h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-4">
        {/* Sidebar */}
        <div className="lg:col-span-1 space-y-3">
          <Section title="Occasion & Template">
            <Select
              value={occasion}
              onChange={e => setOccasion(e.target.value as any)}
              options={['Birthday', 'Congratulations', 'Thank You']}
            />
            <Select
              value={templateType}
              onChange={e => setTemplateType(e.target.value as any)}
              options={[
                { label: 'Front only', value: 'front_only' },
                { label: 'Front + Inside', value: 'front_inside' },
              ]}
            />
          </Section>

          <Section title="Image Provider">
            <Select
              value={provider}
              onChange={e => setProvider(e.target.value as 'pollinations' | 'openai')}
              options={[
                { label: 'Pollinations (free)', value: 'pollinations' },
                { label: 'OpenAI (paid)', value: 'openai' },
              ]}
            />
          </Section>

          <Section title="Image (Front)">
            <Select
              value={style}
              onChange={e => setStyle(e.target.value as any)}
              options={['Photo-real', 'Watercolor', 'Flat vector', 'Retro print', 'Comic']}
            />
            <Input
              value={desc}
              onChange={e => setDesc(e.target.value)}
              placeholder="Describe the cover image"
            />
            <div className="flex gap-2">
              <Button onClick={genImage} disabled={busy}>
                <ImageIcon className="w-4 h-4 mr-2" />
                Generate Cover
              </Button>
              <Button variant="outline" onClick={handleRegenerate} disabled={busy}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Regenerate
              </Button>
            </div>
            <label className="flex items-center gap-2 text-sm mt-1 select-none">
              <input
                type="checkbox"
                checked={fullBleed}
                onChange={e => setFullBleed(e.target.checked)}
              />
              Full-bleed cover (edge-to-edge image)
            </label>
            {imgError && <p className="text-xs text-red-600 mt-1">{imgError}</p>}
          </Section>

          <Section title="Text">
            <div className="flex gap-2">
              <Input
                value={tone}
                onChange={e => setTone(e.target.value)}
                placeholder="tone (sweet, funny, etc.)"
              />
              <Button
                variant={wantsSecondary ? 'secondary' : 'outline'}
                onClick={() => setWantsSecondary(v => !v)}
              >
                {wantsSecondary ? 'Primary + Secondary' : 'Primary only'}
              </Button>
            </div>
            <Button onClick={genText} disabled={busy}>
              <Wand2 className="w-4 h-4 mr-2" />
              Generate Text
            </Button>
            <Textarea
              value={primary}
              onChange={e => setPrimary(e.target.value)}
              rows={2}
            />
            {wantsSecondary && (
              <Textarea
                value={secondary}
                onChange={e => setSecondary(e.target.value)}
                rows={2}
              />
            )}
            {!twoLineOk && (
              <p className="text-xs text-amber-700">
                Primary looks longer than two lines—shorten it or reduce font size.
              </p>
            )}
          </Section>

          <Section title="Export">
            <Button onClick={exportPdf} disabled={busy}>
              <Download className="w-4 h-4 mr-2" />
              Export Print-Ready PDF
            </Button>
            <p className="text-xs text-slate-500">
              8.5×11in, 300 DPI, ~0.125in bleed, 0.25in safe margin, duplex.
            </p>
          </Section>
        </div>

        {/* Preview */}
        <div className="lg:col-span-2">
          <Section title="Live Preview">
            <div className="bg-white shadow rounded-2xl p-4 inline-block">
              {/* Landscape sheet preview: 8.5x11 cut along the Y-axis */}
              <div className="relative w-[660px] h-[510px] border border-slate-200 rounded-xl overflow-hidden bg-white">
                {/* center fold guide */}
                <div className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-200 pointer-events-none" />

                {/* LEFT HALF — Outside Back */}
                <div className="absolute left-0 top-0 h-full w-1/2 bg-slate-50 flex items-center justify-center text-slate-400 text-xs">
                  Back
                </div>

                {/* RIGHT HALF — Outside Front (cover) */}
                <div className="absolute right-0 top-0 h-full w-1/2 bg-white p-0">
                  {fullBleed ? (
                    <div className="relative w-full h-full">
                      {/* full-bleed image */}
                      <div className="absolute inset-0">
                        {imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={imageUrl} alt="cover" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-slate-100 flex items-center justify-center text-slate-400 text-xs">
                            <ImageIcon className="w-4 h-4 mr-2" />
                            Cover image
                          </div>
                        )}
                      </div>

                      {/* gradient band + title (preview) */}
                      <div
                        className="absolute inset-x-0 bottom-0"
                        style={{
                          height: '32%',
                          background:
                            'linear-gradient(0deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.35) 35%, rgba(0,0,0,0) 100%)',
                        }}
                      />
                      <div className="absolute inset-x-4 bottom-6 text-center">
                        <div className="text-white font-serif text-xl drop-shadow">
                          {primary}
                        </div>
                        {wantsSecondary && secondary && (
                          <div className="text-white/90 text-sm mt-1">{secondary}</div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
                      <div className="w-full h-[70%] bg-slate-100 rounded-md overflow-hidden mb-4 flex items-center justify-center">
                        {imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={imageUrl} alt="cover" className="w-full h-full object-cover" />
                        ) : (
                          <div className="text-slate-400 text-xs flex items-center gap-2">
                            <ImageIcon className="w-4 h-4" />
                            Cover image
                          </div>
                        )}
                      </div>
                      <div className="text-xl font-serif leading-tight">
                        {primary}
                      </div>
                      {wantsSecondary && secondary && (
                        <div className="text-sm text-slate-700 mt-1">{secondary}</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Section>
        </div>
      </div>
    </div>
  )
}

/* ---------- UI Primitives ---------- */

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="bg-white rounded-2xl border p-4 mb-4">
      <h2 className="text-sm uppercase tracking-wider text-slate-500 mb-2">
        {title}
      </h2>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

function Button({
  children,
  onClick,
  disabled,
  variant = 'default',
}: {
  children: React.ReactNode
  onClick?: () => void
  disabled?: boolean
  variant?: 'default' | 'outline' | 'secondary'
}) {
  const base =
    'inline-flex items-center justify-center rounded-xl px-3 py-2 text-sm transition'
  const styles =
    variant === 'outline'
      ? 'border border-slate-300 bg-white hover:bg-slate-50'
      : variant === 'secondary'
      ? 'bg-slate-200 hover:bg-slate-300'
      : 'bg-slate-900 text-white hover:bg-slate-800'

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${styles} disabled:opacity-60`}
    >
      {children}
    </button>
  )
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-xl border border-slate-300 px-3 py-2 text-sm ${
        props.className || ''
      }`}
    />
  )
}

function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`w-full rounded-xl border border-slate-300 px-3 py-2 text-sm ${
        props.className || ''
      }`}
    />
  )
}

function Select({
  value,
  onChange,
  options,
}: {
  value: any
  onChange: any
  options: Array<string | { label: string; value: string }>
}) {
  const opts = (options as Array<any>).map((o: any) =>
    typeof o === 'string' ? { label: o, value: o } : o
  )

  return (
    <select
      value={value}
      onChange={onChange}
      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
    >
      {opts.map((o: any) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}
