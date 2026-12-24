import { roomURL } from './share.ts'
import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  Check,
  Coins,
  Copy,
  Crown,
  ExternalLink,
  LoaderCircle,
  Share2,
  QrCode,
  ChevronDown,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import QRCode from 'qrcode'
import { Avatar, Chameleon } from './Art.tsx'
import type { RoomLink } from './api.ts'
import type { Snapshot } from '../shared/protocol.ts'

function Gain({ value }: { value: number }) {
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(reduced ? value : 0)
  useEffect(() => {
    if (reduced || !value) return
    const start = performance.now()
    let handle = 0
    const frame = (now: number) => {
      const progress = Math.min(1, (now - start) / 540)
      setShown(Math.round(value * (1 - (1 - progress) ** 3)))
      if (progress < 1) handle = requestAnimationFrame(frame)
    }
    handle = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(handle)
  }, [value, reduced])
  return <>{signed(shown)}</>
}

const signed = (n: number) => (n > 0 ? '+' + n : String(n))
function Lobby({ s, link }: { s: Snapshot; link: RoomLink }) {
  const [qr, setQR] = useState('')
  const [big, setBig] = useState(false)
  const [copied, setCopied] = useState('')
  const [manual, setManual] = useState('')
  const url = roomURL(s.code)
  useEffect(() => {
    QRCode.toDataURL(url, { width: 440, margin: 1 }).then(setQR)
  }, [url])
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(value)
      setTimeout(() => setCopied(''), 1800)
    } catch {
      setManual(value)
    }
  }
  const host = s.host === s.me
  const count = s.members.filter((m) => m.online).length
  const missing = Math.max(0, 3 - count)
  const canStart = !missing && s.members.length === count && link.online
  const category = s.categories.length === 6 ? 'Alle Kategorien' : s.categories.join(' · ')
  return (
    <section className="lobby">
      <div className="kicker">{s.mode === 'party' ? 'Party' : 'Tagesausgabe'} · 6 Runden</div>
      <h2>Wer spielt mit?</h2>
      <p className="muted">Teilt den Code oder scannt den QR-Code mit der Kamera.</p>
      <div className={'invite' + (big ? ' large' : '')}>
        <button
          className="qr"
          title={big ? 'QR-Code verkleinern' : 'QR-Code vergrössern'}
          onClick={() => setBig(!big)}
        >
          {qr ? <img src={qr} alt="QR-Code zum Beitreten" /> : <QrCode />}
        </button>
        <div>
          <button className="code" onClick={() => copy(s.code)} title="Raumcode kopieren">
            {s.code}
            {copied === s.code ? <Check /> : <Copy />}
          </button>
          <button className="under" onClick={() => copy(url)}>
            {copied === url ? 'Link kopiert!' : 'Einladungslink kopieren'}
          </button>
          {typeof navigator.share === 'function' && (
            <button
              className="under"
              onClick={async () => {
                try {
                  await navigator.share({
                    title: 'Schwindelblatt',
                    text: 'Spiel mit in Raum ' + s.code + '!',
                    url,
                  })
                } catch (err) {
                  if (!(err instanceof DOMException && err.name === 'AbortError')) void copy(url)
                }
              }}
            >
              <Share2 size={16} />
              Einladung teilen
            </button>
          )}
        </div>
      </div>
      {manual && (
        <input
          aria-label="Einladung kopieren"
          readOnly
          value={manual}
          autoFocus
          onFocus={(e) => e.target.select()}
        />
      )}
      <div className="row">
        <strong>
          <Users size={18} />
          {count} von 8 online
        </strong>
        <small>{category}</small>
      </div>
      <div className="seats">
        {s.members.map((m) => (
          <motion.div
            key={m.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={'seat' + (!m.online ? ' away' : '')}
          >
            <Avatar index={m.avatar} size={34} />
            <span>
              {m.name}
              {m.id === s.me && <small> (du)</small>}
            </span>
            {m.id === s.host ? (
              <Crown size={18} aria-label="Spielleitung" />
            ) : (
              host && (
                <button
                  className="icon"
                  aria-label={m.name + ' entfernen'}
                  onClick={() => link.send('kick', { id: m.id })}
                >
                  <X size={17} />
                </button>
              )
            )}
            {!m.online && <small>offline</small>}
          </motion.div>
        ))}
        {Array.from({ length: Math.max(0, 3 - s.members.length) }, (_, i) => (
          <div className="seat vacant" key={i}>
            <span className="dots">···</span> Freier Platz
          </div>
        ))}
      </div>
      {host ? (
        <button disabled={!canStart || !!link.busy} className="btn wide" onClick={() => link.send('start')}>
          {missing ? (
            missing === 1 ? (
              'Noch 1 Person nötig'
            ) : (
              'Noch 2 Personen nötig'
            )
          ) : !canStart ? (
            'Warte auf alle …'
          ) : link.busy ? (
            'Wird gestartet …'
          ) : (
            <>
              Partie starten <ArrowRight size={20} />
            </>
          )}
        </button>
      ) : s.members.find((m) => m.id === s.host)?.online ? (
        <p className="muted">Die Spielleitung startet die Partie.</p>
      ) : (
        <button className="btn wide" onClick={() => link.send('claim')}>
          Spielleitung übernehmen
        </button>
      )}
      {s.mode === 'daily' && <small>Ein Versuch pro Tag und Konto, als Gast pro Browser.</small>}
    </section>
  )
}

