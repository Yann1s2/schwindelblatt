import { useEffect, useRef, type ReactNode } from 'react'
import { X, PenLine, Vote, Eye, Coins, Trophy, CalendarDays } from 'lucide-react'

export function Modal({ close, children }: { close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-heading"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-inner">
        <button type="button" className="icon close" aria-label="Schliessen" onClick={close}>
          <X size={21} />
        </button>
        {children}
      </div>
    </dialog>
  )
}

export function Guide({ close }: { close: () => void }) {
  return (
    <>
      <h2 id="modal-heading">Spielregeln</h2>
      <p className="muted">
        Drei bis acht Personen spielen auf eigenen Geräten. Teilt den Raumcode oder den Einladungslink.
      </p>
      <div className="guide">
        <section>
          <PenLine />
          <div>
            <h3>1. Erfindet eine Lüge</h3>
            <p>
              Schreib in 35 Sekunden eine falsche Antwort mit höchstens 100 Zeichen. Je glaubwürdiger, desto
              besser. Wer zu spät ist, darf trotzdem tippen.
            </p>
          </div>
        </section>
        <section>
          <Vote />
          <div>
            <h3>2. Findet die Wahrheit</h3>
            <p>
              Eine Antwort ist richtig. Tippe innerhalb von 20 Sekunden auf eine fremde Antwort. Alle Tipps
              bleiben bis zur Auflösung geheim.
            </p>
          </div>
        </section>
        <section>
          <Eye />
          <div>
            <h3>3. Deckt die Lügen auf</h3>
            <p>
              Ein Treffer bringt <b>5 Punkte</b>. Für jede Person, die deine Lüge glaubt, bekommst du{' '}
              <b>3 Punkte</b>. Bei gleichen Lügen bekommt jede beteiligte Person die vollen Punkte.
            </p>
          </div>
        </section>
        <section>
          <Coins />
          <div>
            <h3>Was bringt ein Einsatz?</h3>
            <p>
              Jeder Punkt bringt auch eine Münze. Setze freiwillig 0, 2, 5 oder 10 Münzen. Bei einem Treffer
              gewinnst du den Einsatz dazu, sonst verlierst du ihn. Ohne Tipp verlierst du nichts.
            </p>
          </div>
        </section>
        <section>
          <Trophy />
          <div>
            <h3>Wer gewinnt?</h3>
            <p>
              Die Spielleitung blättert weiter, nach 15 Sekunden dürfen alle. Nach sechs Fragen gewinnt, wer
              die meisten Punkte hat. Gleichstände teilen sich den Platz. Münzen zählen separat.
            </p>
          </div>
        </section>
        <section>
          <CalendarDays />
          <div>
            <h3>Party oder Tagesausgabe?</h3>
            <p>
              In der Party starten alle mit 30 Münzen. Im Daily bleibt dein Guthaben erhalten. Alle Gruppen
              spielen dieselben sechs Fragen, einmal pro Tag und Konto. Um Mitternacht in Zürich wechselt die
              Ausgabe.
            </p>
          </div>
        </section>
      </div>
      <button className="btn wide" onClick={close}>
        Verstanden
      </button>
    </>
  )
}
export function Privacy({ close }: { close: () => void }) {
  return (
    <>
      <h2 id="modal-heading">Spieldaten</h2>
      <div className="guide">
        <div>
          <h3>Auf deinem Gerät</h3>
          <p>
            Dieser Browser merkt sich deinen Gastnamen, die Toneinstellung und die letzten 160 Fragen-IDs. Der
            Zugang zum letzten Party-Raum bleibt bis zu zwei Stunden nutzbar. Mit «Verlassen» entfernst du
            ihn. Den Daily-Zugang speichert der Tab.
          </p>
        </div>
        <div>
          <h3>Im Spielraum</h3>
          <p>
            Cloudflare speichert die Partie bis zwei Stunden nach der letzten Spielaktion. Alle im Raum sehen
            bei der Auflösung deine Antwort und deinen Tipp. Gib keine persönlichen Daten ein.
          </p>
        </div>
        <div>
          <h3>KI-Prüfung</h3>
          <p>
            Zur Prüfung eines Bluffs senden wir die Frage, die Lösung mit Varianten und deinen Antworttext an
            OpenAI. Name und Kontodaten bleiben dabei draussen. Bei Ausfällen oder ausgeschöpftem Tageslimit
            prüft der Spielserver nur bekannte Schreibweisen.
          </p>
        </div>
        <div>
          <h3>Dein Konto</h3>
          <p>
            Ein Konto ist freiwillig. Der Server speichert Spielname, Passwortprüfwert, Freundschaften und
            Daily-Ergebnisse. Ein Sitzungs-Cookie meldet dich bis zu 30 Tage lang an. Abmelden beendet die
            Sitzung.
          </p>
        </div>
      </div>
      <button className="btn wide" onClick={close}>
        Schliessen
      </button>
    </>
  )
}
