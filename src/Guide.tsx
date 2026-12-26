import { useEffect, useRef, type ReactNode } from 'react'
import { X, PenLine, Vote, Eye, Coins, Trophy, CalendarDays, Bug } from 'lucide-react'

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
        Drei bis acht Personen spielen auf eigenen Geräten. Ihr braucht kein Konto. Eine Person öffnet den
        Raum und teilt den Link, den QR-Code oder den fünfstelligen Raumcode. Lass das Namensfeld leer, wenn
        wir dir einen Gastnamen würfeln sollen.
      </p>
      <div className="guide">
        <section>
          <PenLine />
          <div>
            <h3>1. Erfindet eine Lüge</h3>
            <p>
              Du hast 35 Sekunden für eine glaubwürdige falsche Antwort mit höchstens 100 Zeichen. Zu nah an
              der Wahrheit? Versuch es noch einmal. Das Spiel gleicht die Schreibweise vor der Abstimmung an.
              Auch ohne Bluff darfst du tippen.
            </p>
          </div>
        </section>
        <section>
          <Vote />
          <div>
            <h3>2. Findet die Wahrheit</h3>
            <p>
              Zwischen den Lügen steckt die richtige Antwort. Wähle sie in 20 Sekunden aus und bestätige
              deinen Tipp. Dein eigener Bluff ist gesperrt. Alle Tipps bleiben bis zur Auflösung geheim.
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
              Die Spielleitung blättert weiter. Nach 15 Sekunden dürfen das alle. Wer nach sechs Fragen die
              meisten Punkte hat, gewinnt. Bei Gleichstand teilt ihr euch den Platz. Münzen zählen separat.
              Tippe oben auf den Pokal oder die Krone, um alle Plätze zu sehen.
            </p>
          </div>
        </section>
        <section>
          <CalendarDays />
          <div>
            <h3>Party oder Daily?</h3>
            <p>
              In der Party wählt ihr die Kategorien und könnt gleich eine Revanche spielen. Beim Daily
              bekommen alle Gruppen dieselben sechs Fragen. Ab der ersten Frage zählt dein Versuch. Du hast
              täglich einen Versuch pro Browser als Gast oder pro Konto, wenn du angemeldet bist. Um
              Mitternacht in Zürich wechselt die Ausgabe.
            </p>
            <p>
              In der Party und als Gast im Daily startest du mit 30 Münzen. Nur mit Konto nimmst du dein
              Guthaben ins nächste Daily mit. Wer mindestens einmal blufft oder tippt und bei der letzten
              Auflösung online ist, bekommt im Daily 5 Münzen extra.
            </p>
          </div>
        </section>
        <section>
          <Bug />
          <div>
            <h3>Alleine ausprobieren?</h3>
            <p>
              Öffne unten auf der Startseite den Debug-Modus. Drei Bots spielen sofort mit. In der Leiste oben
              kannst du die Uhr anhalten, eine Phase überspringen oder neu starten. Dein Tagesversuch bleibt
              frei.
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
            Der Browser merkt sich deinen Spielnamen, die Toneinstellung und bis zu 160 Fragen-IDs. Beim
            Betreten eines Raums sendet er diese IDs mit, damit sich Fragen in der Party seltener wiederholen.
            Der Tab merkt sich deinen Zugang. Zur letzten Party kannst du auch über die Startseite zurück, bis
            zu zwei Stunden nach der letzten Aktualisierung. «Verlassen» entfernt den Zugang.
          </p>
        </div>
        <div>
          <h3>Im Spielraum</h3>
          <p>
            Cloudflare speichert den Raum bis zwei Stunden nach der letzten Spielaktion. Alle im Raum sehen
            deinen Spielnamen und bei der Auflösung deinen Bluff und deinen Tipp. Gib keine persönlichen Daten
            ein.
          </p>
        </div>
        <div>
          <h3>Daily als Gast</h3>
          <p>
            Beim Beitritt oder Öffnen eines Daily-Raums erhältst du ein Cookie mit einer zufälligen Kennung.
            Es gilt 27 Stunden ab dem letzten Zutritt. So kannst du die heutige Ausgabe im selben Browser
            fortsetzen. Wenn du das Cookie löschst, geht diese Möglichkeit verloren.
          </p>
          <p>
            Ab der ersten Frage speichert der Server einen Prüfwert der Kennung, deinen Gastnamen, Datum,
            Raumcode und Spielstatus. Die Löschung ist für 00.00 Uhr UTC zwei Kalendertage nach dem Datum der
            Ausgabe geplant. Es entsteht kein Konto und kein dauerhafter Punktestand.
          </p>
        </div>
        <div>
          <h3>KI-Prüfung</h3>
          <p>
            In Party und Daily kann OpenAI Tippfehler korrigieren und deinen Bluff mit der Wahrheit
            vergleichen. Erst beim Abschicken senden wir Frage, Lösung, Varianten und Blufftext an OpenAI.
            Deinen Spielnamen und deine Kontodaten senden wir dabei nicht mit. Bei Ausfällen oder
            ausgeschöpftem Tageslimit prüft der Spielserver bekannte Varianten und vereinheitlicht die
            Schreibweise lokal.
          </p>
        </div>
        <div>
          <h3>Dein Konto</h3>
          <p>
            Ein Konto ist freiwillig. Der Server speichert Spielname, Avatar, Passwortprüfwert,
            Freundschaften, Münzen und Daily-Ergebnisse. Freunde sehen deine Wochenpunkte und deine Serie. Ein
            Cookie hält dich bis zu 30 Tage angemeldet. Abmelden beendet die Sitzung.
          </p>
        </div>
        <div>
          <h3>Debug-Modus</h3>
          <p>
            Die Testpartie mit drei Bots läuft nur in diesem Tab. Deine Eingaben bleiben dort. Beim Beenden
            oder Neuladen verschwindet die Partie. Dein Profil und dein Fragenverlauf bleiben unverändert.
          </p>
        </div>
      </div>
      <button className="btn wide" onClick={close}>
        Schliessen
      </button>
    </>
  )
}
