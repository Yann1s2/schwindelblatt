import { useEffect, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowUp,
  Check,
  ChevronRight,
  Crown,
  Eye,
  Flag,
  PenLine,
  Vote,
  Trophy,
  Hourglass,
  Pause,
} from 'lucide-react'
import { Avatar } from './Art.tsx'
import { Modal } from './Guide.tsx'
import { standings, type Standing } from './standings.ts'
import type { Snapshot } from '../shared/protocol.ts'

const steps = [
  { id: 'write', label: 'Bluffen', Icon: PenLine },
  { id: 'vote', label: 'Tippen', Icon: Vote },
  { id: 'reveal', label: 'Auflösen', Icon: Eye },
]
export function RoundHud({
  s,
  ms,
  paused,
  showScores,
}: {
  s: Snapshot
  ms: number
  paused: boolean
  showScores: () => void
}) {
  const g = s.game!
  const seconds = Math.ceil(ms / 1000)
  const current = steps.findIndex((step) => step.id === g.phase)
  const leaders = standings(s).filter((m) => m.rank === 1)
  const first = leaders[0]
  const equal = leaders.length === s.members.length
  const leader = equal
    ? first.points
      ? 'Gleichauf'
      : 'Rangliste'
    : leaders.length > 1
      ? leaders.length + ' vorn'
      : first.mine
        ? 'Du'
        : first.name
  const fraction = Math.min(1, ms / (current === 0 ? 35000 : 20000))
  return (
    <div className="playtop">
      <div className="round-counter">
        <b>Runde {g.index + 1} von 6</b>
        <div aria-hidden="true" className="round-dots">
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} className={i < g.index ? 'past' : i === g.index ? 'current' : ''} />
          ))}
        </div>
      </div>
      <ol className="step-track" aria-label="Rundenablauf" aria-live="polite">
        {steps.map(({ id, label, Icon }, i) => (
          <li
            key={id}
            aria-current={i === current ? 'step' : undefined}
            className={i < current ? 'finished' : ''}
          >
            {i < current ? <Check /> : <Icon />}
            {label}
            {i < 2 && <ChevronRight className="step-arrow" />}
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="top-player"
        onClick={showScores}
        aria-label="Rangliste öffnen"
        aria-description={
          equal
            ? 'Alle sind gleichauf'
            : leaders.map((m) => m.name).join(', ') + ' · Platz 1 mit ' + first.points + ' Punkten'
        }
        title={
          equal
            ? 'Alle Platzierungen anzeigen'
            : leaders.length > 1
              ? 'Geteilte Führung'
              : first.mine
                ? 'Du führst!'
                : first.name + ' führt'
        }
      >
        {equal ? <Trophy /> : <Crown className="gold" />}
        <span>{leader}</span>
        {!equal && <strong>{first.points}</strong>}
        <ChevronRight />
      </button>
      {current < 2 ? (
        <time
          className={'timer' + (seconds <= 5 && !paused ? ' urgent' : '')}
          aria-label={paused ? 'Uhr pausiert' : seconds + ' Sekunden'}
        >
          {paused ? (
            <Pause size={16} />
          ) : (
            <svg viewBox="0 0 30 30" aria-hidden="true">
              <circle cx="15" cy="15" r="12" opacity=".27" />
              <circle
                cx="15"
                cy="15"
                r="12"
                pathLength="100"
                strokeDasharray="100"
                strokeDashoffset={100 * (1 - fraction)}
                transform="rotate(-90 15 15)"
              />
            </svg>
          )}
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </time>
      ) : (
        <span className="timer total" title="Deine Punkte in dieser Runde">
          <Flag size={17} />+{g.results?.[s.me]?.points ?? 0} Pkt.
        </span>
      )}
    </div>
  )
}

export function Players({ s }: { s: Snapshot }) {
  const g = s.game!
  const count = Object.values(g.players).filter((m) => m.done).length
  const write = g.phase === 'write'
  const pending = s.members.filter((m) => !g.players[m.id].done)
  return (
    <div className="progress-players">
      <div className="faces">
        {s.members.map((m) => {
          const done = g.players[m.id].done
          const status = done ? 'fertig' : !m.online ? 'offline' : write ? 'schreibt' : 'überlegt'
          return (
            <span
              key={m.id}
              className={'face-token' + (done ? ' ready' : '') + (!m.online ? ' offline' : '')}
              title={m.name + ' · ' + status}
              aria-label={m.name + ' · ' + status}
            >
              <Avatar index={m.avatar} size={30} />
              {done && (
                <i>
                  <Check size={11} strokeWidth={4} />
                </i>
              )}
            </span>
          )
        })}
      </div>
      <span role="status">
        {pending.length === 1 && g.players[s.me].done && pending[0].online
          ? 'Noch ' + pending[0].name + ' …'
          : count + ' von ' + s.members.length + (write ? ' fertig' : ' getippt')}
      </span>
    </div>
  )
}

export function Standby({ s }: { s: Snapshot }) {
  const g = s.game!
  const write = g.phase === 'write'
  const value = write ? g.lie : g.options.find((o) => o.id === g.vote?.optionId)?.text
  const left = s.members.filter((m) => !g.players[m.id].done).length
  return (
    <motion.div
      className="standby"
      initial={{ y: 7, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      role="status"
    >
      <h3>
        <span>
          <Check size={22} strokeWidth={3.4} />
        </span>
        {write ? 'Bluff ist drin!' : 'Tipp ist drin!'}
      </h3>
      <p>«{value}»</p>
      <div>
        <Hourglass size={16} />
        {left === 1 ? 'Eine Person fehlt noch.' : left + ' Personen fehlen noch.'}
      </div>
      <strong>{write ? 'Gleich suchst du die Wahrheit.' : 'Gleich seht ihr, wer wen getäuscht hat.'}</strong>
    </motion.div>
  )
}

function ScoreRows({ rows, compact = false }: { rows: Standing[]; compact?: boolean }) {
  const reduced = useReducedMotion()
  const [reveal, setReveal] = useState(!compact || !!reduced)
  useEffect(() => {
    if (!compact || reduced) {
      setReveal(true)
      return
    }
    const id = setTimeout(() => setReveal(true), 320)
    return () => clearTimeout(id)
  }, [compact, reduced])
  const visible = compact ? rows.slice(0, 3) : rows
  const sorted = reveal ? visible : [...visible].sort((a, b) => a.oldRank - b.oldRank)
  const high = Math.max(1, ...rows.map((row) => (reveal ? row.points : row.before)))
  return (
    <ol className="scores">
      {sorted.map((row) => {
        const score = reveal ? row.points : row.before
        const place = reveal ? row.rank : row.oldRank
        const leads = place === 1 && score > 0 && !rows.every((m) => (reveal ? m.points : m.before) === score)
        return (
          <motion.li
            layout="position"
            transition={{ layout: { duration: 0.5, ease: [0.2, 0.8, 0.23, 1] } }}
            key={row.id}
            className={(leads ? 'is-leader ' : '') + (row.mine ? 'self' : '')}
          >
            <i
              className="score-bar"
              aria-hidden="true"
              style={{ transform: 'scaleX(' + score / high + ')' }}
            />
            <span className="place">
              {leads ? <Crown size={19} fill="currentColor" aria-label="Platz 1" /> : place + '.'}
            </span>
            <Avatar index={row.avatar} size={29} />
            <span className="score-name">
              {row.name}
              {row.mine ? ' (du)' : ''}
              {!row.online ? ' · offline' : ''}
            </span>
            {reveal && row.oldRank > row.rank && (
              <span className="climb" title="Gewonnene Plätze">
                <ArrowUp size={14} strokeWidth={3} />
                {row.oldRank - row.rank}
              </span>
            )}
            {reveal && row.gain > 0 && <span className="score-gain">+{row.gain}</span>}
            <strong key={score}>{score}</strong>
          </motion.li>
        )
      })}
    </ol>
  )
}

export function ScoresDialog({ s, close }: { s: Snapshot; close: () => void }) {
  const rows = standings(s)
  const mine = rows.find((row) => row.mine)!
  const gap = rows[0].points - mine.points
  return (
    <Modal close={close}>
      <h2 id="modal-heading">Rangliste</h2>
      <p className="standings-note">
        {rows.every((r) => r.rank === 1)
          ? 'Alle sind gleichauf.'
          : gap
            ? 'Du bist auf Platz ' +
              mine.rank +
              '. Bis zur Spitze fehlen ' +
              gap +
              (gap === 1 ? ' Punkt.' : ' Punkte.')
            : rows[1].rank === 1
              ? 'Du teilst dir die Führung.'
              : 'Du führst!'}
      </p>
      <ScoreRows rows={rows} />
      <p className="muted">
        Gezählt werden die Punkte aus allen aufgelösten Runden.{' '}
        {s.game!.phase !== 'reveal' && 'Die Spieluhr läuft im Hintergrund weiter.'}
      </p>
      <button className="btn wide" onClick={close}>
        Zurück zur Runde
      </button>
    </Modal>
  )
}

export function Race({ s, showScores }: { s: Snapshot; showScores: () => void }) {
  const rows = standings(s)
  const first = rows[0]
  const mine = rows.find((row) => row.mine)!
  const status = rows.every((row) => row.rank === 1)
    ? 'Alle gleichauf'
    : rows[1].rank === 1
      ? 'Geteilte Führung'
      : first.oldRank > 1
        ? 'Neue Führung!'
        : first.mine
          ? 'Du führst!'
          : 'Zwischenstand'
  return (
    <section className="race" aria-label="Zwischenstand">
      <div className="race-label">
        <h3>{status}</h3>
        <button onClick={showScores}>
          Alle Plätze
          <ChevronRight size={15} />
        </button>
      </div>
      <ScoreRows rows={rows} compact />
      {!rows.slice(0, 3).includes(mine) && (
        <p className="my-rank">
          Du bist auf Platz {mine.rank} mit {mine.points} Punkten.
        </p>
      )}
    </section>
  )
}

export function Confetti() {
  return (
    <div className="sprinkles" aria-hidden="true">
      {Array.from({ length: 24 }, (_, i) => (
        <i
          key={i}
          style={
            {
              '--x': ((i * 37) % 97) + '%',
              '--y': ((i * 53) % 100) + '%',
              '--tilt': ((i * 63) % 180) + 'deg',
              '--lag': (i % 7) * 0.045 + 's',
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}

export function Podium({ s }: { s: Snapshot }) {
  const rows = standings(s)
  // A tie that crosses the podium cutoff is celebrated together.
  const top = rows.filter((m) => m.rank <= 3)
  const podium = top.length === 3 ? [top[1], top[0], top[2]] : top
  return (
    <div className={'podium' + (top.length > 3 ? ' many' : '')} aria-label="Siegerehrung">
      <Confetti />
      {podium.map((row) => (
        <div className={'winner rank-' + row.rank} key={row.id} title={row.name}>
          {row.rank === 1 && <Crown size={32} className="gold" strokeWidth={2.5} />}
          <Avatar index={row.avatar} size={60} />
          <strong>{row.name}</strong>
          <div>
            <b>{row.rank}.</b>
            <span>{row.points} Pkt.</span>
          </div>
        </div>
      ))}
    </div>
  )
}
