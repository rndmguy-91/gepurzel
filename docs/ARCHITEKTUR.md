# Architektur

gepurzel.app ist ein gemeinsamer, KI-gestützter Lebensorganizer für einen privaten Haushalt.
Er verbindet Haushalt, Freizeit und persönliche Organisation. Ziel ist **weniger mentale
Organisationsarbeit**, nicht mehr Produktivität um jeden Preis.

## Überblick

```
iPhones · Touchscreen · Browser
            │  HTTPS
            ▼
Cloudflare (DNS, Proxy, Schutz)  ── gepurzel.app
            │
            ▼
netcup-Server (Deutschland) · Ubuntu · Coolify (Traefik)
            │
            ▼
┌─────────────────────── docker-compose.prod.yml ───────────────────────┐
│  web (nginx)  ── /api ──▶  api (NestJS)  ──▶  db (PostgreSQL, Volume)  │
│  React-PWA                 modularer Monolith       ▲                  │
│                                                     │                  │
│                                           backup (pg_dump täglich)     │
└────────────────────────────────────────────────────────────────────────┘
                              │
                              ├──▶ OpenAI API (austauschbar)   – Phase 5
                              └──◀ MCP-Clients (ChatGPT, Claude) – Phase 5
```

App und API laufen unter **einer Domain**: nginx liefert die PWA aus und leitet `/api/*` an
NestJS weiter. Dadurch sind keine CORS-Freigaben nötig und das Session-Cookie bleibt first-party.

## Getroffene Entscheidungen

| Thema                      | Entscheidung                                                                                                                                                                         | Begründung                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Backend-Struktur           | Modularer Monolith (NestJS-Module), keine Microservices                                                                                                                              | Einfach zu entwickeln, zu betreiben und zu warten                                  |
| Repository                 | Monorepo mit npm-Workspaces                                                                                                                                                          | Gemeinsame Typen, ein CI-Lauf, atomare Änderungen                                  |
| Validierung                | Zod-Schemas in `packages/shared`                                                                                                                                                     | Einmal definiert: API-Prüfung, Formulare, später KI-Tools und MCP                  |
| ORM                        | Prisma 7 mit `@prisma/adapter-pg`                                                                                                                                                    | Typsicher, gute Migrationen                                                        |
| Anmeldung                  | Eigene Sessions: zufälliges Token im HttpOnly-Cookie, Argon2id                                                                                                                       | Für 2–5 Personen ausreichend, keine externe Abhängigkeit                           |
| CSRF-Schutz                | `SameSite=Lax` + schreibende Anfragen nur mit `application/json`                                                                                                                     | Ohne zusätzliche Tokens ausreichend für eine Same-Origin-App                       |
| Benutzer anlegen           | Ersteinrichtung legt das erste Konto (OWNER) an, danach nur durch OWNER                                                                                                              | Keine offene Registrierung im Internet                                             |
| Frontend                   | React + Vite + TanStack Query, PWA via `vite-plugin-pwa`                                                                                                                             | Mobile First, auf dem iPhone installierbar                                         |
| Deployment                 | Coolify baut `docker-compose.prod.yml` aus dem Repo                                                                                                                                  | Selbst gehostet, keine Bindung an einen Cloud-Anbieter                             |
| Kalender                   | Eigener Haushaltskalender, Google Kalender per OAuth angebunden                                                                                                                      | Termine gehören der App; Google ist eine von mehreren Quellen                      |
| Google-Anmeldung           | Einmalig, Refresh-Token verschlüsselt (AES-256-GCM) in der Datenbank                                                                                                                 | Keine wiederholte Anmeldung, Abgleich läuft im Hintergrund                         |
| Termine                    | `participantIds` je Termin: eine Person = Einzeltermin, mehrere = gemeinsam                                                                                                          | Trägt die geteilte Tagesansicht mit einer Spalte pro Person                        |
| Mehrere Haushalte          | Eine Person kann zu mehreren Haushalten gehören; der aktive Haushalt hängt an der Sitzung (`sessions.householdId`), gewechselt wird bewusst unter Einstellungen › Haushalt verwalten | Jedes Gerät bleibt in seinem Haushalt; Daten bleiben strikt getrennt               |
| Aufgaben im Kalender       | Aufgaben bleiben in `todos`; mit `plannedDate` + `startMinute` (+ `durationMinutes`) erscheinen sie direkt als Kalendereintrag. Keine Kopie als Termin, kein Abgleich                | Eine Quelle der Wahrheit; Änderungen sind sofort überall sichtbar                  |
| Planung vs. Fälligkeit     | `plannedDate` (wann ich es mache) und `dueDate` (bis wann es fertig sein muss) sind getrennte Spalten; Uhrzeit nur mit Datum (DB-Check)                                              | Planen verschiebt nie die Frist                                                    |
| Ortszeit                   | Kalendertage als `DATE`, Uhrzeiten als Minuten seit 0 Uhr; erst im Browser zu Zeitpunkten (`localDateTime`)                                                                          | Sommerzeit und Tageswechsel ohne Rechenfehler                                      |
| Gemeinsame Aufgaben        | `assigneeIds` (leer = alle), erledigt für alle mit `doneAt` und `doneById`                                                                                                           | Eine Aufgabe, nicht eine Kopie pro Person                                          |
| Darstellung                | Ein gemeinsames Modell `AgendaEntry` für Termine und Aufgaben (`packages/shared/src/agenda.ts`), Einordnung der Startseite in `homeAgenda`                                           | Kalender, Startseite und Tests nutzen dieselbe Logik                               |
| Projekte                   | Tabelle `projects`; Aufgaben verweisen optional mit `todos.projectId` darauf (Löschen setzt sie auf leer). Fortschritt wird bei jeder Abfrage gezählt                                | Aufgaben bleiben normale Aufgaben; kein zweiter Zähler, der auseinanderlaufen kann |
| Ein Erstellen-Dialog       | Der Dialog legt Aufgaben an; ob sie im Kalender stehen, folgt allein aus ihrer Planung                                                                                               | Keine Vorab-Entscheidung für Nutzer, eine Quelle je Eintrag                        |
| Mehrere Termine je Aufgabe | Termine einer Aufgabe in eigener Tabelle `todo_slots` (Tag, optional Uhrzeit und Dauer); `slots` ersetzt beim Ändern alle Termine                                                    | Eine Aufgabe, ein Erledigt, beliebig viele Kalendereinträge ohne Kopien            |
| Rezepte                    | `recipes.content` als geprüftes JSON (`recipeContentSchema`), Suchfelder als Spalten                                                                                                 | Zutaten und Schritte werden immer zusammen gelesen und geschrieben                 |
| Wochenplan                 | Tabelle `meal_entries`: ein Gericht je Haushalt und Tag, mit Kopie des Rezepts                                                                                                       | Spätere Änderungen am Rezept verändern keine geplanten oder vergangenen Wochen     |
| Rezeptbilder               | Verkleinert in PostgreSQL, Auslieferung nur an den eigenen Haushalt                                                                                                                  | Kein weiterer Speicherdienst, automatisch im Backup                                |