function End({ s, link, home, debug }: { debug: boolean; s: Snapshot; link: RoomLink; home: () => void }) {
  const game = s.game!
  const sorted = [...s.members].sort((a, b) => game.players[b.id].points - game.players[a.id].points)
  const max = game.players[sorted[0].id].points
  const winners = sorted.filter((m) => game.players[m.id].points === max)
  const again = s.me === s.host || !s.members.find((m) => m.id === s.host)?.online
  return (
    <section className="end">
      <motion.div
        initial={{ scale: 0.2, rotate: -24 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 13 }}
      >
        <Trophy size={54} strokeWidth={1.6} />
      </motion.div>
      <h2>
        {winners.length > 1
          ? 'Geteilter Sieg!'
          : winners[0].id === s.me
            ? 'Du gewinnst!'
            : winners[0].name + ' gewinnt!'}
      </h2>
      <p className="muted">
        {winners.length > 1 ? 'Gleichauf mit ' + max + ' Punkten.' : 'Sechs Fragen, ' + max + ' Siegpunkte.'}{' '}
        Die Münzen zählen separat.
      </p>
      <div className="ranking">
        {sorted.map((m, i) => {
          const p = game.players[m.id]
          const rank = 1 + sorted.findIndex((member) => game.players[member.id].points === p.points)
          return (
            <motion.div
              className={'rank' + (m.id === s.me ? ' mine' : '')}
              key={m.id}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.08 }}
            >
              <b>{rank}.</b>
              <Avatar index={m.avatar} />
              <span>
                <b>
                  {m.name}
                  {m.id === s.me ? ' (du)' : ''}
                </b>
                <small>
                  {p.hits}/6 richtig · {p.fooled} getäuscht
                </small>
              </span>
              <div>
                <b>{p.points} Pkt.</b>
                <small>
                  <Coins size={13} />
                  {p.coins}
                </small>
              </div>
            </motion.div>
          )
        })}
      </div>
      {s.saved && s.bonus && (
        <p className="bonus">
          <Coins size={16} /> +5 Münzen für den Abschluss
        </p>
      )}
      {s.mode === 'party' ? (
        again ? (
          <button className="btn wide" onClick={() => link.send('again')}>
            {debug ? 'Noch einmal testen' : 'Revanche im selben Raum'} <ArrowRight size={20} />
          </button>
        ) : (
          <p>Die Spielleitung kann eine Revanche starten.</p>
        )
      ) : (
        <p>
          {s.saved
            ? 'Tagesausgabe abgeschlossen. Die nächste Ausgabe kommt um Mitternacht in Zürich.'
            : 'Tageswertung wird gespeichert …'}
        </p>
      )}
      <button className="under" onClick={home}>
        Zur Startseite
      </button>
    </section>
  )
}

