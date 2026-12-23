import { useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  BookOpen,
  CalendarDays,
  Check,
  Clock3,
  Layers,
  LogIn,
  LogOut,
  Plus,
  Users,
  UserRound,
  Volume2,
  VolumeX,
  ArrowRight,
  PartyPopper,
  ChevronDown,
  Code2,
} from 'lucide-react'
import { categories, type Mode, type Ticket, type Profile } from '../shared/protocol.ts'
import { api, chime, lastTicket, memory, remember, savedSeat, useRoom } from './api.ts'
import { Trio, Avatar } from './Art.tsx'
import { Account } from './Account.tsx'
import { Guide, Modal, Privacy } from './Guide.tsx'
import { Table } from './Table.tsx'
import './styles.css'

type Panel = 'create' | 'join' | 'rules' | 'data' | 'account' | 'leave' | null
const invite = new URLSearchParams(location.search).get('raum')?.toUpperCase().slice(0, 5) ?? ''
const previous = invite ? lastTicket(invite) : null
const enter = { opacity: 0, y: 12 }
const show = { opacity: 1, y: 0 }
const exit = { opacity: 0, y: -9 }

function App() {
  const [ticket, setTicket] = useState<Ticket | null>(previous)
  const [panel, setPanel] = useState<Panel>(invite && !previous ? 'join' : null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [back, setBack] = useState<Panel>(null)
  const [name, setName] = useState(memory.read('name', ''))
  const [code, setCode] = useState(invite)
  const [mode, setMode] = useState<Mode>('party')
  const [modeJoin, setModeJoin] = useState<Mode>()
  const [topics, setTopics] = useState(categories)
  const [ai, setAi] = useState(true)
  const [sound, setSound] = useState(memory.read('sound', true))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const link = useRoom(ticket, (reason) => {
    home()
    setNotice(reason)
  })
  const { state, online, send } = link
  const getProfile = () =>
    api<Profile | null>('profile')
      .then((p) => setProfile(p))
      .catch(() => setProfile(null))

  useEffect(() => {
    void getProfile()
  }, [])
  useEffect(() => {
    if (state?.saved) void getProfile()
  }, [state?.saved])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 5500)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    if (panel !== 'join' || code.length !== 5) {
      setModeJoin(undefined)
      return
    }
    let current = true
    void api<{ mode: Mode }>('info', { code })
      .then((v) => {
        if (current) setModeJoin(v.mode)
      })
      .catch(() => {})
    return () => {
      current = false
    }
  }, [code, panel])

  function showPanel(p: Panel) {
    setError('')
    setBack(null)
    setPanel(p)
    if (p === 'create') {
      setMode('party')
      setTopics(categories)
    }
    if (p === 'account') void getProfile()
  }
  function home() {
    if (state?.mode === 'daily') void getProfile()
    if (ticket?.secret === savedSeat()?.secret) memory.save('party', null)
    if (ticket) remember(null, ticket.code)
    history.replaceState(null, '', '/')
    setTicket(null)
    setCode('')
    showPanel(null)
  }
  function close() {
    if (back) {
      showPanel(back)
      if (back === 'create') setMode('daily')
      return
    }
    if (!ticket) history.replaceState(null, '', '/')
    showPanel(null)
  }
  function connect(t: Ticket) {
    remember(t, t.code)
    history.replaceState(null, '', '/?raum=' + t.code)
    setTicket(t)
    setPanel(null)
    setBack(null)
    chime([392, 523])
  }
  async function enterRoom(event?: FormEvent, restore?: string) {
    event?.preventDefault()
    if (loading) return
    const joining = !!restore || panel === 'join'
    setLoading(true)
    setError('')
    try {
      const room = restore || code
      const kind = joining
        ? restore
          ? 'daily'
          : (modeJoin ?? (await api<{ mode: Mode }>('info', { code: room })).mode)
        : mode
      if (kind === 'daily' && !profile) {
        setBack(panel)
        setPanel('account')
        return
      }
      const guest = name.trim() || profile?.name
      const resume = savedSeat()
      if (
        joining &&
        kind === 'party' &&
        resume?.code === room &&
        guest?.toLowerCase() === resume.name.toLowerCase()
      ) {
        connect({ code: room, secret: resume.secret })
        return
      }
      if (!guest && kind === 'party') throw new Error('Gib einen Spielnamen ein.')
      const t = await api<Ticket>(joining ? 'join' : 'create', {
        mode: kind,
        name: guest,
        code: room,
        categories: topics,
        ai,
        seen: memory.read('seen', []),
      })
      if (guest && kind === 'party') memory.save('name', guest)
      connect(t)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Versuch es nochmals.')
    } finally {
      setLoading(false)
    }
  }
  const resume = ticket ? null : savedSeat()
  const game = state?.game
  const join = panel === 'join'
  const daily = join ? modeJoin === 'daily' : mode === 'daily'
  const noticeError = error && (
    <p role="alert" className="warning">
      {error}
    </p>
  )
  const waiting = ticket && !state
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.26, ease: [0.22, 0.8, 0.24, 1] }}>
      <header>
        {ticket ? (
          <button className="nav-item" onClick={() => showPanel('leave')}>
            <LogOut size={19} /> Verlassen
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
            <button className="nav-item login" onClick={() => showPanel('account')}>
              {profile ? <Avatar index={profile.avatar} size={23} /> : <UserRound size={18} />}
              <span>{profile?.name ?? 'Anmelden'}</span>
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
              <Trio />
              <h1>Schwindelblatt</h1>
              <p className="tagline">Erfinde eine Lüge. Finde die Wahrheit.</p>
              <div className="actions">
                <button className="btn" onClick={() => showPanel('create')}>
                  <Plus size={23} />
                  Raum erstellen
                </button>
                <button className="btn secondary" onClick={() => showPanel('join')}>
                  <LogIn size={22} />
                  Raum beitreten
                </button>
              </div>
              <div className="facts">
                <span>
                  <Users />
                  3–8 Personen
                </span>
                <i />
                <span>
                  <Layers />6 Runden
                </span>
                <i />
                <span>
                  <Clock3 />
                  8–12 Min.
                </span>
              </div>
              {resume && (
                <div>
                  <button
                    className="resume"
                    onClick={() => connect({ code: resume.code, secret: resume.secret })}
                  >
                    Als {resume.name} in Raum {resume.code} zurück <ArrowRight size={16} />
                  </button>
                </div>
              )}
              {profile?.todayRoom && (
                <button
                  className="resume"
                  onClick={() => {
                    setCode(profile.todayRoom!)
                    showPanel('join')
                  }}
                >
                  Tagesausgabe fortsetzen <ArrowRight size={16} />
                </button>
              )}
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
          <a href="https://github.com/Yann1s2/schwindelblatt" target="_blank" rel="noopener noreferrer">
            <Code2 size={16} />
            GitHub
          </a>
        )}
        <button onClick={() => showPanel('data')}>Spieldaten</button>
      </footer>
      {(notice || (state && !online)) && (
        <p className="toast" role="status">
          {notice || 'Verbindung wird wiederhergestellt …'}
        </p>
      )}
      {panel && (
        <Modal close={close} key={panel}>
          {panel === 'rules' ? (
            <Guide close={close} />
          ) : panel === 'data' ? (
            <Privacy close={close} />
          ) : panel === 'account' ? (
            <>
              <Account
                profile={profile}
                onChange={(p) => {
                  setProfile(p)
                  if (p && back) close()
                }}
                onResume={(r) => void enterRoom(undefined, r)}
              />
              {noticeError}
            </>
          ) : panel === 'leave' ? (
            <>
              <h2 id="modal-heading">Raum verlassen?</h2>
              <p className="muted">
                {game && game.phase !== 'end' && !(game.phase === 'reveal' && game.index === 5)
                  ? 'Die Partie läuft für die anderen weiter. ' +
                    (state?.mode === 'party'
                      ? 'Dein Platz lässt sich danach nicht mehr öffnen.'
                      : 'Du kannst bis zur letzten Auflösung über dein Konto zurückkehren.')
                  : 'Du kehrst zur Startseite zurück.'}
              </p>
              <div className="pair">
                <button className="btn secondary" onClick={close}>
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
              <h2 id="modal-heading">{join ? 'Raum beitreten' : 'Raum erstellen'}</h2>
              {join ? (
                <label>
                  Raumcode
                  <input
                    value={code}
                    autoFocus
                    onChange={(e) => {
                      setError('')
                      setModeJoin(undefined)
                      setCode(
                        e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z2-9]/g, '')
                          .slice(0, 5),
                      )
                    }}
                    autoComplete="off"
                    autoCapitalize="characters"
                    placeholder="ABCDE"
                    className="code-input"
                    required
                    minLength={5}
                    maxLength={5}
                  />
                </label>
              ) : (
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
              )}
              {daily ? (
                <div className="daily-info">
                  <h3>Tagesausgabe</h3>
                  <p>
                    Alle Gruppen spielen heute dieselben sechs Fragen. Die erste Frage zählt als Tagesversuch.
                    Wer bis zum Schluss mitspielt, erhält 5 Münzen extra.
                  </p>
                  {profile?.playedToday && (
                    <p>
                      {profile.todayRoom
                        ? 'Du hast heute schon angefangen. Kehre in deinen Raum zurück.'
                        : 'Du hast heute schon gespielt. Um Mitternacht in Zürich geht es weiter.'}
                    </p>
                  )}
                  {profile ? (
                    <strong>
                      {profile.name} · {profile.coins} Münzen
                    </strong>
                  ) : (
                    <strong>Dafür benötigen alle ein Konto.</strong>
                  )}
                </div>
              ) : (
                <>
                  <label>
                    Dein Spielname
                    <input
                      maxLength={16}
                      required={!profile}
                      autoComplete="nickname"
                      autoFocus={!join}
                      placeholder={profile?.name || 'z. B. Mia'}
                      value={name}
                      onChange={(e) => {
                        setError('')
                        setName(e.target.value)
                      }}
                    />
                  </label>
                  {!join && (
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
                                setTopics(topics.includes(c) ? topics.filter((v) => v !== c) : [...topics, c])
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
                </>
              )}
              {noticeError}
              <p className="minor">
                OpenAI prüft deine Bluffs auf richtige Antworten. Bitte gib keine persönlichen Daten ein.
              </p>
              {daily && profile?.playedToday ? (
                <button
                  className="btn wide"
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    if (profile.todayRoom) void enterRoom(undefined, profile.todayRoom)
                    else showPanel('create')
                  }}
                >
                  {profile.todayRoom ? 'Tagesausgabe fortsetzen' : 'Freie Party spielen'}
                  <ArrowRight size={19} />
                </button>
              ) : (
                <button className="btn wide" disabled={loading || (!daily && !join && !topics.length)}>
                  {loading
                    ? 'Einen Moment …'
                    : daily && !profile
                      ? 'Anmelden'
                      : join
                        ? 'Beitreten'
                        : 'Raum öffnen'}
                  {!loading && <ArrowRight size={19} />}
                </button>
              )}
            </form>
          )}
        </Modal>
      )}
    </MotionConfig>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
