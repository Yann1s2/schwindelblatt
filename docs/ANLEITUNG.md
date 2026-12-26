# Schwindelblatt spielen und entwickeln

[Zurück zum README](../README.md) · [Spiel öffnen](https://schwindelblatt.pages.dev/) · [Mit Bots testen](https://schwindelblatt.pages.dev/?debug=1)

## Gemeinsam starten

Drei bis acht Personen spielen im eigenen Browser. Ein Konto ist freiwillig.

- **Einladen** – Wähle **Raum erstellen**, dann **Party** oder **Daily** und **Raum öffnen**. Teile den Link oder den fünfstelligen Code. Vor Ort könnt ihr den QR-Code scannen. Tippe darauf, um ihn zu vergrössern. Sind alle online, wähle **Partie starten**. Auch die Spielleitung rät mit.
- **Beitreten** – Öffne die Einladung. Alternativ kannst du den Link oder Code ins Feld **Raumcode** einfügen. Tippe auf **Mitspielen**.
- **Name** – Wähle einen im Raum freien Gastnamen mit 1–16 Zeichen. Der Würfel schlägt einen vor. Ein leeres Feld füllt das Spiel automatisch aus. Angemeldet spielst du im Daily mit deinem Kontonamen.

## Spielregeln

| Phase | Was du tun kannst |
| --- | --- |
| Bluffen · 35 s | Erfinde eine falsche Antwort mit höchstens 100 Zeichen. Ist sie zu nah an der Wahrheit, kannst du es erneut versuchen. |
| Tippen · 20 s | Wähle geheim eine fremde Antwort und bestätige deinen Tipp. Du darfst auch ohne eigenen Bluff tippen. |
| Auflösen | Ihr seht die Lösung, die Erklärung und wer auf welchen Bluff getippt hat. |
| Weiter | Die Spielleitung kann sofort weiterblättern. Nach 15 Sekunden dürfen das alle. |

Sobald alle abgegeben haben, endet die Phase. Gleiche Bluffs erscheinen einmal. Alle, die diesen Bluff geschrieben haben, erhalten die vollen Punkte. Bei weniger als vier Optionen ergänzt das Spiel falsche Antworten.

Die Leiste oben zeigt den aktuellen Schritt. Tippe auf den Pokal oder die Krone, um alle Plätze zu sehen. Die Uhr läuft weiter. Nach der Auflösung siehst du neben deinem Punktestand den Zuwachs der Runde. Ein Pfeil zeigt, um wie viele Plätze du aufgestiegen bist.

**Wertung.** Die richtige Wahl bringt 5 Punkte, jede getäuschte Person 3 Punkte. Nach sechs Runden gewinnt die höchste Punktzahl. Bei Gleichstand teilt ihr euch den Platz.

**Münzen.** Pro Punkt erhältst du eine Münze. Setze beim Tippen freiwillig 0, 2, 5 oder 10 Münzen. Bei einem Treffer gewinnst du den Einsatz dazu, sonst verlierst du ihn. Ohne Tipp verlierst du nichts. Münzen haben keinen Geldwert und zählen für die Rangliste nicht mit.

> Du tippst richtig, täuschst zwei Leute und setzt 5 Münzen. Das bringt 5 + 2 × 3 = 11 Punkte und 11 + 5 = 16 Münzen. Aus 30 Münzen werden 46.

## Party und Daily

| | Party | Daily als Gast | Daily mit Konto |
| --- | --- | --- | --- |
| Fragen | Kategorien frei wählen | Heutige sechs Fragen | Dieselben Tagesfragen |
| Wiederholen | Revanche im Raum | Ein Versuch pro Browserprofil und Tag | Ein Versuch pro Konto und Tag |
| Münzen | 30 pro Partie | 30 pro Tag | Anfangs 30, danach Übertrag |
| Rangliste | Gruppe | Gruppe | Gruppe und Wochenpunkte im Freundeskreis |

In der **Party** könnt ihr eine oder mehrere Kategorien wählen. Zur Auswahl stehen Wörter, Erfindungen, Tiere, Sprache, Geografie und Weltraum.

Im **Daily** können Gäste und angemeldete Personen zusammenspielen. Ab der ersten Frage zählt der Versuch. Wer mindestens einmal blufft oder tippt und bei der letzten Auflösung online ist, bekommt 5 Münzen extra. Um Mitternacht in Zürich wechselt die Ausgabe.

Über **Profil** kannst du vor dem Daily ein Konto für Statistik, Serie, Avatare und Freunde anlegen. Die Woche beginnt am Montag. Frühere Gastspiele bleiben separat. Frage Freunde nach ihrem Kontonamen, denn Gastnamen können gleich lauten. Zum Anmelden brauchst du Spielname und Passwort. Eine Wiederherstellung per E-Mail ist nicht möglich.

### Verbindung verloren?

Der Browser versucht automatisch, dich wieder zu verbinden. Bei Bedarf lade denselben Tab neu.

- **Party** – Wähle im selben Browser **Zurück in Raum …**. Mit **Verlassen** gibst du den Zugang auf.
- **Daily** – Wähle **Tagesausgabe fortsetzen**. Du brauchst dasselbe Konto oder als Gast dasselbe Browserprofil mit Gast-Cookie. Du kannst bis zur letzten Auflösung der heutigen Ausgabe zurückkehren.

### Debug-Modus

In der [Testpartie](https://schwindelblatt.pages.dev/?debug=1) spielen Lea, Noah und Mia sechs feste Übungsfragen mit dir. Beim ersten Bluff fallen alle drei Bots auf dich herein. Probiere «Ein Werkzeug zum Glätten von Buchrücken» und schau, woher die 9 Bluffpunkte kommen.

Mit **Pause** stoppst du Uhr und Bots. Eingaben bleiben möglich. **Phase weiter** überspringt den aktuellen Schritt. Die Rundenauswahl setzt die Wertung auf 0 Punkte und 30 Münzen zurück. Der runde Pfeil startet neu, **×** beendet den Test.

Die Testpartie verwendet die [Spielregeln](../server/game.ts) des Mehrspielermodus. Sie läuft lokal im Tab, ohne Serverraum oder KI. Neuladen löscht den Teststand. Konto, Tagesversuch und Fragenverlauf bleiben unverändert.

## Spieldaten

| Ort | Gespeicherte Daten |
| --- | --- |
| Browser | Spielname, Ton, bis zu 160 Fragen-IDs und Raumzugang im Tab. Zur letzten Party bleibt der Zugang bis zu zwei Stunden nach der letzten Aktualisierung bestehen. |
| Cloudflare | Raum, Namen, Antworten, Tipps und Ergebnisse bis zwei Stunden nach der letzten Spielaktion. |
| Daily als Gast | Das für JavaScript gesperrte Cookie `sb_guest` enthält eine zufällige Kennung und gilt 27 Stunden ab dem letzten Zutritt. Nach Löschen des Cookies oder Profilwechsel erkennt der Server dich nicht mehr. |
| Gastversuch | Ab Spielstart speichert der Server Prüfwert der Kennung, Name, Datum, Raumcode und Abschlussstatus. Die Löschung ist für 00.00 Uhr UTC zwei Kalendertage nach dem Ausgabedatum geplant. |
| Konto | Spielname, Passwortprüfwert, Avatar, Freundschaften und Daily-Fortschritt. Das Cookie `sb_user` gilt bis zu 30 Tage. Abmelden beendet die Sitzung. |

### Fragen und KI

Die [72 festen Fragen](../server/questions.ts) enthalten Quellen, Erklärungen, Lösungsvarianten und Ablenkungen. Daily zieht je eine Frage pro Kategorie. Nach zwölf Ausgaben kommen die am längsten ungenutzten Fragen wieder dran. Die Party bevorzugt anhand der übermittelten Fragen-IDs Karten, die in der Gruppe niemand kürzlich gesehen hat. Wiederholungen sind möglich.

**Bitte keine persönlichen Daten in Bluffs schreiben.** Beim Abschicken prüft der Server zuerst die bekannten Lösungen. Für die weitere Prüfung erhält OpenAI Frage, Lösung, Varianten und Blufftext. Spielname und Kontodaten bleiben beim Spielserver. [Luna](../server/luna.ts) prüft in einer einzigen Anfrage, ob der Bluff richtig ist, und schlägt bei Bedarf eine Rechtschreibkorrektur vor. Die Ausgabe ist auf 128 Tokens begrenzt. Identische Bluffs im selben Raum teilen sich während der Runde das Prüfergebnis.

Der Server prüft die Wortfolge und verwirft unter anderem grössere Änderungen und geänderte Zahlen oder Verneinungen. Alle Antwortkarten durchlaufen dieselbe abschliessende Formatierung. Bei mehrdeutigen Wörtern können Fehler bleiben.

**Neue Fragen von Luna** steuert nur die Generierung in der Party. Bis zu drei rechtzeitig geprüfte KI-Fragen können Karten der Runden 4–6 ersetzen. Die Auflösung kennzeichnet sie. KI kann sich bei Fakten und Umschreibungen irren. Die Antwortprüfung gilt in Party und Daily. Bei Ausfällen, fehlendem Schlüssel oder ausgeschöpftem Limit bleiben fester Fragenpool, lokaler Abgleich und einheitliche Formatierung verfügbar.

Der Fragenpool im Repository ist öffentlich. Im Spiel bleiben Lösungen und fremde Tipps bis zur Auflösung geheim.

## Lokal entwickeln

Du brauchst Node.js 22.20 oder eine kompatible neuere Version mit npm. Starte den Worker im ersten Terminal.

```sh
git clone https://github.com/Yann1s2/schwindelblatt.git
cd schwindelblatt
npm ci
npm run server
```

Starte im zweiten Terminal im selben Verzeichnis `npm run dev`. Öffne die angezeigte Vite-Adresse, gewöhnlich [localhost:5173](http://localhost:5173). Vite leitet HTTP und WebSockets unter `/api` an Port 8787 weiter. Nutze getrennte Browserprofile für mehrere Daily-Plätze auf einem Gerät. Für den [Debug-Modus](http://localhost:5173/?debug=1) genügt nach der Installation der Vite-Server.

Optional liest Wrangler `OPENAI_API_KEY` aus der ignorierten Datei `server/.dev.vars`. Verwende für Geheimnisse nie das Präfix `VITE_`.

### Tests

| Befehl | Prüfung |
| --- | --- |
| `npm test` | Regeln, Debug-Modus, simulierte KI-Antworten, Konten und zwei komplette Daily-Partien mit Miniflare. Auch Wiederaufnahme, konkurrierende Starts, Tageswechsel und Löschung. |
| `npm run build` | TypeScript, Produktionsversion und Linkvorschau. |
| `node scripts/smoke.mjs` | Sechs Runden über drei WebSockets und Revanche. Benötigt den Worker. Optional folgt eine veröffentlichte URL. |

Mit aktivem KI-Schlüssel können Mehrspielertests kostenpflichtige Anfragen auslösen, beim [Smoke-Test](../scripts/smoke.mjs) bis zu 18 Antwortprüfungen.

Die [Browsertests](../scripts/browser.mjs) prüfen nacheinander den Debug-Modus, Party und Daily mit drei Browserprofilen sowie eine volle Party mit langen Antworten in WebKit. Starte dazu beide Server und passe bei Bedarf den Vite-Port an.

```sh
npx playwright install chromium webkit
node scripts/browser.mjs http://127.0.0.1:5173
MODE=all node scripts/browser.mjs http://127.0.0.1:5173
WEBKIT=1 MODE=party PLAYERS=8 node scripts/browser.mjs http://127.0.0.1:5173
```

## Cloudflare und GitHub

Ein Push auf `main` startet zwei Builds.

| Dienst | Konfiguration | Veröffentlichung |
| --- | --- | --- |
| Pages · schwindelblatt | [wrangler.jsonc](../wrangler.jsonc) | `npm run build` nach `dist` |
| Worker · schwindelblatt-api | [server/wrangler.jsonc](../server/wrangler.jsonc) | `npm run check` und `npm run deploy:server` |

Das Service Binding `GAME` verbindet die Pages Function mit dem privaten Worker. [Room](../server/room.ts) verwaltet Spielstand, WebSockets und Fristen. [Accounts](../server/accounts.ts) speichert Konten und Tagesversuche in SQLite. [Editor](../server/deck.ts) koordiniert Tagesfragen und die globalen KI-Zähler. [Der Serverstatus](https://schwindelblatt.pages.dev/api/health) zeigt, ob ein Schlüssel konfiguriert ist.

Für eine eigene Installation stellst du zuerst den Worker bereit, setzt optional den Schlüssel und verbindest danach Pages im selben Konto über `GAME`.

```sh
npx wrangler login
npm run deploy:server
npx wrangler secret put OPENAI_API_KEY --config server/wrangler.jsonc
```

Pro Zürcher Kalendertag gelten standardmässig höchstens 1 200 Bluffprüfungen und 50 Generierungen mit je einer möglichen Nachprüfung. Beide Grenzen lassen sich separat bis auf 0 senken. Sie begrenzen die Anzahl der Anfragen. Die Kosten hängen vom Verbrauch ab.

### Gestaltung und Linkvorschau

- [Chamäleon und Avatare](../src/Art.tsx) · [Schriftzug](../src/Wordmark.tsx) · [Runden und Rangliste](../src/Progress.tsx) · [Animationen](../src/progress.css) · [Gestaltung](../src/jungle.css) · [Grundstile](../src/styles.css) · [Übungsfragen und Bots](../src/debug.ts) · [Debug-Leiste](../src/DebugPlay.tsx)
- Bei jedem Build rendert [Playwright](../scripts/share.mjs) das Motiv mit `data-share-art` und den Hintergrund als `dist/share.jpg` in 1200 × 630 Pixeln. Beim ersten Mal lädt der Build Chromium. [share.css](../scripts/share.css) legt den Ausschnitt fest. Der Build läuft ohne Spielserver und KI-Schlüssel.
- Behalte bei einem neuen Motiv die Markierung bei und aktualisiere den Alternativtext. Titel und Beschreibung kommen aus [index.html](../index.html). Der Build ergänzt Open Graph und die grosse X-Karte. Für eine eigene Domain setze `SITE_URL` beim Pages-Build auf den HTTPS-Ursprung.
- Ändert sich das Bild, erhalten die Bildadresse und neue Einladungen automatisch eine neue Versionskennung. Der Code bleibt im Link. Spielernamen und Antworten erscheinen nicht im Bild. Bereits versandte Nachrichten können das frühere Bild behalten. Alte Raumlinks ohne Kennung bleiben gültig.