function Round({ s, link, paused }: { paused: boolean; s: Snapshot; link: RoomLink }) {
  const g = s.game!
  const p = g.players[s.me]
  const [lie, setLie] = useState('')
  const [stake, setStake] = useState(0)
  const [selection, select] = useState('')
  const [clock, setClock] = useState(Date.now())
  const remaining = Math.max(0, g.deadline - (paused ? s.now : clock + link.offset))
  const seconds = Math.ceil(remaining / 1000)
  const write = g.phase === 'write',
    reveal = g.phase === 'reveal'
  const done = Object.values(g.players).filter((m) => m.done).length
  const result = g.results?.[s.me]
  const canNext = s.host === s.me || !seconds
  const names = (ids?: string[]) =>
    ids?.map((id) => (id === s.me ? 'dir' : s.members.find((m) => m.id === id)?.name)).join(', ')
  const truth = g.options.find((o) => o.truth)
  const disabled = !link.online || !!link.busy || !seconds
  useEffect(() => {
    if (paused) return
    setClock(Date.now())
    const timer = setInterval(() => setClock(Date.now()), 180)
    return () => clearInterval(timer)
  }, [paused])
  const victims = g.options.find((o) => o.own)?.voters ?? []
  const caught = new Intl.ListFormat('de-CH').format(
    victims.map((id) => s.members.find((m) => m.id === id)?.name ?? ''),
  )
  const fooled = result?.fooled ?? 0
  const heading = reveal
    ? fooled
      ? 'Perfekt getarnt!'
      : result?.hit
        ? 'Gut erkannt!'
        : 'Aufgeflogen!'
    : g.question.prompt
  const options = (
    <>
      {' '}
      <div className="options">
        {g.options.map((o, i) => {
          if (reveal && o.truth) return null
          const chosen = (g.vote?.optionId || selection) === o.id
          return (
            <motion.button
              key={o.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.035 }}
              disabled={!!g.vote || o.own || reveal || disabled}
              aria-pressed={chosen}
              onClick={() => {
                select(o.id)
                link.setError('')
              }}
              className={'option' + (chosen ? ' chosen' : '') + (o.own ? ' own' : '')}
            >
              <span className="letter">{String.fromCharCode(65 + i)}</span>
              <span>
                {o.text}
                {reveal ? (
                  <small>
                    {o.own && o.authors?.length === 1
                      ? 'Deine Lüge'
                      : o.authors?.length
                        ? 'Von ' + names(o.authors)
                        : 'Vom Spiel'}{' '}
                    · {o.voters?.length ? 'Getippt von ' + names(o.voters) : 'Keine Stimmen'}
                  </small>
                ) : (
                  o.own && <small>Deine Lüge</small>
                )}
              </span>
              {chosen && <span className="marker">{reveal ? 'Dein Tipp' : <Check size={18} />}</span>}
            </motion.button>
          )
        })}
      </div>
      {!reveal && !g.vote && (
        <div className="controls">
          <div className="stake">
            <span>
              Einsatz <Coins size={16} />
            </span>
            {[0, 2, 5, 10].map((n) => (
              <button
                key={n}
                aria-pressed={stake === n}
                disabled={p.coins < n || disabled}
                onClick={() => setStake(n)}
              >
                {n}
              </button>
            ))}
          </div>
          <button
            className="btn wide"
            aria-label="Tipp abgeben"
            disabled={disabled || !selection}
            onClick={() => link.send('vote', { optionId: selection, stake })}
          >
            {selection && g.options.length > 5
              ? 'Tipp ' +
                String.fromCharCode(65 + g.options.findIndex((o) => o.id === selection)) +
                ' abgeben'
              : 'Tipp abgeben'}{' '}
            <Check size={18} />
          </button>
        </div>
      )}
    </>
  )
  return (
    <section className={'round ' + g.phase}>
      <div className="playtop">
        <b>Runde {g.index + 1} von 6</b>
        {reveal ? (
          <b>{p.points} Pkt.</b>
        ) : (
          <time className={'timer' + (seconds <= 5 ? ' urgent' : '')} aria-label={seconds + ' Sekunden'}>
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
          </time>
        )}
      </div>
      <div className="stage">
        <div className={'scene' + (reveal ? ' result-art' : '')}>
          <h2
            className={
              heading.length > 73
                ? 'long'
                : heading.length > 39
                  ? 'medium'
                  : heading.length > 25
                    ? 'brief'
                    : ''
            }
          >
            {heading}
          </h2>
          <Chameleon pose={reveal ? (fooled ? 'smile' : 'watch') : write ? 'think' : 'blend'} />
        </div>
        <div className="turn">
          {write ? (
            g.lie ? (
              <div className="sent">
                <Check />
                <h3>Lüge abgegeben</h3>
                <p>«{g.lie}»</p>
                <small>Gleich wird getippt. Deine Antwort ist für dich gesperrt.</small>
              </div>
            ) : (
              <form
                className="composer"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!lie.trim()) {
                    link.setError('Schreib zuerst deinen Bluff.')
                    return
                  }
                  if (!disabled) link.send('lie', { text: lie })
                }}
              >
                <label htmlFor="lie">Erfinde eine glaubwürdige Lüge.</label>
                <div className="editor">
                  <textarea
                    id="lie"
                    lang="de-CH"
                    spellCheck={true}
                    autoCapitalize="sentences"
                    value={lie}
                    required
                    maxLength={100}
                    rows={3}
                    readOnly={!!link.busy}
                    placeholder="Deine Antwort …"
                    onChange={(e) => {
                      setLie(e.target.value)
                      link.setError('')
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault()
                        e.currentTarget.form?.requestSubmit()
                      }
                    }}
                  />
                  {lie.length > 0 && <small>{lie.length}/100</small>}
                </div>
                {link.error && (
                  <p role="alert" className="warning">
                    {link.error}
                  </p>
                )}
                <button className="btn wide" disabled={disabled}>
                  {link.busy ? (
                    <>
                      <LoaderCircle className="spin" size={18} />
                      Wird geprüft …
                    </>
                  ) : (
                    <>Abschicken</>
                  )}
                </button>
              </form>
            )
          ) : reveal && result ? (
            <div className="reveal-card">
              <p className="victims">
                {fooled
                  ? caught + (fooled === 1 ? ' ist' : ' sind') + ' auf dich reingefallen.'
                  : result.hit
                    ? 'Du hast die Wahrheit gefunden.'
                    : g.lie
                      ? 'Niemand ist auf dich reingefallen.'
                      : 'Du hast keinen Bluff abgegeben.'}
              </p>
              <h3 className="earned">
                <Gain value={fooled ? fooled * 3 : result.points} /> {fooled ? 'Bluffpunkte' : 'Punkte'}
              </h3>
              {fooled > 0 && result.hit && <strong>+5 Punkte für deinen richtigen Tipp</strong>}
              <div className="truth">
                <h3>Die Wahrheit</h3>
                <p>{truth?.text}</p>
              </div>
              <button
                className="btn wide advance"
                disabled={!canNext || !link.online || !!link.busy}
                onClick={() => link.send('next')}
              >
                {canNext
                  ? g.index === 5
                    ? 'Zur Rangliste'
                    : 'Weiter'
                  : 'Warte auf die Spielleitung · ' + seconds + ' s'}
              </button>
              <details
                className="breakdown"
                onToggle={(e) => {
                  if (e.currentTarget.open) e.currentTarget.scrollIntoView({ block: 'nearest' })
                }}
              >
                <summary>
                  Erklärung, Tipps & Punkte <ChevronDown size={18} />
                </summary>
                <div className="solution">
                  <h3>{g.question.prompt}</h3>
                  <p>{g.explanation}</p>
                  {g.source ? (
                    <a href={g.source} target="_blank" rel="noopener noreferrer">
                      Quelle <ExternalLink size={13} />
                    </a>
                  ) : (
                    <small>KI-Frage von Luna · Angaben können Fehler enthalten.</small>
                  )}
                  <div className="right-votes">
                    {truth?.voters?.length
                      ? 'Richtig getippt von ' + names(truth.voters)
                      : 'Niemand hat richtig getippt.'}
                  </div>
                </div>
                {result && (
                  <div className="score">
                    <div>
                      <b>
                        <Gain value={result.points} /> Punkte
                      </b>
                      <small>
                        {result.hit ? '5 für den Treffer' : g.vote ? 'Falsch getippt' : 'Kein Tipp'} ·{' '}
                        {result.fooled} × 3 für Bluffs
                      </small>
                    </div>
                    <div>
                      <b>
                        <Gain value={result.delta} /> Münzen
                      </b>
                      <small>
                        {result.points} Punkte{' '}
                        {result.stake
                          ? (result.hit ? '+ ' : '− ') + result.stake + ' Einsatz'
                          : '· kein Einsatz'}
                      </small>
                    </div>
                  </div>
                )}

                {options}
              </details>
            </div>
          ) : (
            <>
              <p className="prompt">
                {g.vote ? 'Tipp abgegeben. Gleich wird aufgedeckt.' : 'Welche Antwort stimmt?'}
              </p>
              {options}
            </>
          )}
          {!reveal && (
            <div className="submitted" role="status">
              <div>
                {s.members.map((m) => (
                  <span
                    title={m.name + (g.players[m.id].done ? ' · fertig' : '')}
                    key={m.id}
                    className={g.players[m.id].done ? 'done' : ''}
                  >
                    <Avatar index={m.avatar} size={25} />
                  </span>
                ))}
              </div>
              {done} von {s.members.length} {write ? 'fertig' : 'getippt'}
            </div>
          )}

          <div className="balance">
            {g.question.category} <span>·</span> {p.points} Pkt. <span>·</span> <Coins size={16} />
            {p.coins} Münzen
          </div>
        </div>
      </div>
    </section>
  )
}
export function Table({
  link,
  home,
  paused = false,
  debug = false,
}: {
  paused?: boolean
  debug?: boolean
  link: RoomLink
  home: () => void
}) {
  const s = link.state!
  const g = s.game
  return (
    <motion.div
      key={g ? g.phase + g.index : 'lobby'}
      initial={{ opacity: 0, y: 9, rotate: -0.35 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
    >
      {!g ? (
        <Lobby s={s} link={link} />
      ) : g.phase === 'end' ? (
        <End debug={debug} s={s} home={home} link={link} />
      ) : (
        <Round paused={paused} s={s} link={link} />
      )}
      {link.error && g?.phase !== 'write' && (
        <p role="alert" className="warning">
          {link.error}
        </p>
      )}
    </motion.div>
  )
}
