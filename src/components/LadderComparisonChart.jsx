import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { asset } from '@/lib/asset.js'
import { QUOTA } from '@/data/ladders.js'
import { LADDER_CHART, LADDER_CHART_GRADE_BANDS, ladderChartSlices, ladderKeyScroll, sliceStyle } from '@/lib/ladderChart.js'
import { lookup } from '@/lib/i18n.js'
import { useLanguage } from '@/context/LanguageContext.jsx'
import { translatePage } from '@/services/api.js'

const ALT = 'Shabbos Mevorchim Tehillim ladders for Tishrei. Each ladder’s rungs line up with the grades fixed on the left, 12th grade at the top through Pre-1A at the bottom.'

const INK = '#12183a'
const H = LADDER_CHART.height

// Source pixels of each ladder column in design/how/ladders.webp.
// Footer color is the ink of that ladder's "Train by" line.
const LADDER_COLUMNS = [
  { ladder: 12, x: 127, w: 250, train: '#9b9b9d' },
  { ladder: 11, x: 388, w: 237, train: '#c22734' },
  { ladder: 10, x: 638, w: 233, train: '#e2642d' },
  { ladder: 9, x: 881, w: 227, train: '#e39b32' },
  { ladder: 8, x: 1116, w: 217, train: '#0a9851' },
  { ladder: 7, x: 1343, w: 215, train: '#38458e' },
  { ladder: 6, x: 1569, w: 204, train: '#62448d' },
  { ladder: 5, x: 1784, w: 202, train: '#8e6346' },
]

const GRADE_ENGLISH = {
  12: '12th grade',
  11: '11th grade',
  10: '10th grade',
  9: '9th grade',
  8: '8th grade',
  7: '7th grade',
  6: '6th grade',
  5: '5th grade',
  4: '4th grade',
  3: '3rd grade',
  2: '2nd grade',
  1: '1st grade',
  pre1a: 'Pre 1A',
}

function chartStrings() {
  const strings = [
    ...LADDER_CHART_GRADE_BANDS.map((band) => GRADE_ENGLISH[band.grade]),
    'Kapitelach',
    'Minutes',
    ...LADDER_COLUMNS.map((col) => `Train by ${col.ladder}${ordinalSuffix(col.ladder)}`),
  ]
  const minutes = new Set()
  for (const col of LADDER_COLUMNS) {
    for (const band of LADDER_CHART_GRADE_BANDS) {
      const cell = QUOTA[band.grade]?.Tishrei?.[String(col.ladder)]
      if (cell) minutes.add(`${cell.m} Min`)
    }
  }
  return [...strings, ...minutes]
}

const STRINGS = chartStrings()

function ordinalSuffix(n) {
  const v = n % 100
  if (v >= 11 && v <= 13) return 'th'
  switch (n % 10) {
    case 1: return 'st'
    case 2: return 'nd'
    case 3: return 'rd'
    default: return 'th'
  }
}

function pxBox(x, y, w, h, originX, sliceW) {
  return {
    left: `${((x - originX) / sliceW) * 100}%`,
    top: `${(y / H) * 100}%`,
    width: `${(w / sliceW) * 100}%`,
    height: `${(h / H) * 100}%`,
  }
}

function em(sourcePx) {
  return `calc(var(--ladder-chart-h) * ${sourcePx} / ${H})`
}