### Noch offen (bewusst später)

- **Kalender:** ICS-Feed zum Abonnieren auf dem iPhone; iCloud (CalDAV) erst später.
  Termine, die sich in einer Personen-Spalte überschneiden, liegen derzeit übereinander.
- **Müllkalender** als externe Quelle, die automatisch Erinnerungen (`kind = REMINDER`, `source = EXTERNAL`) anlegt.
- **Passkeys** als zusätzliche Anmeldemethode.
- **Termine ziehen:** Bisher lassen sich nur Aufgaben im Kalender ziehen und in der Dauer
  ändern; Termine (auch aus Google) ändert man im Termin.
- **Wiederholungen** für Aufgaben und Termine.
- **KI-Planung:** Gemeinsame Aufgaben in freie Zeiträume aller Beteiligten legen. Grundlage
  ist schon da: `GET /api/todos/scheduled` und `AgendaEntry.occupies`.
- **Echtzeit-Sync** (z. B. Einkaufsliste): zunächst Polling über TanStack Query, später SSE.
- **MCP-Server:** als eigenes NestJS-Modul mit OAuth (nötig für externe Clients wie ChatGPT/Claude).

## Artikelkatalog

Der Basiskatalog für den Einkauf gilt für alle Haushalte: Name, englischer Name, Synonyme,
Kategorie, Icon samt Varianten, Mengenprofil, Einheit und Mengenvorschläge.

- **Quelle** sind die Dateien `packages/shared/src/catalog/data-*.ts` (Format: `block.ts`).
- **Tabelle** `catalog_articles`: `CatalogService` gleicht sie bei jedem Start der API mit der
  Quelle ab. Geschrieben wird nur, was sich geändert hat; mehrere Starts erzeugen keine Dubletten.
  Die Tabelle deshalb nicht von Hand ändern.
- **Haushalt geht vor:** Eigene Artikel, Kategorien und Häufigkeiten stehen in
  `shopping_articles`. Der Abgleich rührt sie und die Einkaufslisten nicht an.
- **Suche, Icon und Menge** berechnet `packages/shared/src/shopping-catalog.ts` für App, API und
  KI gleich. Die App lädt den Katalog einmal über `GET /api/shopping/catalog`.

**Artikel ergänzen:** eine Zeile in der passenden `data-*.ts`, dann `npm test -w packages/shared`.
Der Test prüft, dass jedes Icon des Pakets genau einem Artikel gehört, alle Icons existieren und
kein Begriff doppelt vorkommt. IDs nie ändern oder wiederverwenden.

## Rezepte und Wochenplan

- **Zutaten im Text:** Ein Schritt besteht aus Abschnitten: Text oder Verweis auf eine Zutat,
  optional mit Anteil (`share`) oder als reine Nennung (`mention`). Menge und Einheit entstehen erst
  beim Anzeigen (`segmentText` in `recipes.ts`). Zutatenliste, Text und Einkauf rechnen gleich;
  Zeiten und Temperaturen sind Text und ändern sich nie.
