import { useState } from 'react'

const ink = '#141414',
  paper = '#fff'
function Spark({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <path
      className="spark"
      transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
      d="M0 -16Q1 -2 12 0Q1 2 0 16Q-2 2 -12 0Q-2 -2 0 -16Z"
    />
  )
}
function Eye({ x, y, flip = false }: { x: number; y: number; flip?: boolean }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <g className="blink">
        <ellipse cx="0" cy="0" rx="13" ry="20" fill="white" stroke={flip ? 'none' : ink} strokeWidth="2.7" />
        <g className="pupil">
          <ellipse cx="3" cy="2" rx="6.8" ry="12.2" fill={ink} />
          <circle cx="5" cy="-4" r="2.5" fill="white" />
        </g>
      </g>
    </g>
  )
}
function Card({ dark = false, suit }: { dark?: boolean; suit: 'club' | 'heart' | 'diamond' }) {
  const front = dark ? ink : paper,
    fg = dark ? paper : ink
  const emblem =
    suit === 'heart' ? (
      <path d="M0 8C-1 6-10 1-9-5C-8-10-2-10 0-5C4-11 10-9 9-4Q8 1 0 8Z" />
    ) : suit === 'diamond' ? (
      <path d="M0-10 7 0 0 10 -7 0Z" />
    ) : (
      <>
        <circle cy="-5" r="5" />
        <circle cx="-5" cy="1" r="5" />
        <circle cx="5" cy="1" r="5" />
        <path d="M0-2Q0 6 5 10H-5Q0 5 0-2Z" />
      </>
    )
  return (
    <>
      <rect x="-64" y="-84" width="135" height="179" rx="15" fill={ink} />
      <rect x="-67" y="-90" width="134" height="178" rx="14" fill={front} stroke={ink} strokeWidth="4.3" />
      <rect x="-60" y="-83" width="120" height="164" rx="9" stroke={fg} strokeWidth="1.5" fill="none" />
      <g transform="translate(-45 -65)" fill={fg}>
        {emblem}
      </g>
      <g transform="translate(45 64) rotate(180)" fill={fg}>
        {emblem}
      </g>
    </>
  )
}