// English keeps the chart's ordinals (12TH). A translation is drawn as-is,
// shrunk or wrapped inside the same box when it is longer.
function ChartLine({ text, english, box, color, size, align = 'center', tracking = '0.02em', weight = 400, family = 'var(--font-cond)', caps = false }) {
  const frame = useRef(null)
  const span = useRef(null)
  const mark = caps && text === english
  const hebrew = /[\u0590-\u05FF]/.test(text)
  const face = hebrew ? 'var(--font-heb)' : (mark ? family : 'var(--font-sans), "DejaVu Sans", sans-serif')
  useLayoutEffect(() => {
    const el = frame.current
    const node = span.current
    if (!el || !node) return
    const fit = () => {
      const parent = parseFloat(getComputedStyle(el).fontSize) || 16
      let sizePx = parent
      const min = Math.max(6, parent * 0.45)
      node.style.whiteSpace = 'nowrap'
      node.style.fontSize = `${sizePx}px`
      while (sizePx > min && node.scrollWidth > el.clientWidth + 0.5) {
        sizePx -= 0.5
        node.style.fontSize = `${sizePx}px`
      }
      if (node.scrollWidth > el.clientWidth + 0.5 || node.scrollHeight > el.clientHeight + 0.5) {
        node.style.whiteSpace = 'normal'
        while (sizePx > min && (node.scrollHeight > el.clientHeight + 0.5 || node.scrollWidth > el.clientWidth + 0.5)) {
          sizePx -= 0.5
          node.style.fontSize = `${sizePx}px`
        }
      }
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [text])

  const body = mark ? withOrdinals(text) : text
  return (
    <div
      ref={frame}
      data-no-translate
      dir="auto"
      className="pointer-events-none absolute flex items-center overflow-hidden bg-white"
      style={{
        ...box,
        color,
        fontFamily: face,
        fontSize: size,
        fontWeight: weight,
        letterSpacing: tracking,
        lineHeight: 0.95,
        textTransform: caps ? 'uppercase' : 'none',
        justifyContent: align === 'end' ? 'flex-end' : 'center',
        textAlign: align === 'end' ? 'right' : 'center',
      }}
    >
      <span ref={span} className="block max-w-full">{body}</span>
    </div>
  )
}

function withOrdinals(text) {
  const re = /(\d+)(st|nd|rd|th)/ig
  const out = []
  let last = 0
  let key = 0
  let match = re.exec(text)
  if (!match) return text
  while (match) {
    if (match.index > last) out.push(text.slice(last, match.index))
    out.push(
      <span key={key}>{match[1]}<span style={{ fontSize: '0.58em', verticalAlign: 'top' }}>{match[2]}</span></span>,
    )
    key += 1
    last = match.index + match[0].length
    match = re.exec(text)
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function useChartText() {
  const { lang } = useLanguage()
  const [remote, setRemote] = useState(null)
  useEffect(() => {
    if (!lang || lang === 'en' || lang === 'fr') {
      setRemote(null)
      return undefined
    }
    let cancel = false
    translatePage(lang, STRINGS).then((data) => {
      if (cancel || !Array.isArray(data?.translations)) return
      const next = {}
      STRINGS.forEach((english, i) => {
        next[english] = typeof data.translations[i] === 'string' ? data.translations[i] : english
      })
      setRemote(next)
    }).catch(() => {
      if (!cancel) setRemote(null)
    })
    return () => { cancel = true }
  }, [lang])
  const dict = useMemo(() => {
    if (!lang || lang === 'en') return null
    if (lang === 'fr') {
      const next = {}
      for (const english of STRINGS) next[english] = lookup('fr', english)
      return next
    }
    return remote
  }, [lang, remote])
  return useMemo(() => (english) => (dict && dict[english]) || english, [dict])
}

export default function LadderComparisonChart() {
  const slices = ladderChartSlices()
  const src = asset(LADDER_CHART.src)
  const scroller = useRef(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  const t = useChartText()

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const update = () => {
      setEdges({
        left: el.scrollLeft > 2,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
      })
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [])

  function onKeyDown(event) {
    const el = event.currentTarget
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const next = ladderKeyScroll(event.key, {
      left: el.scrollLeft,
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
      reduceMotion,
    })
    if (!next) return
    event.preventDefault()
    el.scrollTo(next)
  }

  const paint = (slice) => ({
    ...sliceStyle(slice, slices.image),
    backgroundImage: `url("${src}")`,
  })

  const gradeW = slices.grade.width
  const ladderOrigin = slices.ladders.x
  const ladderW = slices.ladders.width

  return (
    <div className="ladder-compare flex w-full min-w-0 items-stretch" dir="ltr" data-ladder-chart>
      <div data-ladder-slice="grade" aria-hidden="true" className="relative shrink-0" style={paint(slices.grade)}>
        {LADDER_CHART_GRADE_BANDS.map((band) => {
          const english = GRADE_ENGLISH[band.grade]
          return (
            <ChartLine
              key={band.grade}
              english={english}
              text={t(english)}
              color={INK}
              size={em(27)}
              align="end"
              caps
              tracking="0.01em"
              box={pxBox(2, band.y, gradeW - 8, band.height, 0, gradeW)}
            />
          )
        })}
      </div>
      <div className="relative min-w-0 flex-1">
        <div
          ref={scroller}
          data-ladder-scroll
          tabIndex={0}
          role="region"
          aria-label="Ladders. Grades stay fixed on the left. Use arrow keys, or scroll sideways, to move the ladders."
          className="ladder-compare-scroll h-full overflow-x-auto touch-pan-x focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2a5fb8] [scrollbar-width:thin]"
          onKeyDown={onKeyDown}
        >
          <div data-ladder-slice="ladders" role="img" aria-label={ALT} className="relative" style={paint(slices.ladders)}>
            {LADDER_COLUMNS.map((col) => {
              const trainEnglish = `Train by ${col.ladder}${ordinalSuffix(col.ladder)}`
              return (
                <div key={col.ladder}>
                  <ChartLine
                    english="Kapitelach"
                    text={t('Kapitelach')}
                    color={INK}
                    size={em(13)}
                    caps
                    tracking="0.06em"
                    box={pxBox(col.x + col.w * 0.1, 641, col.w * 0.4, 16, ladderOrigin, ladderW)}
                  />
                  <ChartLine
                    english="Minutes"
                    text={t('Minutes')}
                    color={INK}
                    size={em(13)}
                    caps
                    tracking="0.06em"
                    box={pxBox(col.x + col.w * 0.5, 641, col.w * 0.4, 16, ladderOrigin, ladderW)}
                  />
                  <ChartLine
                    english={trainEnglish}
                    text={t(trainEnglish)}
                    color={col.train}
                    size={em(20)}
                    caps
                    tracking="0.04em"
                    box={pxBox(col.x + col.w * 0.14, 691, col.w * 0.72, 20, ladderOrigin, ladderW)}
                  />
                  {LADDER_CHART_GRADE_BANDS.map((band) => {
                    const cell = QUOTA[band.grade]?.Tishrei?.[String(col.ladder)]
                    if (!cell) return null
                    const english = `${cell.m} Min`
                    return (
                      <ChartLine
                        key={band.grade}
                        english={english}
                        text={t(english)}
                        color={INK}
                        size={em(16)}
                        tracking="0.01em"
                        weight={600}
                        family="var(--font-sans)"
                        box={pxBox(col.x + col.w * 0.48, band.y + 2, col.w * 0.42, band.height - 4, ladderOrigin, ladderW)}
                      />
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
        {edges.left ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#c3dcff] to-transparent" />
        ) : null}
        {edges.right ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#c3dcff] to-transparent" />
        ) : null}
      </div>
    </div>
  )
}
