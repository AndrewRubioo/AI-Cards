import { BLEED, PAGE_H, PAGE_W, SAFE } from './constants'

export type PanelRect = { x:number;y:number;w:number;h:number;safe:number }

export function renderDuplexSide(panels: { draw: (ctx: CanvasRenderingContext2D, rect: PanelRect) => void }[]) {
  const canvas = document.createElement('canvas')
  canvas.width = PAGE_W + BLEED * 2
  canvas.height = PAGE_H + BLEED * 2
  const ctx = canvas.getContext('2d')!
  // background
  ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height)
  const contentX = BLEED, contentY = BLEED, contentW = PAGE_W, contentH = PAGE_H
  const midY = contentY + contentH/2
  const topRect = { x: contentX, y: contentY, w: contentW, h: contentH/2, safe: SAFE }
  const bottomRect = { x: contentX, y: midY, w: contentW, h: contentH/2, safe: SAFE }
  // guides (remove for final if desired)
  ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 2
  ctx.strokeRect(topRect.x, topRect.y, topRect.w, topRect.h)
  ctx.strokeRect(bottomRect.x, bottomRect.y, bottomRect.w, bottomRect.h)
  ctx.setLineDash([12,8])
  ctx.strokeRect(topRect.x+SAFE, topRect.y+SAFE, topRect.w-2*SAFE, topRect.h-2*SAFE)
  ctx.strokeRect(bottomRect.x+SAFE, bottomRect.y+SAFE, bottomRect.w-2*SAFE, bottomRect.h-2*SAFE)
  ctx.setLineDash([])
  if (panels[0]) panels[0].draw(ctx, topRect)
  if (panels[1]) panels[1].draw(ctx, bottomRect)
  return canvas
}

export function wrapTextCenter(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split(' ')
  let line = ''
  let yy = y
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' '
    const testWidth = ctx.measureText(testLine).width
    if (testWidth > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x + maxWidth/2, yy)
      line = words[n] + ' '
      yy += lineHeight
    } else {
      line = testLine
    }
  }
  ctx.fillText(line.trim(), x + maxWidth/2, yy)
}

export async function drawImageCover(canvas: HTMLCanvasElement, target: PanelRect, url: string) {
  await new Promise<void>((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const ctx = canvas.getContext('2d')!
      const area = { x: target.x + target.safe, y: target.y + target.safe, w: target.w - 2*target.safe, h: target.h - 2*target.safe }
      const ir = img.width / img.height, tr = area.w / area.h
      let dw = area.w, dh = area.h, dx = area.x, dy = area.y
      if (ir > tr) { dh = area.h; dw = dh * ir; dx = area.x + (area.w - dw)/2 }
      else { dw = area.w; dh = dw / ir; dy = area.y + (area.h - dh)/2 }
      ctx.drawImage(img, dx, dy, dw, dh)
      resolve()
    }
    img.onerror = reject
    img.src = url
  })
}
