# KI-Assistent (OpenAI)

Der Assistent (runder KI-Button, auf jeder Seite) beantwortet Fragen und führt Aktionen in
gepurzel aus: Aufgaben anlegen und einplanen, Termine anlegen, Einkäufe hinzufügen,
Erinnerungen setzen. Er arbeitet nur über einen festen Katalog von Werkzeugen, die die
bestehenden Fach-Services aufrufen.

## Aufbau

```text
App (AiChat) ─POST /api/ai/chat──▶ AiController ─▶ AiService
                                                   │  Anweisungen (ai.instructions.ts)
                                                   │  Werkzeuge (ToolRegistry)
                                                   ▼
                                     OpenAiProvider ──▶ OpenAI Responses API
                                                   ▲      (Function Calling, strict)
            Funktionsaufrufe ◀─────────────────────┘
                 │
                 ▼
ToolRegistry.execute ─ prüft (Zod) ─▶ Werkzeug ─▶ TodosService, EventsService,
                                                  ShoppingService, RemindersService …
```

- `apps/api/src/ai/ai.service.ts` – Ablauf einer Anfrage: Modell fragen, Funktionsaufrufe
  ausführen, Ergebnisse zurückgeben, bis eine Antwort kommt. Kennt keine Fachlogik.
- `apps/api/src/ai/ai.instructions.ts` – Anweisungen: Datum/Uhrzeit, Zeitzone, die nächsten
  14 Tage mit Wochentag, Namen der Mitglieder, fragende Person, Bereich der App.
  Haushaltsdaten holt sich das Modell gezielt über Werkzeuge, es bekommt sie nicht pauschal.
- `apps/api/src/ai/providers/openai.provider.ts` – das offizielle SDK (`openai`).
- `apps/api/src/ai/tools/` – der Werkzeug-Katalog (`ToolRegistry`) und die Werkzeuge je
  Fachbereich. Eigenes Modul (`ToolsModule`), damit es später ein MCP-Server mitnutzen kann.

Der Gesprächsverlauf bleibt in der App (höchstens 10 Nachrichten) und geht mit jeder Anfrage
mit; der Server speichert keinen Verlauf. Anfragen an OpenAI laufen mit `store: false`.

## Werkzeuge

| Werkzeug                 | Art    | Zweck                                                    |
| ------------------------ | ------ | -------------------------------------------------------- |
| `list_household_members` | lesen  | Mitglieder, um Personen zu erkennen                      |
| `list_tasks`             | lesen  | Aufgaben nach Zeitraum, Person, Suchtext                 |
| `create_task`            | ändern | Aufgabe anlegen, optional einplanen und Fälligkeit       |
| `schedule_task`          | ändern | bestehende Aufgabe einplanen/umplanen                    |
| `assign_task`            | ändern | Zuständige festlegen                                     |
| `list_calendar`          | lesen  | Termine und eingeplante Aufgaben (max. 31 Tage)          |
| `create_event`           | ändern | Termin anlegen (ganztägig oder mit Uhrzeit)              |
| `update_event`           | ändern | Termin verschieben, Zeit oder Ort ändern                 |
| `list_shopping_lists`    | lesen  | Einkaufslisten                                           |
| `add_shopping_items`     | ändern | einen oder mehrere Artikel hinzufügen                    |
| `list_reminders`         | lesen  | anstehende Erinnerungen                                  |
| `create_reminder`        | ändern | eigenständig, an Aufgabe oder Termin (fest oder relativ) |

Löschen bietet der Assistent bewusst nicht an.

## Umgebungsvariablen

| Variable                  | Pflicht | Zweck                                                                  |
| ------------------------- | ------- | ---------------------------------------------------------------------- |
| `OPENAI_API_KEY`          | nein    | Zugang zur OpenAI API. Ohne: App läuft, KI meldet „nicht eingerichtet“ |
| `OPENAI_MODEL`            | nein    | Modell, Standard `gpt-6-luna`                                          |
| `OPENAI_REASONING_EFFORT` | nein    | Denkaufwand (`none` … `max`), nur wenn das Modell es kann              |
| `OPENAI_BASE_URL`         | nein    | andere API-Adresse, z. B. der nachgebildete Dienst in Tests            |

- **Lokal:** in der nicht eingecheckten `.env`.
- **Produktion:** in Coolify unter den Environment Variables der gepurzel-Ressource. Der
  Schlüssel wird erst zur Laufzeit an den API-Container gegeben, nie beim Build; er ist
  weder im Image noch im Frontend.
- **CI:** kein Schlüssel nötig. Die Tests bilden OpenAI nach.

**Modellwahl:** `gpt-6-luna` ist laut OpenAI-Modellübersicht das günstigste aktuelle Modell
mit Function Calling ($0,10 / $0,50 je 1 Mio. Tokens Ein-/Ausgabe) und für kurze,
klar umrissene Aufgaben gedacht – das passt zu den Werkzeugaufrufen hier. Reicht die
Qualität nicht (etwa beim Finden freier Zeiten), `OPENAI_MODEL=gpt-6.1-terra` setzen
($1 / $5). Eine Anfrage braucht meist 2–4 Runden mit dem Modell.

