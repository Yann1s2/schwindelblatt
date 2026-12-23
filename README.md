# Schwindelblatt

**[Jetzt spielen](https://schwindelblatt.pages.dev)** · 3–8 Personen · 6 Runden · ca. 8–12 Minuten

Was ist ein Kalfaktor? Vielleicht ein Werkzeug zum Glätten von Buchrücken? Oder ein warmer Fallwind in den Alpen? Bei Schwindelblatt schreiben deine Freunde die falschen Antworten selbst. Punkte gibt es für die richtige Wahl und für jede Person, die auf deinen Bluff hereinfällt.

## Eine Partie starten

1. Öffne [Schwindelblatt](https://schwindelblatt.pages.dev) auf dem Handy, Tablet oder Laptop. Wähle **Raum erstellen → Party** und gib deinen Spielnamen ein.
2. Wähle bei Bedarf Kategorien. Die freie Party geht ohne Konto. Mit dem Schalter **Neue Fragen von Luna** können später in der Partie zusätzliche KI-Fragen erscheinen.
3. Teile den Link, den fünfstelligen Code oder den QR-Code. Alle benutzen ihren eigenen Browser. Wer den Raum eröffnet, spielt mit und kennt die Lösung ebenfalls nicht.
4. Sobald drei bis acht Personen online sind, kann die Spielleitung starten.

## So läuft eine Runde

| Phase | Aufgabe |
| --- | --- |
| Erfinden · 35 s | Schreib eine plausible Falschantwort mit höchstens 100 Zeichen. Eine erkannte richtige Antwort kannst du ersetzen. |
| Tippen · 20 s | Wähle geheim eine fremde Antwort. Wenn du möchtest, setze 0, 2, 5 oder 10 deiner Münzen. |
| Auflösen | Jetzt seht ihr die Wahrheit, ihre Erklärung, die Urheber der Bluffs und die Tipps. |
| Weiterblättern | Die Spielleitung kann sofort weiter. Nach 15 Sekunden dürfen das alle. |

Sobald alle abgegeben haben, geht es vorzeitig weiter. Identische Lügen erscheinen einmal. Alle beteiligten Autoren erhalten die vollen Bluffpunkte. Bei weniger als vier Optionen ergänzt das Spiel falsche Antworten. Ohne eigene Lüge darfst du weiterhin tippen. Ohne Tipp gibt es keinen Einsatzverlust.

**5 Punkte** für die Wahrheit, **3 Punkte** pro getäuschter Person. Jeder Punkt bringt zusätzlich eine Münze. Ein richtiger Tipp erhöht dein Guthaben um den Einsatz, ein falscher senkt es um den Einsatz. Wer die meisten Punkte hat, gewinnt. Bei Gleichstand teilt ihr euch den Platz.

> Du tippst richtig, täuschst zwei Leute und setzt 5 Münzen. Du erhältst 5 + 2 × 3 = 11 Punkte und 11 + 5 = 16 Münzen. Aus 30 Münzen werden 46.

## Party und Tagesausgabe

| | Party | Daily |
| --- | --- | --- |
| Zugang | Gastname | Eigenes Konto pro Person |
| Auswahl | Wörter, Erfindungen, Tiere, Sprache, Geografie und Weltraum, auch einzeln | Sechs gemeinsame Tagesfragen, Wechsel um Mitternacht in Zürich |
| Wiederholung | Revanche im selben Raum möglich | Ein gewerteter Start pro Tag. Rückkehr in die angefangene Partie ist möglich |
| Münzen | Jede Partie beginnt mit 30 | Startguthaben 30, danach Übertrag. 5 Münzen extra bei aktiver Teilnahme und Anwesenheit am Ende |
| Vergleich | Rangliste der Gruppe | Zusätzlich Wochenpunkte ab Montag, Freunde, persönliche Statistik, Serie und freischaltbare Avatare |

Münzen haben keinen Geldwert. Ein Konto wird mit Spielname und Passwort angelegt. Es gibt keine E-Mail-Wiederherstellung. Merke dir deine Anmeldedaten.

**Verbindung verloren?** Lade den Tab neu. Der Browser versucht auch automatisch, den Spielstand wiederherzustellen. Auf demselben Gerät kannst du die letzte Party von der Startseite aus fortsetzen. Im Daily führt dein Konto zurück in den Raum. Bei absichtlichem Verlassen einer Party gibst du deinen Zugang auf. Inaktive Räume verfallen nach zwei Stunden.

## Fragen und KI

- 72 feste Fragen mit Quellen, Erklärungen, Lösungsvarianten und je drei Ablenkungen liegen in [server/questions.ts](server/questions.ts). Die Tagesausgabe zieht je eine Karte aus jeder Kategorie. Der Vorrat reicht für zwölf verschiedene Ausgaben, danach kommen die am längsten ungenutzten Karten wieder dran.
- Die Party bevorzugt Fragen, die in keinem der beteiligten Browser kürzlich erschienen sind. Dafür speichert jeder Browser bis zu 160 Fragen-IDs. Bei ausgeschöpfter Kategorie, einem Gerätewechsel oder umformulierten KI-Fragen sind Wiederholungen möglich.
- Der Spielserver vergleicht Eingaben zunächst mit der Lösung und ihren Varianten. Anschliessend prüft **gpt-6-luna** über die Decisions API, ob die Eingabe inhaltlich richtig ist. Dafür gehen Frage, Lösung, Varianten und Blufftext an OpenAI. Bitte keine persönlichen Angaben in Bluffs schreiben.
- Mit aktivierter Generierung erstellt Luna über die Responses API bis zu drei weitere Partyfragen. Eine zweite Prüfung verwirft unsichere Vorschläge. Nur rechtzeitig vorliegende Karten ersetzen Fragen in Runde 4 bis 6. KI-Fragen sind in der Auflösung gekennzeichnet. Die KI kann sich bei Fakten und Umschreibungen irren.
- Bei Ausfällen, fehlendem Schlüssel oder erschöpftem Limit bleiben der feste Pool und der lokale Lösungsabgleich verfügbar. Der Schalter im Raum steuert die Generierung. Die Antwortprüfung gilt in beiden Modi.
- Das öffentliche Repository enthält den festen Fragenpool. Im Spielprotokoll bleiben Lösungen und fremde Tipps bis zur Auflösung verborgen. Wie bei einem Quiz am Tisch gilt die Abmachung, nichts nachzuschlagen.

## Lokal entwickeln

Voraussetzung ist Node.js 22.20 oder eine kompatible neuere Version mit npm. Starte im ersten Terminal den lokalen Cloudflare Worker.

```sh
git clone https://github.com/Yann1s2/schwindelblatt.git
cd schwindelblatt
npm ci
npm run server
```

Starte im zweiten Terminal im selben Verzeichnis die Oberfläche.

```sh
npm run dev
```

Öffne die angezeigte Vite-Adresse, gewöhnlich [localhost:5173](http://localhost:5173). Vite leitet HTTP und WebSockets unter /api an den lokalen Worker auf Port 8787 weiter. Für mehrere Daily-Konten eignen sich getrennte Browserprofile.

Optional liest Wrangler den Schlüssel aus der ignorierten Datei `server/.dev.vars` unter dem Namen `OPENAI_API_KEY`. Ohne Schlüssel laufen alle Spielphasen lokal mit den festen Fragen. Verwende nie ein VITE-Präfix für Geheimnisse.

### Tests

```sh
npm test
npm run build
node scripts/smoke.mjs
```

Die ersten beiden Befehle prüfen Spielregeln, Konten, Fragen, KI-Vertrag, TypeScript und den Produktionsbuild. Der letzte Befehl braucht den laufenden lokalen Worker. Er spielt sechs Runden über drei echte WebSocket-Verbindungen und testet die Revanche. Ein optionaler URL-Parameter testet eine veröffentlichte Instanz. Dabei können bis zu 18 kostenpflichtige Antwortprüfungen anfallen.

### Cloudflare und GitHub

Pushes nach `main` starten zwei getrennte Cloudflare-Builds aus diesem Repository.

| Dienst | Konfiguration | Build / Veröffentlichung |
| --- | --- | --- |
| Pages · schwindelblatt | [wrangler.jsonc](wrangler.jsonc) | `npm run build` mit Ausgabe nach `dist` |
| Worker · schwindelblatt-api | [server/wrangler.jsonc](server/wrangler.jsonc) | `npm run check` und `npx wrangler deploy --config server/wrangler.jsonc` |

Die Pages Function reicht Anfragen über das Service Binding GAME an den privaten Worker weiter. Room verwaltet pro Raum einen Spielstand, WebSockets und Fristen. Accounts speichert Passwortprüfwerte, Sitzungen, tägliche Versuche und Freundschaften in SQLite. Editor koordiniert Tagesfragen und die globalen KI-Zähler. Der Status unter [/api/health](https://schwindelblatt.pages.dev/api/health) zeigt, ob ein Schlüssel konfiguriert ist.

Für eine eigene Installation zuerst den Worker bereitstellen, dann den OpenAI-Schlüssel interaktiv als Worker-Secret setzen und zuletzt Pages im selben Konto mit dem passenden Service Binding verbinden.

```sh
npx wrangler login
npm run deploy:server
npx wrangler secret put OPENAI_API_KEY --config server/wrangler.jsonc
```

Die Vorgaben in [server/wrangler.jsonc](server/wrangler.jsonc) begrenzen kostenpflichtige KI-Anfragen pro Zürcher Kalendertag auf 1 200 Bluffprüfungen und 50 Generierungen mit je höchstens einer Nachprüfung. Das sind Aufrufgrenzen, kein garantierter Geldbetrag. Die Werte lassen sich unabhängig voneinander auch auf 0 setzen.

### Gestaltung ändern

Farben, Schriften und Bewegungen stehen in [src/styles.css](src/styles.css). Die Spielkarten und Avatare sind eigenständige SVG-Komponenten in [src/Art.tsx](src/Art.tsx). Die Spiellogik liegt getrennt davon in [server/game.ts](server/game.ts). Das Spiel berücksichtigt die Geräteeinstellung für reduzierte Bewegung und lässt sich stummschalten.
