// One place that decides where the words on Tab's posters go, so the card on
// screen and the downloaded PNG always match. Everything is measured on the
// 1080-pixel square and lines are placed by their baseline, so the picture
// never depends on the browser's line height or on how wide the card is.

import layout from './graphicLayout.json' with { type: 'json' }
import { fitGraphicSize } from './graphicFit.js'

export const GRAPHIC_SIDE = 1080
export const DISPLAY_FONT = '"Bebas Neue", Impact, sans-serif'
export const ITALIC_FONT = '"Montserrat ExtraBold Italic", Georgia, serif'

let scratch = null
function measuringContext() {
  if (scratch) return scratch
  if (typeof document === 'undefined') return null
  scratch = document.createElement('canvas').getContext('2d')
  return scratch
}

/**
 * Fit text into a fractional box on the 1080 square.
 * Returns { size, scaleX, lines: [{ text, y }], cx } or null when there is nothing to draw.
 * y is the baseline of each line. cx is the horizontal centre of the box.
 */
export function packGraphicWords(box, text, { fontFamily, scaleX, upper, capFraction }, ctx = measuringContext()) {
  const side = GRAPHIC_SIDE
  const shown = upper ? String(text || '').toUpperCase() : String(text || '')
  const words = shown.split(/\s+/).filter(Boolean)
  if (!words.length) return null
  const maxWidth = box.w * side
  const maxHeight = box.h * side
  const capAt = (size) => {
    if (!ctx) return size * 0.72
    ctx.font = `${size}px ${fontFamily}`
    const metrics = ctx.measureText('H')
    return (metrics.actualBoundingBoxAscent || 0) + (metrics.actualBoundingBoxDescent || 0) || size * 0.72
  }
  const widthAt = (size, line) => {
    if (!ctx) return line.length * size * 0.5 * scaleX
    ctx.font = `${size}px ${fontFamily}`
    return ctx.measureText(line).width * scaleX
  }
  const probe = capAt(100)
  const packed = fitGraphicSize({
    words,
    maxWidth,
    maxHeight,
    maxSize: probe > 0 ? (capFraction * side * 100) / probe : capFraction * side,
    minSize: 8,
    measure: widthAt,
    capHeight: capAt,
    linePitch: (size) => capAt(size) * layout.linePitch,
  })
  if (!packed.lines.length) return null
  const cap = capAt(packed.size)
  const step = cap * layout.linePitch
  const block = (packed.lines.length - 1) * step + cap
  const first = box.y * side + Math.max(0, (maxHeight - block) / 2) + cap
  return {
    size: packed.size,
    scaleX,
    cx: (box.x + box.w / 2) * side,
    lines: packed.lines.map((line, index) => ({ text: line, y: first + index * step })),
  }
}

// The name sits in the wide upper box when a school logo is pasted underneath.
// With no logo, the name is a narrower column centered on the badge. A Perfect
// Platoon name that still fits under the class label keeps that shorter box;
// a long name uses the column so it can wrap and shrink instead of spreading wide.
export function graphicNameBox(kind, text, opts, hasLogo = false, ctx) {
  const group = kind === 'top10' ? layout.top : layout.platoon
  if (hasLogo || !group.nameColumn) return group.name
  if (kind === 'top10') return group.nameColumn
  const fitted = packGraphicWords(group.name, text, opts, ctx)
  if (fitted && fitted.lines.length >= 4) return group.nameColumn
  return group.name
}