/** A trio of poker faces. Each face, the fan and the little rays move independently. */
export function Trio() {
  const [shuffling, set] = useState(false)
  return (
    <div
      className={'trio' + (shuffling ? ' shuffle' : '')}
      onClick={() => {
        set(true)
        setTimeout(() => set(false), 700)
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 500 292" fill={ink} strokeLinecap="round" strokeLinejoin="round">
        <g className="rays">
          <Spark x={42} y={112} s={1.04} />
          <Spark x={97} y={43} s={0.67} />
          <Spark x={432} y={58} s={1.18} />
          <Spark x={461} y={159} s={0.66} />
          <Spark x={74} y={221} s={0.65} />
          <Spark x={408} y={229} s={0.92} />
          <g stroke={ink} strokeWidth="4.5">
            <path d="M162 54l-17-21m4 34-21-9m50-12-4-15M335 51l14-23m-1 36 23-10m-49-12 3-10" />
          </g>
          <circle cx="462" cy="103" r="3.3" />
          <circle cx="67" cy="72" r="2.7" />
        </g>
        <g transform="translate(162 161) rotate(-23)">
          <g className="left-card">
            <Card suit="heart" />
            <path d="M-39-29q5-13 18-14M-4-44q10-6 19 0" fill="none" stroke={ink} strokeWidth="4.6" />
            <Eye x={-23} y={-7} />
            <Eye x={5} y={-10} />
            <path d="M-36 23Q-10 34 15 13Q10 51-16 46Q-30 43-36 23Z" stroke={ink} strokeWidth="3" />
            <path d="M-29 28q17 4 38-7l-4 8q-17 8-31 4Z M-21 42q7-10 18-3-7 9-18 3" fill="white" />
            <path d="M-40 28q0-6 7-8" stroke={ink} strokeWidth="3.4" fill="none" />
            <path d="M-49 10l-5 5m11-3-5 6" stroke={ink} strokeWidth="2.4" />
          </g>
        </g>
        <g transform="translate(338 161) rotate(23)">
          <g className="right-card">
            <Card suit="diamond" />
            <g transform="translate(5 0) scale(-1 1)">
              <Eye x={-23} y={-9} />
              <Eye x={5} y={-9} />
            </g>
            <path
              d="M-10-44q12 1 18 7m9-7q13-9 21 3M0 37Q13 18 33 31m-2-4 5 9"
              fill="none"
              stroke={ink}
              strokeWidth="4.4"
            />
            <path d="M43-43q-2-8 5-18q13 20 1 22q-5 0-6-4" fill="none" stroke={ink} strokeWidth="2.7" />
            <path d="M42 8l-1 8m7-9-1 6" stroke={ink} strokeWidth="2.4" />
          </g>
        </g>
        <g transform="translate(250 128) rotate(-3)">
          <g className="front-card">
            <Card dark suit="club" />
            <path d="M-40-34Q-28-44-13-37M5-39Q16-51 27-48" stroke="white" strokeWidth="4.2" fill="none" />
            <g transform="scale(1.09 1.1)">
              <Eye x={-19} y={-9} flip />
              <Eye x={10} y={-11} flip />
            </g>
            <path d="M-34 25Q-12 46 23 14M19 11l9 7" fill="none" stroke="white" strokeWidth="3.8" />
            <path d="M-42 9l-3 6m10-4-3 6m68-20 4-6m1 10 5-6" fill="none" stroke="white" strokeWidth="2.3" />
            <g className="shh" stroke={ink} strokeWidth="3.2" fill="white">
              <path d="M9 99C4 93-13 84-10 70Q-18 60-10 54Q-12 45 2 44L-2 18C-3 4 12 4 14 17L20 42Q28 40 33 47Q42 46 44 55Q54 60 49 77Q46 89 36 98L35 107L12 107Z" />
              <path
                d="M2 44Q14 44 15 53Q16 61 5 60M-10 54Q-5 52 4 54M-10 70Q-1 74 5 69Q6 62-2 61M-4 75Q7 75 13 83M20 42l2 12m11-7 1 10m10-2-1 9"
                fill="none"
              />
              <path d="M6 97Q20 91 40 96Q49 103 41 110Q24 107 7 112Q0 110 6 97Z" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  )
}

export function Avatar({ index, size = 40 }: { index: number; size?: number }) {
  const bg = index % 2 ? paper : ink,
    fg = index % 2 ? ink : paper
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 46 46"
      fill={fg}
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect
        x="1.5"
        y="1.5"
        width="43"
        height="43"
        rx={[13, 22, 10, 9, 22, 15, 12, 22][index % 8]}
        fill={bg}
        stroke={ink}
        strokeWidth={2}
      />
      <g transform={'rotate(' + [-6, 6, -6, 9, 0, -6, 8, 2][index % 8] + ' 23 23)'} strokeLinecap="round">
        {[16, 30].map((x, i) =>
          (index === 3 && i) || (index === 6 && !i) ? (
            <path key={x} d={'M' + (x - 4) + ' 20q4-6 8 0'} stroke={fg} strokeWidth={2.6} fill="none" />
          ) : (
            <g key={x}>
              <ellipse cx={x} cy={19} rx={index === 4 ? 6 : 5} ry={index === 2 ? 5 : 7} />
              <ellipse cx={x + (index % 3) - 1} cy="20" rx="2.4" ry="4" fill={bg} />
            </g>
          ),
        )}
        <path
          d={
            [
              'M15 31q9 6 17-3',
              'M15 29q6 10 16 1',
              'M16 32h14',
              'M16 29q9 13 15-1',
              'M19 32q4-3 8 0',
              'M11 30q12 9 23 0',
              'M13 29q8 11 19 1',
              'M14 30q8 9 18-1',
            ][index % 8]
          }
          stroke={fg}
          fill="none"
          strokeWidth="2.7"
        />
        {index === 2 && <path d="M11 9l8 3m8 0 8-3" fill="none" stroke={fg} strokeWidth="2.7" />}
        {index > 4 && <path d="M8 24l-2 4m5-3-1 3m25-3-1 3m5-4-1 3" stroke={fg} strokeWidth="1.6" />}
      </g>
    </svg>
  )
}