- **Einkauf** zählt nur die Zutatenliste, nie die Nennungen im Text.
- **Entwurf:** liegt nur auf dem Gerät (`apps/web/src/meals/draftStore.ts`, je Haushalt), höchstens
  einer. Auch das Bearbeiten eines übernommenen Plans ist ein Entwurf: `base` nennt die Gerichte,
  von denen er ausging. Einzelne Einträge ändert die API nicht direkt.
- **Übernahme:** `POST /api/meal-plans/adopt` speichert Plan und Einkauf in einer
  Transaktion. Neue Gerichte stehen nur im Plan (`recipeId` leer). In die Bibliothek kommen sie mit
  `POST /api/meal-plans/entries/:id/recipe`; steht dasselbe Rezept schon dort, wird es verknüpft. Die Entwurfs-ID verhindert, dass ein zweiter Versuch etwas doppelt anlegt. Belegte
  Tage ergeben 409 (`days_taken`) und werden erst nach Bestätigung ersetzt. Gerichte aus `base`, die
  im Entwurf fehlen, werden entfernt, unveränderte behalten ihren Eintrag. Hat jemand anderes den
  Plan inzwischen geändert, wird nichts gespeichert.
- **Bewertung:** Tabelle `recipe_ratings`, ein bis fünf Sterne je Person und gespeichertem Rezept.
  Der Wochenplan der KI bevorzugt gut bewertete Rezepte.
- **Bedarf:** `shopping-needs.ts` fasst Zutaten je Artikel und Einheit zusammen. Der Plan merkt sich,
  welche Mengen er auf die Liste gesetzt hat. Spätere Änderungen passen nur diese an; Gekauftes und
  von Hand Geändertes bleibt.
- **„Heute gibt es“** (Startseite, 17 Uhr bis Mitternacht) folgt aus Plan und Uhrzeit
  (`mealForTonight`). Es entstehen keine Termine, Aufgaben oder Erinnerungen.
- **Vorgaben** je Haushalt: `GET/PUT /api/meal-plans/settings`.

## Sicherheit der Daten

- Session-Tokens werden nur als SHA-256-Hash gespeichert.
- Passwörter mit Argon2id; Login-Versuche je E-Mail+IP begrenzt (10 pro 15 Minuten).
- Alle Endpunkte erfordern standardmäßig eine Anmeldung (globaler Guard, Ausnahmen mit `@Public()`).
- Die Datenbank ist in Produktion nicht von außen erreichbar.
- Produktionsdatenbank: siehe [DEPLOYMENT.md → Schutz der Datenbank](DEPLOYMENT.md#schutz-der-produktionsdatenbank).

## KI-Integration (ab Phase 5)

Die KI soll kein isolierter Chatbot sein, sondern dieselben Funktionen nutzen wie die App:

```
          ┌─ REST-Controller ◀── React-App
Service ──┼─ Function Calling ◀── KI in der App (OpenAI, austauschbar)
          └─ MCP-Tools ◀── ChatGPT / Claude / andere Assistenten
```

Jede Aktion (z. B. „To-do anlegen“) wird genau einmal als Service-Methode mit Zod-Schema
gebaut. Daten und Geschäftslogik bleiben damit unabhängig vom KI-Anbieter.

**Stand:** Der KI-Chat (Text, Spracheingabe, Bilder) ist in der App eingebaut und ruft
`POST /api/ai/chat` auf. Der Endpunkt antwortet noch mit einem Hinweis. Als Nächstes folgen
OpenAI mit Function Calling auf `TodosService`, `EventsService` und `ShoppingService`.
Umgesetzt: siehe [docs/KI.md](KI.md) – zentraler Werkzeug-Katalog (`apps/api/src/ai/tools/`), OpenAI Responses API mit strict Function Calling, später auch für einen MCP-Server nutzbar.
Die Vorschläge (`GET /api/todos/suggestions`) kommen bis dahin aus einfachen Regeln.

## Entwicklungsreihenfolge

1. ~~Infrastruktur und Grundsystem~~ – Konten, Haushalt, Berechtigungen, Deployment-Pipeline ✅
2. ~~**MVP:** Dashboard, To-dos, Kalender~~ ✅ (inkl. Google Kalender)
3. **Haushalt:** ~~Einkaufsliste~~ ✅, Rezepte, Wochenessensplan
4. **KI:** Function Calling, Sprachsteuerung, MCP
5. **Lebensplaner:** automatische Wochenplanung, Freizeitvorschläge, Präferenzen

## Neues Fachmodul hinzufügen

1. Schemas in `packages/shared/src/<modul>.ts` (und in `index.ts` exportieren)
2. Prisma-Modelle ergänzen, `npm run db:migrate -- --name <modul>`
3. `apps/api/src/<modul>/` mit Modul, Service, Controller; im `AppModule` importieren
4. Daten immer über `auth.household.id` filtern – jeder Haushalt sieht nur seine Daten
   (das ist der gerade gewählte Haushalt der Sitzung, nie ein Haushalt aus der Anfrage)
5. Seite(n) in `apps/web/src/pages/` und Route in `App.tsx`
