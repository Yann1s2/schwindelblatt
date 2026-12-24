import { useState, type FormEvent } from 'react'
import {
  ArrowRight,
  Check,
  Coins,
  Eye,
  EyeOff,
  Flame,
  LockKeyhole,
  LogOut,
  Pencil,
  RefreshCw,
  Undo2,
  UserPlus,
  UserRoundMinus,
  X,
} from 'lucide-react'
import type { Profile } from '../shared/protocol.ts'
import { api } from './api.ts'
import { Avatar } from './Art.tsx'
import './account.css'

type AccountProps = {
  profile: Profile | null
  onChange: (p: Profile | null) => void
  onResume: (code: string) => void
}

const pages = ['Statistik', 'Freunde', 'Avatare'] as const
type Page = (typeof pages)[number]
const days = (count: number) => (count === 1 ? '1 Tag' : count + ' Tage')

export function Account({ profile, onChange, onResume }: AccountProps) {
  const [signup, setSignup] = useState(false)
  const [visible, setVisible] = useState(false)
  const [page, setPage] = useState<Page>('Statistik')
  const [error, setError] = useState('')
  const [pending, setPending] = useState('')
  const [remove, setRemove] = useState('')
  const [contact, setContact] = useState('')

  async function send(action: string, data = {}) {
    if (pending) return
    setError('')
    setPending(action)
    try {
      if (action === 'logout') {
        await api('logout', {})
        setPage('Statistik')
        setContact('')
        setRemove('')
        setSignup(false)
        onChange(null)
      } else {
        const updated = await api<Profile>(action, data)
        setRemove('')
        if (action === 'login' || action === 'register') setVisible(false)
        onChange(updated)
        return true
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Das hat nicht geklappt. Versuch es erneut.')
    } finally {
      setPending('')
    }
  }

  function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void send(signup ? 'register' : 'login', { name: form.get('name'), password: form.get('password') })
  }

  function select(next: Page) {
    setError('')
    setRemove('')
    setPage(next)
    if (next === 'Freunde') void send('profile')
  }

  const alert = error && (
    <p className="account-error" role="alert">
      {error}
    </p>
  )
  const busy = !!pending
  if (!profile) {
    return (
      <div className="account-panel">
        <h2 id="modal-heading">{signup ? 'Konto erstellen' : 'Anmelden'}</h2>
        <p className="account-hint">
          Party und Daily kannst du als Gast spielen. Melde dich vor dem Daily an, um dein Guthaben zu
          behalten und deine Wochenpunkte mit Freunden zu vergleichen.
        </p>
        <form className="account-form" onSubmit={authenticate} aria-busy={busy}>
          <label>
            Spielname
            <input
              name="name"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Dein Name"
              minLength={2}
              maxLength={16}
              required
              readOnly={busy}
            />
          </label>
          {signup && (
            <p className="account-help">
              2–16 Buchstaben oder Zahlen. Ab dem zweiten Zeichen sind auch - und _ erlaubt. Deine bisherigen
              Partien als Gast bleiben getrennt.
            </p>
          )}
          <div>
            <label htmlFor="account-password">Passwort</label>
            <div className="account-password">
              <input
                id="account-password"
                name="password"
                autoComplete={signup ? 'new-password' : 'current-password'}
                type={visible ? 'text' : 'password'}
                placeholder={signup ? 'Mindestens 8 Zeichen' : 'Dein Passwort'}
                minLength={8}
                maxLength={128}
                required
                readOnly={busy}
              />
              <button
                type="button"
                className="icon"
                aria-label={visible ? 'Passwort verbergen' : 'Passwort anzeigen'}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>
          {signup && (
            <p className="account-help">
              Bewahre dein Passwort gut auf. Du kannst es nicht per E-Mail zurücksetzen.
            </p>
          )}
          {alert}
          <button className="btn wide" disabled={busy}>
            {busy ? 'Einen Moment …' : signup ? 'Konto erstellen' : 'Anmelden'}
            {!busy && <ArrowRight size={18} />}
          </button>
        </form>
        <div className="account-switch">
          <span>{signup ? 'Schon dabei?' : 'Neu hier?'}</span>
          <button
            disabled={busy}
            onClick={() => {
              setSignup(!signup)
              setVisible(false)
              setError('')
            }}
          >
            {signup ? 'Anmelden' : 'Konto erstellen'}
          </button>
        </div>
      </div>
    )
  }

  const stats = [
    ['Wochenpunkte', profile.weekPoints],
    ['Serie', days(profile.streak)],
    ['Punkte gesamt', profile.points],
    ['Dailys beendet', profile.games],
    ['Richtige Tipps', profile.hits],
    ['Leute getäuscht', profile.fooled],
  ] as const

  return (
    <div className="account-panel">
      <div className="account-identity">
        <button
          className="account-face"
          disabled={busy}
          onClick={() => select('Avatare')}
          aria-label="Avatar ändern"
        >
          <Avatar index={profile.avatar} size={56} />
          <span className="account-badge">
            <Pencil size={11} />
          </span>
        </button>
        <div>
          <h2 id="modal-heading">{profile.name}</h2>
          <span>
            <Coins size={16} /> {profile.coins} {profile.coins === 1 ? 'Münze' : 'Münzen'}
          </span>
        </div>
      </div>

      <div className="account-sections" role="group" aria-label="Kontobereich">
        {pages.map((title) => (
          <button key={title} aria-pressed={page === title} disabled={busy} onClick={() => select(title)}>
            {title}
            {title === 'Freunde' && profile.incoming.length > 0 && <span aria-label="Neue Anfrage" />}
          </button>
        ))}
        <i aria-hidden style={{ transform: `translateX(${pages.indexOf(page) * 100}%)` }} />
      </div>
      {alert}

      <div className="account-body" key={page} aria-busy={busy}>
        {page === 'Statistik' && (
          <>
            <dl className="account-stats">
              {stats.map(([label, count]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{count}</dd>
                </div>
              ))}
            </dl>
            {profile.todayRoom ? (
              <button className="btn wide" disabled={busy} onClick={() => onResume(profile.todayRoom!)}>
                Zurück ins Daily <ArrowRight size={18} />
              </button>
            ) : (
              <p className="account-hint">
                {profile.playedToday
                  ? 'Heute hast du schon gespielt. Ab Mitternacht in Zürich wartet das nächste Daily.'
                  : 'Spiel das Daily an mehreren Tagen in Folge, um deine Serie auszubauen.'}
              </p>
            )}
          </>
        )}

        {page === 'Avatare' && (
          <>
            <div className="account-avatars" role="group" aria-label="Avatar auswählen">
              {Array.from({ length: 8 }, (_, index) => {
                const locked = index >= profile.unlocked
                const current = index === profile.avatar
                return (
                  <button
                    key={index}
                    disabled={locked || busy}
                    aria-pressed={current}
                    aria-label={`Avatar ${index + 1}${locked ? ' gesperrt' : ''}`}
                    onClick={() => !current && void send('avatar', { avatar: index })}
                  >
                    <Avatar index={index} size={48} />
                    {(locked || current) && (
                      <span className="account-badge">
                        {locked ? <LockKeyhole size={12} /> : <Check size={13} />}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            <p className="account-hint">
              {profile.unlocked === 8
                ? 'Du hast alle acht Avatare freigespielt.'
                : 'Mit jedem abgeschlossenen Daily schaltest du einen weiteren Avatar frei.'}
            </p>
          </>
        )}

        {page === 'Freunde' && (
          <>
            <form
              className="account-add"
              onSubmit={async (e) => {
                e.preventDefault()
                if (await send('friend', { name: contact })) setContact('')
              }}
            >
              <label htmlFor="account-contact">Freundschaft anfragen</label>
              <input
                id="account-contact"
                placeholder="Spielname"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                required
                minLength={2}
                maxLength={16}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                readOnly={busy}
              />
              <button className="btn" aria-label="Anfrage senden" disabled={busy || !contact.trim()}>
                <UserPlus size={19} />
              </button>
            </form>
            <div className="account-list-title">
              <h3>Freunde ({profile.friends.length})</h3>
              <button
                className="icon"
                disabled={busy}
                aria-label="Freunde aktualisieren"
                onClick={() => void send('profile')}
              >
                <RefreshCw className={pending === 'profile' ? 'account-spin' : ''} size={17} />
              </button>
            </div>
            {!profile.incoming.length && !profile.outgoing.length && !profile.friends.length && (
              <p className="account-hint">
                Frag die andere Person nach ihrem Kontonamen. Gastnamen können gleich lauten. Sobald ihr
                befreundet seid, seht ihr hier eure Wochenpunkte und Serien.
              </p>
            )}
            {profile.incoming.map((name) => (
              <div className="account-row" key={name}>
                <div>
                  <strong>{name}</strong>
                  <small>Neue Anfrage</small>
                </div>
                <button
                  className="icon"
                  disabled={busy}
                  aria-label={`Anfrage von ${name} annehmen`}
                  onClick={() => void send('friend', { name })}
                >
                  <Check size={19} />
                </button>
                <button
                  className="icon"
                  disabled={busy}
                  aria-label={`Anfrage von ${name} ablehnen`}
                  onClick={() => void send('removeFriend', { name })}
                >
                  <X size={18} />
                </button>
              </div>
            ))}
            {profile.outgoing.map((name) => (
              <div className="account-row" key={name}>
                <div>
                  <strong>{name}</strong>
                  <small>Anfrage gesendet</small>
                </div>
                <button
                  className="icon"
                  disabled={busy}
                  aria-label={`Anfrage an ${name} zurückziehen`}
                  onClick={() => void send('removeFriend', { name })}
                >
                  <Undo2 size={18} />
                </button>
              </div>
            ))}
            {profile.friends.map(({ name, avatar, weekPoints, streak }) => (
              <div className="account-row" key={name}>
                <span>
                  <Avatar index={avatar} size={36} />
                </span>
                <div>
                  <strong>{name}</strong>
                  <small>
                    {remove === name ? (
                      'Entfernen?'
                    ) : (
                      <>
                        <span>{weekPoints} Pkt. diese Woche</span>
                        <span>
                          <Flame size={13} /> {days(streak)}
                        </span>
                      </>
                    )}
                  </small>
                </div>
                {remove === name ? (
                  <>
                    <button
                      className="icon"
                      disabled={busy}
                      aria-label={`${name} endgültig entfernen`}
                      onClick={() => void send('removeFriend', { name })}
                    >
                      <Check size={19} />
                    </button>
                    <button
                      className="icon"
                      disabled={busy}
                      aria-label="Abbrechen"
                      onClick={() => setRemove('')}
                    >
                      <X size={18} />
                    </button>
                  </>
                ) : (
                  <button
                    className="icon"
                    aria-label={`${name} entfernen`}
                    disabled={busy}
                    onClick={() => setRemove(name)}
                  >
                    <UserRoundMinus size={18} />
                  </button>
                )}
              </div>
            ))}
          </>
        )}
      </div>
      <button className="account-logout" disabled={busy} onClick={() => void send('logout')}>
        <LogOut size={15} /> Abmelden
      </button>
    </div>
  )
}
