// Downloadable 1080×1080 PNG of Tab's poster. The on-screen card is the same
// blank, name, and logo; this draws that poster into a file.

import { asset } from './asset.js'
import layout from './graphicLayout.json'
import { fitGraphicMonth, HEBREW_FONT } from './graphicMonth.js'
import { DISPLAY_FONT as DISPLAY, ITALIC_FONT as ITALIC, graphicNameBox, packGraphicWords } from './graphicWords.js'
import { downloadUrl, graphicDownloadName } from './platoonGraphics.js'

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src || typeof Image === 'undefined') {
      resolve(null)
      return
    }
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = src
  })
}

function paintWords(ctx, box, text, { fontFamily, scaleX, upper, capFraction, color }) {
  const packed = packGraphicWords(box, text, { fontFamily, scaleX, upper, capFraction }, ctx)
  if (!packed) return
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `${packed.size}px ${fontFamily}`
  for (const line of packed.lines) {
    ctx.save()
    ctx.translate(packed.cx, line.y)
    ctx.scale(scaleX, 1)
    ctx.fillText(line.text, 0, 0)
    ctx.restore()
  }
}

function paintMonth(ctx, month) {
  const paint = fitGraphicMonth(month)
  if (!paint) return
  ctx.save()
  ctx.font = `700 ${paint.size}px ${HEBREW_FONT}`
  ctx.fillStyle = paint.color
  ctx.direction = 'rtl'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(paint.text, paint.right, paint.baseline)
  ctx.restore()
}

function containLogo(ctx, image, box) {
  const side = ctx.canvas.width
  const bw = box.w * side
  const bh = box.h * side
  const scale = Math.min(bw / image.width, bh / image.height)
  const dw = image.width * scale
  const dh = image.height * scale
  ctx.drawImage(image, box.x * side + (bw - dw) / 2, box.y * side + (bh - dh) / 2, dw, dh)
}

export async function downloadPoster({ school, graphic, month, year }) {
  if (typeof document === 'undefined') return false
  if (document.fonts?.load) {
    await Promise.all([
      document.fonts.load('120px "Bebas Neue"'),
      document.fonts.load('italic 80px "Montserrat ExtraBold Italic"'),
      document.fonts.load(`700 70px ${HEBREW_FONT}`),
    ])
  }
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1080
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  const top = graphic?.kind === 'top10'
  const rank = Math.round(Number(graphic?.rank))
  const background = top
    ? (rank >= 1 && rank <= 10 ? asset(`graphics/top-base-blank-${rank}.jpg`) : null)
    : asset('graphics/perfect-platoon-blank.jpg')
  const photo = await loadImage(background)
  if (photo) ctx.drawImage(photo, 0, 0, 1080, 1080)
  paintMonth(ctx, month)
  const hasLogo = Boolean(school?.logo)
  const schoolName = school?.name || ''
  if (top) {
    const nameOpts = {
      fontFamily: DISPLAY,
      scaleX: layout.displayScaleX,
      upper: true,
      capFraction: layout.top.cap,
    }
    paintWords(ctx, graphicNameBox('top10', schoolName, nameOpts, hasLogo, ctx), schoolName, {
      ...nameOpts,
      color: layout.navy,
    })
  } else {
    paintWords(ctx, layout.platoon.className, graphic?.classLabel || graphic?.className || '', {
      fontFamily: DISPLAY,
      scaleX: layout.displayScaleX,
      upper: true,
      capFraction: layout.platoon.classCap,
      color: layout.navy,
    })
    const nameOpts = {
      fontFamily: ITALIC,
      scaleX: layout.italicScaleX,
      upper: false,
      capFraction: layout.platoon.nameCap,
    }
    paintWords(ctx, graphicNameBox('platoon', schoolName, nameOpts, hasLogo, ctx), schoolName, {
      ...nameOpts,
      color: layout.blue,
    })
  }
  const logo = await loadImage(school?.logo)
  if (logo) containLogo(ctx, logo, top ? layout.top.logo : layout.platoon.logo)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return false
  const url = URL.createObjectURL(blob)
  downloadUrl(url, graphicDownloadName({ ...graphic, month, year }))
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}
