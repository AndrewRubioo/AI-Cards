export function fitsTwoLines(text: string, font: string, maxWidthPx: number) {
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
  const ctx = canvas?.getContext('2d')
  if (!ctx) return true
  ctx.font = font
  const words = text.split(/\s+/)
  let line = ''
  let lines = 1
  for (const w of words) {
    const test = line ? line + ' ' + w : w
    const width = ctx.measureText(test).width
    if (width > maxWidthPx) { lines += 1; line = w; if (lines > 2) return false } else { line = test }
  }
  return true
}
