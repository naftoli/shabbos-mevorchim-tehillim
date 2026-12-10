// The Hebrew month painted into the poster header. The blank keeps
// "שבת מברכים" and this fills in the month that was removed from the art.
// Names come from MONTH_HEB, including Adar I / Adar II.

import layout from './graphicLayout.json' with { type: 'json' }
import { MONTH_HEB } from '../data/ladders.js'
import { normalizeCampaignMonth } from './platoonGrade.js'

export const HEBREW_FONT = '"FbTkuma"'

let scratch = null
function measureWidth(text, size) {
  if (typeof document === 'undefined') return null
  if (!scratch) scratch = document.createElement('canvas').getContext('2d')
  if (!scratch) return null
  scratch.font = `700 ${size}px ${HEBREW_FONT}`
  scratch.direction = 'rtl'
  return scratch.measureText(text).width
}

/** Where to draw the month on the 1080 square, or null when the month is unknown. */
export function fitGraphicMonth(month) {
  const text = MONTH_HEB[normalizeCampaignMonth(month)] || ''
  if (!text) return null
  const spot = layout.month
  let size = spot.size
  const width = measureWidth(text, size)
  const maxWidth = spot.right - spot.minLeft
  if (width && width > maxWidth) size *= maxWidth / width
  return {
    text,
    size,
    right: spot.right,
    baseline: spot.baseline,
    color: layout.blue,
  }
}
