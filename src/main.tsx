import { roomURL } from './share.ts'
import { useEffect, useState, lazy, Suspense, useRef, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  BookOpen,
  Bug,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardPaste,
  Dices,
  LogOut,
  PartyPopper,
  UserRound,
  Volume2,
  VolumeX,
  ArrowRight,
} from 'lucide-react'
import { categories, type Mode, type Ticket, type Profile } from '../shared/protocol.ts'
import { api, chime, lastTicket, memory, remember, savedSeat, useRoom } from './api.ts'
import { Chameleon, Avatar, Leaves } from './Art.tsx'
import { Wordmark } from './Wordmark.tsx'
import { Account } from './Account.tsx'
import { Guide, Modal, Privacy } from './Guide.tsx'
import { Table } from './Table.tsx'
import './styles.css'
import './jungle.css'
import './progress.css'

const DebugPlay = lazy(() => import('./DebugPlay.tsx'))
type Panel = 'create' | 'rules' | 'data' | 'account' | 'leave' | null
type Daily = { playedToday: boolean; todayRoom?: string; name?: string }
const params = new URLSearchParams(location.search)
const invite = params.has('debug') ? '' : cleanCode(params.get('raum') ?? '')
const previous = invite ? lastTicket(invite) : null
const enter = { opacity: 0, y: 9 },
  show = { opacity: 1, y: 0 },
  exit = { opacity: 0, y: -6 }
const names = [
  'Mango',
  'Kiwi',
  'Pico',
  'Toni',
  'Koko',
  'Lio',
  'Pepper',
  'Lotti',
  'Nino',
  'Zora',
  'Rio',
  'Lou',
]
function randomName(except: string) {
  let n = ''
  do {
    n = names[Math.floor(Math.random() * names.length)] + (10 + Math.floor(Math.random() * 90))
  } while (n === except)
  return n
}
function cleanCode(raw: string) {
  const value = raw.match(/[?&]raum=([a-z0-9]+)/i)?.[1] ?? raw
  return value
    .toUpperCase()
    .replace(/[^A-Z2-9]/g, '')
    .slice(0, 5)
}

