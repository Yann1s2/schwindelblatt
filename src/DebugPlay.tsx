import { useEffect, useState } from 'react'
import { Bug, Pause, Play, RotateCcw, StepForward, X } from 'lucide-react'
import { DebugSession } from './debug.ts'
import { Table } from './Table.tsx'
import type { RoomLink } from './api.ts'

/** One private, disposable game in this tab. The normal room transport is never attached. */
export default function DebugPlay({ name, exit }: { name: string; exit: () => void }) {
  const [session] = useState(() => new DebugSession(name))
  const [state, setState] = useState(() => session.snapshot(Date.now()))
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const game = state.game!
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now()
      if (session.tick(now)) setState(session.snapshot(now))
    }, 120)
    return () => clearInterval(timer)
  }, [session])
  useEffect(() => {
    window.scrollTo(0, 0)
    setError('')
  }, [game.phase, game.index, version])
  function send(type: string, data: object = {}) {
    const now = Date.now()
    try {
      session.act(type, data as Record<string, unknown>, now)
      if (['jump', 'restart', 'again'].includes(type)) setVersion((v) => v + 1)
      setState(session.snapshot(now))
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Versuch es nochmals.')
    }
  }
  const link: RoomLink = { state, send, error, setError, busy: '', online: true, offset: 0 }
  const end = game.phase === 'end'
  return (
    <div className="debug-play">
      <aside className="debug-strip" aria-label="Debug-Steuerung">
        <div className="debug-row">
          <b>
            <Bug size={19} />
            Debug-Modus
          </b>
          <span>3 Bots · nur lokal</span>
          <button onClick={exit} aria-label="Debug-Modus beenden">
            <X size={20} />
            <span>Beenden</span>
          </button>
        </div>
        <div className="debug-actions">
          <select
            aria-label="Runde wählen und Wertung zurücksetzen"
            title="Runde wählen und Punkte zurücksetzen"
            value={game.index}
            onChange={(e) => send('jump', { index: Number(e.target.value) })}
          >
            {Array.from({ length: 6 }, (_, i) => (
              <option key={i} value={i}>
                Runde {i + 1}
              </option>
            ))}
          </select>
          <button disabled={end} onClick={() => send('pause')} aria-pressed={session.paused}>
            {session.paused ? (
              <>
                <Play size={15} />
                Fortsetzen
              </>
            ) : (
              <>
                <Pause size={15} />
                Pause
              </>
            )}
          </button>
          <button
            disabled={end}
            onClick={() => send('skip')}
            aria-label="Phase überspringen"
            title="Aktuelle Phase überspringen"
          >
            <StepForward size={15} />
            <span>Phase </span>weiter
          </button>
          <button aria-label="Neu starten" title="Neu starten" onClick={() => send('restart')}>
            <RotateCcw size={16} />
          </button>
        </div>
      </aside>
      <main>
        <div className="table">
          <Table key={version} link={link} home={exit} paused={session.paused} debug />
        </div>
      </main>
    </div>
  )
}
