import { useEffect, useMemo, useState } from 'react'
import { asset } from '@/lib/asset.js'
import layout from '@/lib/graphicLayout.json'
import { fitGraphicMonth, HEBREW_FONT } from '@/lib/graphicMonth.js'
import {
  DISPLAY_FONT as DISPLAY,
  GRAPHIC_SIDE,
  ITALIC_FONT as ITALIC,
  graphicNameBox,
  packGraphicWords,
} from '@/lib/graphicWords.js'

// The posters' fonts load late. Re-measure once they are ready, so long names
// are fitted with the real letters and not the fallback font.
function useGraphicFonts() {
  const [ready, setReady] = useState(0)
  useEffect(() => {
    const fonts = typeof document !== 'undefined' && document.fonts
    if (!fonts?.load) return undefined
    let cancel = false
    Promise.all([
      fonts.load(`120px ${DISPLAY}`),
      fonts.load(`italic 80px ${ITALIC}`),
      fonts.load(`700 70px ${HEBREW_FONT}`),
    ])
      .catch(() => null)
      .then(() => {
        if (!cancel) setReady(1)
      })
    return () => {
      cancel = true
    }
  }, [])
  return ready
}

// Words are drawn on the 1080 square by baseline, exactly like the downloaded
// picture. Nothing is clipped: the size and the line breaks are chosen so the
// words fit their box, however long the school name is.
function GraphicWords({ box, text, fontFamily, scaleX, upper, capFraction, color }) {
  const fontsReady = useGraphicFonts()
  const packed = useMemo(
    () => packGraphicWords(box, text, { fontFamily, scaleX, upper, capFraction }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [box, text, fontFamily, scaleX, upper, capFraction, fontsReady],
  )
  if (!packed) return null
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox={`0 0 ${GRAPHIC_SIDE} ${GRAPHIC_SIDE}`}
      aria-hidden="true"
      style={{ overflow: 'visible', pointerEvents: 'none' }}
    >
      {packed.lines.map((line, index) => (
        <text
          key={`${line.text}-${index}`}
          x={0}
          y={0}
          textAnchor="middle"
          transform={`translate(${packed.cx} ${line.y}) scale(${scaleX} 1)`}
          fill={color}
          style={{
            fontFamily,
            fontStyle: fontFamily === ITALIC ? 'italic' : 'normal',
            fontSize: `${packed.size}px`,
            whiteSpace: 'pre',
          }}
        >
          {line.text}
        </text>
      ))}
    </svg>
  )
}

function GraphicMonth({ month }) {
  const fontsReady = useGraphicFonts()
  const paint = useMemo(
    () => fitGraphicMonth(month),
    // fontsReady repeats the fit after FbTkuma replaces the fallback font.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [month, fontsReady],
  )
  if (!paint) return null
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox={`0 0 ${GRAPHIC_SIDE} ${GRAPHIC_SIDE}`}
      aria-hidden="true"
      style={{ overflow: 'visible', pointerEvents: 'none' }}
    >
      <text
        x={paint.right}
        y={paint.baseline}
        fill={paint.color}
        textAnchor="start"
        direction="rtl"
        style={{
          fontFamily: `${HEBREW_FONT}, "Times New Roman", serif`,
          fontWeight: 700,
          fontSize: `${paint.size}px`,
          direction: 'rtl',
        }}
      >
        {paint.text}
      </text>
    </svg>
  )
}

function logoStyle(box) {
  return {
    left: `${box.x * 100}%`,
    top: `${box.y * 100}%`,
    width: `${box.w * 100}%`,
    height: `${box.h * 100}%`,
  }
}

// Tab's square. The blank keeps the border and "שבת מברכים"; the month,
// the school name, the class, and the logo are drawn for this graphic.
export default function MonthGraphicArt({ school, graphic, month, year }) {
  const fontsReady = useGraphicFonts()
  const top = graphic?.kind === 'top10'
  const rank = Math.round(Number(graphic?.rank))
  const background = top
    ? (rank >= 1 && rank <= 10 ? asset(`graphics/top-base-blank-${rank}.jpg`) : null)
    : asset('graphics/perfect-platoon-blank.jpg')
  const schoolName = school?.name || ''
  const platoon = graphic?.classLabel || graphic?.className || ''
  const hasLogo = Boolean(school?.logo)
  const nameBox = useMemo(() => {
    // fontsReady repeats the fit after Bebas and Montserrat replace the fallback.
    if (typeof fontsReady !== 'number') return layout.top.name
    return graphicNameBox(
      top ? 'top10' : 'platoon',
      schoolName,
      top
        ? { fontFamily: DISPLAY, scaleX: layout.displayScaleX, upper: true, capFraction: layout.top.cap }
        : { fontFamily: ITALIC, scaleX: layout.italicScaleX, upper: false, capFraction: layout.platoon.nameCap },
      hasLogo,
    )
  }, [top, schoolName, hasLogo, fontsReady])
  const label = top
    ? `${schoolName}, Top 10 school`
    : `${schoolName} ${platoon}`.trim()

  return (
    <div className="relative aspect-square w-full" data-graphic="" role="img" aria-label={label || `${month} ${year}`}>
      {background ? (
        <img src={background} alt="" className="absolute inset-0 h-full w-full" draggable="false" />
      ) : null}
      <GraphicMonth month={month} />
      {top ? (
        <GraphicWords
          box={nameBox}
          text={schoolName}
          fontFamily={DISPLAY}
          scaleX={layout.displayScaleX}
          upper
          capFraction={layout.top.cap}
          color={layout.navy}
        />
      ) : (
        <>
          <GraphicWords
            box={layout.platoon.className}
            text={platoon}
            fontFamily={DISPLAY}
            scaleX={layout.displayScaleX}
            upper
            capFraction={layout.platoon.classCap}
            color={layout.navy}
          />
          <GraphicWords
            box={nameBox}
            text={schoolName}
            fontFamily={ITALIC}
            scaleX={layout.italicScaleX}
            upper={false}
            capFraction={layout.platoon.nameCap}
            color={layout.blue}
          />
        </>
      )}
      {school?.logo ? (
        <img
          src={school.logo}
          alt=""
          className="absolute object-contain"
          style={logoStyle(top ? layout.top.logo : layout.platoon.logo)}
          draggable="false"
        />
      ) : null}
    </div>
  )
}