## Sicherheit und Grenzen

- Haushalt und Person kommen aus der Sitzung, nie vom Modell. Werkzeuge rufen die
  Fach-Services immer mit diesem Haushalt auf.
- Jeder Funktionsaufruf wird mit Zod geprüft, bevor er läuft; Fehler gehen als Text an das
  Modell zurück. Kein SQL, kein Code, nur die Werkzeuge aus dem Katalog.
- Gleiche Schreibaufrufe mit gleichen Parametern laufen je Anfrage nur einmal;
  Einkaufsartikel werden ohnehin zusammengeführt.
- Grenzen je Anfrage (`AI_LIMITS` in `ai.service.ts`): 6 Runden, 15 Werkzeugaufrufe,
  60 s, 1200 Ausgabe-Tokens, Nachricht 2000 Zeichen; 30 Anfragen je Person in 10 Minuten.
- Protokolliert werden Werkzeugname, Art, Dauer und Fehlerstatus – keine Inhalte und nie
  der Schlüssel.
- Werkzeugergebnisse (z. B. importierte Termintitel) gelten als Daten; die Anweisungen
  sagen dem Modell, darin enthaltene Anweisungen nicht zu befolgen.

## Verweise auf Objekte

Unter jeder Antwort verlinkt die App, was wirklich angelegt oder geändert wurde. Die Verweise
(`references`: Typ, ID, Aktion, Name) stammen nur aus erfolgreich ausgeführten Werkzeugen, nie aus
dem Text des Modells; Links im Text werden zu reinem Text. `ReferencesService` schlägt dazu den
aktuellen Stand im Haushalt der Sitzung nach (`resolved`). `POST /ai/references` liefert ihn später
erneut: gelöschte oder fremde Objekte kommen als `null` zurück und stehen als „Nicht mehr
verfügbar“ da. Das Gespräch samt Verweisen lebt nur in der App, bis es geschlossen wird.

## Ein neues Werkzeug hinzufügen

1. In der passenden Datei unter `apps/api/src/ai/tools/` (oder einer neuen `*.tools.ts`)
   ein Werkzeug mit `defineTool` beschreiben:

   ```ts
   defineTool({
     name: 'create_project',
     description: 'Neues Projekt anlegen …',
     parameters: z.strictObject({
       name: z.string().trim().min(1).max(120),
       due_date: dayParam.nullable(),
     }),
     kind: 'write',
     affects: ['projects'],
     execute: async (p, ctx) => {
       const project = await this.projects.create(ctx.householdId, { name: p.name, … });
       return {
         data: { created: project },
         label: `Projekt „${project.name}“ angelegt`,
         references: [{ type: 'project', id: project.id, action: 'created', title: project.name }],
       };
     },
   });
   ```

   - Parameter immer als `z.strictObject`; optionale Felder als `.nullable()` (nicht
     `.optional()`), damit das Schema „strict“ bleibt. Formate (`YYYY-MM-DD`, `HH:MM`)
     über die Beschreibung erklären – Zod prüft sie auf dem Server.
   - Fachlogik nicht im Werkzeug nachbauen, sondern den Fach-Service aufrufen.
   - Fehler, die das Modell weitergeben soll, als `ToolError` werfen.
   - `affects` nennt die Daten, die die App danach neu lädt.
   - `references` nennt die angelegten bzw. geänderten Objekte; die App verlinkt sie unter der
     Antwort. Neue Objekttypen: `aiReferenceTypes` und `AiResolvedReference` in
     `packages/shared/src/ai.ts`, Nachschlagen in `references.service.ts`, Anzeige in
     `apps/web/src/lib/aiReferences.ts`.

2. Neue Werkzeug-Gruppe: Klasse in `TOOL_SETS` in `tools.module.ts` eintragen und das
   Fachmodul importieren (es muss seinen Service exportieren). Der `AiService` bleibt
   unverändert.
3. Testen: `tool.registry.test.ts` prüft für alle Werkzeuge, dass die Schemas „strict“-tauglich
   sind; eigene Fälle dort ergänzen. Ende-zu-Ende über `apps/api/test/auth.e2e.test.ts`
   (Abschnitt „KI-Assistent“), dort antwortet ein nachgebildeter OpenAI-Dienst mit
   vorgegebenen Funktionsaufrufen.

## Später: MCP-Server

Ein MCP-Server kann dieselbe `ToolRegistry` nutzen: `definitions()` liefert Name,
Beschreibung und JSON-Schema je Werkzeug (das Format von MCP-Tools), `execute()` führt einen
Aufruf geprüft aus. Nötig sind dann nur ein eigener Einstiegspunkt mit Anmeldung (welcher
Haushalt, welche Person → `ToolContext`) und die Übersetzung in das MCP-Protokoll.