function App() {
  const [debug, setDebug] = useState(params.has('debug') && !previous)
  const [ticket, setTicket] = useState<Ticket | null>(previous)
  const [panel, setPanel] = useState<Panel>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [guest, setGuest] = useState<Daily>({ playedToday: false })
  const [name, setName] = useState(memory.read('name', ''))
  const [code, setCode] = useState(invite)
  const [joinMode, setJoinMode] = useState<Mode>()
  const [mode, setMode] = useState<Mode>('party')
  const [topics, setTopics] = useState(categories)
  const [ai, setAi] = useState(true)
  const [sound, setSound] = useState(memory.read('sound', true))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const codeInput = useRef<HTMLInputElement>(null)
  const link = useRoom(ticket, (reason) => {
    home()
    setNotice(reason)
  })
  const { state, online, send } = link
  const daily = profile ?? guest
  const game = state?.game
  const resume = ticket || debug ? null : savedSeat()
  const profileName = profile?.name ?? ''
  const profileRequest = useRef(0)
  const lookup = useRef<{ code: string; mode: Promise<Mode> } | null>(null)
  function roomMode(code: string) {
    if (lookup.current?.code === code) return lookup.current.mode
    const mode = api<{ mode: Mode }>('info', { code }).then((v) => v.mode)
    lookup.current = { code, mode }
    const clear = () => {
      if (lookup.current?.mode === mode) lookup.current = null
    }
    void mode.then(clear, clear)
    return mode
  }
  function refreshProfile() {
    const request = ++profileRequest.current
    void api<{ profile: Profile | null; guest: Daily }>('session')
      .then(({ profile, guest }) => {
        if (request === profileRequest.current) {
          setProfile(profile)
          setGuest(guest)
        }
      })
      .catch(() => {})
  }
  useEffect(() => {
    if (debug || ticket) return
    refreshProfile()
    const focus = () => {
      if (!document.hidden && !ticket) refreshProfile()
    }
    document.addEventListener('visibilitychange', focus)
    return () => document.removeEventListener('visibilitychange', focus)
  }, [debug, !!ticket])

  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    if (debug || ticket || code.length !== 5) {
      setJoinMode(undefined)
      return
    }
    if (loading || joinMode) return
    let current = true
    const t = setTimeout(
      () =>
        void roomMode(code)
          .then((mode) => {
            if (current) setJoinMode(mode)
          })
          .catch(() => {}),
      160,
    )
    return () => {
      current = false
      clearTimeout(t)
    }
  }, [code, debug, !!ticket, loading, joinMode])
  useEffect(() => {
    const back = () => {
      if (!ticket) setDebug(new URLSearchParams(location.search).has('debug'))
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [ticket])

  function showPanel(p: Panel) {
    setError('')
    setPanel(p)
    if (p === 'create') {
      setMode('party')
      setTopics(categories)
      refreshProfile()
    }
    if (p === 'account') refreshProfile()
  }
  function home() {
    if (ticket?.secret === savedSeat()?.secret) memory.save('party', null)
    if (ticket) remember(null, ticket.code)
    history.replaceState(null, '', '/')
    setTicket(null)
    setCode('')
    showPanel(null)
  }
  function openDebug() {
    if (loading) return
    history.pushState({ test: true }, '', '/?debug=1')
    setError('')
    setDebug(true)
  }
  function exitDebug() {
    history.replaceState(null, '', code.length === 5 ? roomURL(code) : '/')
    setDebug(false)
  }
  function connect(t: Ticket) {
    remember(t, t.code)
    history.replaceState(null, '', roomURL(t.code))
    setTicket(t)
    setPanel(null)
    chime([392, 523])
  }
  function changeCode(value: string) {
    const next = cleanCode(value)
    setError('')
    setJoinMode(undefined)
    setCode(next)
    if (location.search) history.replaceState(null, '', '/')
  }
  async function pasteCode() {
    try {
      const pasted = cleanCode(await navigator.clipboard.readText())
      if (pasted.length !== 5) throw new Error()
      changeCode(pasted)
    } catch {
      setError('Füge den fünfstelligen Code oder den Einladungslink ins Feld ein.')
      codeInput.current?.focus()
    }
  }
  async function enterRoom(event?: FormEvent, restore?: string) {
    event?.preventDefault()
    if (loading) return
    const joining = !!restore || panel !== 'create'
    const room = restore || code
    if (joining && room.length !== 5) {
      setError(
        room
          ? 'Der Raumcode hat fünf Zeichen.'
          : 'Gib den Raumcode ein oder erstelle unten einen eigenen Raum.',
      )
      codeInput.current?.focus()
      return
    }
    setLoading(true)
    setError('')
    try {
      const kind = joining ? (restore ? 'daily' : (joinMode ?? (await roomMode(room)))) : mode
      const nick =
        (kind === 'daily' && (profileName || guest.name)) || name.trim() || profileName || randomName('')
      if (
        joining &&
        kind === 'party' &&
        resume?.code === room &&
        nick.toLowerCase() === resume.name.toLowerCase()
      ) {
        connect({ code: room, secret: resume.secret })
        return
      }
      const request = () =>
        api<Ticket>(joining ? 'join' : 'create', {
          mode: kind,
          name: nick,
          code: room,
          categories: topics,
          ai,
          seen: memory.read('seen', []),
        })
      const t =
        kind === 'daily' && !profile && navigator.locks
          ? await navigator.locks.request('sb-guest', request)
          : await request()
      if (kind === 'party' || !profile) {
        memory.save('name', nick)
        setName(nick)
      }
      connect(t)
    } catch (e) {
      setError(
        e instanceof Error && !(e instanceof TypeError)
          ? e.message
          : 'Verbindung fehlgeschlagen. Versuche es nochmals.',
      )
      if (mode === 'daily' || joinMode === 'daily') refreshProfile()
    } finally {
      setLoading(false)
    }
  }

  const nameField = (
    <div className="field">
      <input
        aria-label="Dein Name"
        title="Name freiwillig. Ohne Eingabe würfeln wir dir einen Namen."
        value={name}
        onChange={(e) => {
          setName(e.target.value)
          setError('')
        }}
        maxLength={16}
        autoComplete="nickname"
        autoCapitalize="words"
        placeholder={profileName || 'Dein Name'}
        enterKeyHint={panel === 'create' ? 'go' : 'next'}
        onKeyDown={(e) => {
          if (!panel && e.key === 'Enter' && code.length !== 5) {
            e.preventDefault()
            codeInput.current?.focus()
          }
        }}
      />
      <button
        className="field-tool"
        type="button"
        aria-label="Zufälligen Namen wählen"
        title="Zufälligen Namen wählen"
        onClick={() => {
          setName(randomName(name))
          setError('')
        }}
      >
        <Dices />
      </button>
    </div>
  )
  const debugOnly = debug && !ticket
  const warning = error && (
    <p role="alert" className="warning">
      {error}
    </p>
  )
  const waiting = ticket && !state
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.24, ease: [0.22, 0.8, 0.24, 1] }}>
      <div
        className={'app ' + (debugOnly ? 'testing' : ticket ? 'playing' : 'welcome')}
        data-screen={game?.phase}
      >
        <Leaves />
        {debugOnly ? (
          <Suspense fallback={<main>Testpartie wird vorbereitet …</main>}>
            <DebugPlay name={name || profileName} exit={exitDebug} />
          </Suspense>
        ) : (
          <>
            <header>
              {ticket ? (
                <button className="nav-item" onClick={() => showPanel('leave')}>
                  <LogOut size={18} /> Verlassen
                </button>
              ) : (
                <button className="nav-item" onClick={() => showPanel('rules')}>
                  <BookOpen size={20} /> Spielregeln
                </button>
              )}
              <nav>
                {ticket && (
                  <button className="icon" aria-label="Spielregeln" onClick={() => showPanel('rules')}>
                    <BookOpen size={20} />
                  </button>
                )}
                <button
                  className="icon sound"
                  onClick={() => {
                    setSound(!sound)
                    memory.save('sound', !sound)
                    if (!sound) chime([523, 659])
                  }}
                  aria-label={sound ? 'Ton ausschalten' : 'Ton einschalten'}
                  aria-pressed={sound}
                >
                  {sound ? <Volume2 size={21} /> : <VolumeX size={21} />}
                </button>
                {!ticket ? (
                  <button
                    className="nav-item login"
                    title="Freiwilliges Profil für Freunde und Tagesstatistik"
                    aria-label={profile?.name ?? 'Mein Profil'}
                    onClick={() => showPanel('account')}
                  >
                    {profile ? <Avatar index={profile.avatar} size={26} /> : <UserRound size={20} />}
                    <span>{profile?.name ?? 'Profil'}</span>
                  </button>
                ) : (
                  <span className="room-badge">{ticket.code}</span>
                )}
              </nav>
            </header>
            <main>
              <AnimatePresence mode="wait" initial={false}>
                {!ticket ? (
                  <motion.div className="home" key="home" initial={enter} animate={show} exit={exit}>
                    <div
                      className="poster"
                      data-share-art="Schwindelblatt mit einem getarnten Chamäleon auf einem Ast."
                    >
                      <h1 aria-label="Schwindelblatt">
                        <Wordmark />
                      </h1>
                      <Chameleon />
                    </div>
                    <div className="start">
                      <form className="join" onSubmit={(e) => void enterRoom(e)}>
                        <p className="join-hint">
                          {joinMode === 'daily'
                            ? 'Tagesausgabe'
                            : joinMode === 'party'
                              ? 'Party · Name freiwillig'
                              : '3–8 Personen · Ohne Anmeldung'}
                        </p>
                        {joinMode === 'daily' && daily.name ? (
                          <p className="playername">Du spielst als {daily.name}</p>
                        ) : (
                          nameField
                        )}
                        <div className="field">
                          <input
                            aria-label="Raumcode"
                            ref={codeInput}
                            placeholder="Raumcode"
                            autoComplete="off"
                            autoCorrect="off"
                            autoCapitalize="characters"
                            spellCheck={false}
                            enterKeyHint="go"
                            value={code}
                            onChange={(e) => changeCode(e.target.value)}
                            onPaste={(e) => {
                              e.preventDefault()
                              changeCode(e.clipboardData.getData('text'))
                            }}
                          />
                          <button
                            className="field-tool"
                            type="button"
                            aria-label={code ? 'Raumcode löschen' : 'Code oder Link einfügen'}
                            title={code ? 'Raumcode löschen' : 'Code oder Link einfügen'}
                            onClick={() => {
                              if (code) {
                                changeCode('')
                                codeInput.current?.focus()
                              } else void pasteCode()
                            }}
                          >
                            {code ? <span className="cross">×</span> : <ClipboardPaste />}
                          </button>
                        </div>
                        {!panel && warning}
                        <button className="btn wide main-action" disabled={loading}>
                          {loading && !panel ? 'Einen Moment …' : 'Mitspielen'}
                        </button>
                      </form>
                      <button className="create-link" disabled={loading} onClick={() => showPanel('create')}>
                        Raum erstellen
                      </button>
                      {resume && (
                        <div>
                          <button
                            className="resume"
                            onClick={() => connect({ code: resume.code, secret: resume.secret })}
                          >
                            Zurück in Raum {resume.code} <ArrowRight size={16} />
                          </button>
                        </div>
                      )}
                      {daily.todayRoom && (
                        <div>
                          <button
                            className="resume"
                            onClick={() => void enterRoom(undefined, daily.todayRoom)}
                          >
                            Tagesausgabe fortsetzen <ArrowRight size={16} />
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ) : waiting ? (
                  <motion.div key="wait" className="wait" initial={enter} animate={show} exit={exit}>
                    <Avatar index={0} size={62} />
                    <h2>Raum wird geöffnet …</h2>
                    <button className="under" onClick={home}>
                      Abbrechen
                    </button>
                  </motion.div>
                ) : (
                  <motion.div key="table" className="table" initial={enter} animate={show} exit={exit}>
                    <Table link={link} home={home} />
                  </motion.div>
                )}
              </AnimatePresence>
            </main>
            <footer>
              {!ticket && (
                <button className="debug-entry" onClick={openDebug} title="Sofort mit drei Bots testen">
                  <Bug size={18} />
                  Debug-Modus<span>Alleine testen</span>
                </button>
              )}
              <div className="foot-links">
                <button onClick={() => showPanel('data')}>Spieldaten</button>
                {!ticket && (
                  <a
                    href="https://github.com/Yann1s2/schwindelblatt"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    GitHub
                  </a>
                )}
              </div>
            </footer>
            {(notice || (state && !online)) && (
              <p className="toast" role="status">
                {notice || 'Verbindung wird wiederhergestellt …'}
              </p>
            )}
            {panel && (
              <Modal close={() => showPanel(null)} key={panel}>
                {panel === 'rules' ? (
                  <Guide close={() => showPanel(null)} />
                ) : panel === 'data' ? (
                  <Privacy close={() => showPanel(null)} />
                ) : panel === 'account' ? (
                  <>
                    <Account
                      profile={profile}
                      onChange={(p) => {
                        profileRequest.current++
                        setProfile(p)
                        if (!p) refreshProfile()
                      }}
                      onResume={(r) => void enterRoom(undefined, r)}
                    />
                    {warning}
                  </>
                ) : panel === 'leave' ? (
                  <>
                    <h2 id="modal-heading">Raum verlassen?</h2>
                    <p className="muted">
                      {game && game.phase !== 'end' && !(game.phase === 'reveal' && game.index === 5)
                        ? 'Die Partie läuft für die anderen weiter. ' +
                          (state?.mode === 'party'
                            ? 'Dein Platz lässt sich danach nicht mehr öffnen.'
                            : 'Du kannst bis zur letzten Auflösung im selben Browser zurückkehren.')
                        : 'Du kehrst zur Startseite zurück.'}
                    </p>
                    <div className="pair">
                      <button className="btn secondary" onClick={() => showPanel(null)}>
                        Bleiben
                      </button>
                      <button
                        className="btn"
                        onClick={() => {
                          if (!game) send('leave')
                          home()
                        }}
                      >
                        Verlassen
                      </button>
                    </div>
                  </>
                ) : (
                  <form className="setup" onSubmit={(e) => void enterRoom(e)}>
                    <h2 id="modal-heading">Raum erstellen</h2>
                    <div className="segment">
                      {(['party', 'daily'] as const).map((m) => (
                        <button
                          type="button"
                          aria-pressed={mode === m}
                          key={m}
                          onClick={() => {
                            setMode(m)
                            setError('')
                          }}
                        >
                          {m === 'party' ? (
                            <>
                              <PartyPopper size={17} />
                              Party
                            </>
                          ) : (
                            <>
                              <CalendarDays size={17} />
                              Daily
                            </>
                          )}
                        </button>
                      ))}
                    </div>
                    {mode === 'daily' && daily.name ? (
                      <strong>Du spielst als {daily.name}</strong>
                    ) : (
                      <div>
                        {nameField}
                        <small>Ohne Eingabe würfeln wir dir einen Namen.</small>
                      </div>
                    )}
                    {mode === 'daily' ? (
                      <div className="daily-info">
                        <h3>Tagesausgabe</h3>
                        <p>
                          Alle Gruppen spielen dieselben sechs Fragen. Die erste Frage zählt als Tagesversuch.
                          Wer mindestens einmal blufft oder tippt und bei der letzten Auflösung dabei ist,
                          erhält 5 Münzen extra.
                        </p>
                        {daily.playedToday ? (
                          <p>
                            {daily.todayRoom
                              ? 'Du hast heute schon angefangen. Kehre in deinen Raum zurück.'
                              : 'Du hast heute schon gespielt. Um Mitternacht in Zürich geht es weiter.'}
                          </p>
                        ) : (
                          <p>
                            {profile
                              ? 'Du startest mit ' + profile.coins + ' Münzen.'
                              : 'Als Gast startest du mit 30 Münzen. Ein Versuch pro Browser und Tag.'}
                          </p>
                        )}
                      </div>
                    ) : (
                      <>
                        <details>
                          <summary>
                            Kategorien{' '}
                            <span>
                              {topics.length === 6 ? 'Alle sechs' : topics.length + ' von 6'}{' '}
                              <ChevronDown size={16} />
                            </span>
                          </summary>
                          <div className="topics">
                            {categories.map((c) => (
                              <button
                                type="button"
                                key={c}
                                aria-pressed={topics.includes(c)}
                                onClick={() =>
                                  setTopics(
                                    topics.includes(c) ? topics.filter((v) => v !== c) : [...topics, c],
                                  )
                                }
                              >
                                <Check size={15} />
                                {c}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            className="under"
                            onClick={() => setTopics(topics.length === 6 ? [] : categories)}
                          >
                            {topics.length === 6 ? 'Auswahl aufheben' : 'Alle wählen'}
                          </button>
                        </details>
                        <button
                          type="button"
                          className="ai"
                          role="switch"
                          aria-checked={ai}
                          onClick={() => setAi(!ai)}
                        >
                          <span>
                            Neue Fragen von Luna <small>Ergänzt den festen Fragenpool per KI.</small>
                          </span>
                          <i />
                        </button>
                      </>
                    )}
                    {warning}
                    <p className="minor">
                      OpenAI prüft deine Bluffs und korrigiert Tippfehler. Bitte gib keine persönlichen Daten
                      ein.
                    </p>
                    {mode === 'daily' && daily.playedToday ? (
                      <button
                        className="btn wide"
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          if (daily.todayRoom) void enterRoom(undefined, daily.todayRoom)
                          else showPanel('create')
                        }}
                      >
                        {daily.todayRoom ? 'Tagesausgabe fortsetzen' : 'Freie Party spielen'}
                        <ArrowRight size={19} />
                      </button>
                    ) : (
                      <button className="btn wide" disabled={loading || (mode === 'party' && !topics.length)}>
                        {loading ? 'Einen Moment …' : 'Raum öffnen'}
                        {!loading && <ArrowRight size={19} />}
                      </button>
                    )}
                  </form>
                )}
              </Modal>
            )}
          </>
        )}
      </div>
    </MotionConfig>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
