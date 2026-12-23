# Designsystem

gepurzel ist eine ruhige, warme und erwachsene Alltags-App. Alle Seiten entstehen aus **einem**
Designsystem; gestalterische Vorlage ist die Startseite. Dieses Dokument ist verbindlich, auch
für neue Funktionen.

## Grundsätze

- **Warmes Graubeige als Grund, Weiß für Inhalte.** `#edece8` auf jeder Seite und in jedem
  Sheet, nie von der Primärfarbe getönt. Inhalte stehen in weißen, abgerundeten Gruppen.
- **Wenig:** keine Hintergrundbilder, Verläufe, Zierillustrationen, Karten in Karten, farbigen
  Seitenstreifen, unnötigen Rahmen oder starken Schatten. Schatten haben nur schwebende Elemente.
- **Farbe hat einen Grund:** Primärfarbe für Aktionen, Aktives und Symbole. Statusfarben nur bei
  echter Bedeutung. Hervorhebung sonst über Schriftstärke und Größe.
- **Mobile first**, ab 320px; Inhalte höchstens `--size-content-max` breit.
  Auf Tablets im Hochformat füllt das mobile Design die ganze Breite (der Token wird dort
  aufgehoben). Im Querformat gilt die Höchstbreite, bis das Tablet-/Desktop-Layout entworfen ist.
- **Tokens statt Werte, Bausteine statt Eigenbau.**

## Aufbau des Codes

| Ort (`apps/web/src/`)   | Inhalt                                                                        |
| ----------------------- | ----------------------------------------------------------------------------- |
| `styles/tokens.css`     | alle Design-Tokens, die einzige Stelle für Werte                              |
| `styles/base.css`       | Grundlagen, Seite, Abschnitt, Karte, leerer Zustand, Hinweis                  |
| `styles/controls.css`   | Knöpfe, Chips, Umschalter, Checkbox, Schalter, Eingaben, Avatare, Farbauswahl |
| `styles/lists.css`      | Listengruppe und Zeile, Formularzeilen, Menü, Aufklappen                      |
| `styles/navigation.css` | Kopfleiste, Chip-Reihe, Navigation unten, Ziehen zum Aktualisieren            |
| `styles/sheets.css`     | Sheet, Kopfzeile, Detailseiten, Kalenderkachel                                |
| `styles/calendar.css`   | Kalender                                                                      |
| `styles/areas.css`      | Eigenheiten einzelner Bereiche (Erinnerungskarten, Einkaufskacheln, Projekt)  |
| `styles/chat.css`       | KI-Chat                                                                       |
| `components/`           | Bausteine (siehe unten)                                                       |
| `lib/theme.ts`          | Ableitung der Akzentfarben aus der persönlichen Primärfarbe                   |

## Design-Tokens

| Gruppe   | Tokens                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------ |
| Flächen  | `--color-background`, `--color-surface`, `--color-surface-secondary`, `--color-surface-elevated`, `-overlay` |
| Text     | `--color-text-primary`, `-secondary`, `-tertiary`, `-placeholder`, `-disabled`                               |
| Akzent   | `--color-primary`, `-hover`, `-pressed`, `-text`, `-subtle`, `-muted`, `--color-on-primary`                  |
| Linien   | `--color-divider` (zwischen Zeilen), `--color-border` (leere Bedienelemente)                                 |
| Status   | `--color-success`, `-warning`, `-error`, `-destructive`, `-info`                                             |
| Schrift  | `--font-size-micro` … `-2xl`, `--font-weight-medium`, `-semibold`, `--line-height-*`, `--tracking-*`         |
| Abstände | `--space-*` (4px-Raster) und mit Bedeutung: `--page-padding-*`, `--section-gap`, `--heading-gap`, …          |
| Radien   | `--radius-small`, `-control`, `-card`, `-sheet`, `-full`                                                     |
| Schatten | `--shadow-raised`, `-floating`, `-menu`, `-sheet`                                                            |
| Größen   | `--size-touch` (44px), `--size-row` (54px), `--size-control` (36px), `--size-icon-*`, `--size-avatar-*` …    |
| Bewegung | `--duration-*`, `--easing-*`                                                                                 |
| Ebenen   | `--z-*`                                                                                                      |

Gibt es ein Token mit Bedeutung (`--list-item-padding-inline`), wird dieses benutzt, nicht der
Grundwert (`--space-4`). `styles/tokens.css` ändern heißt: überall ändern.

## Schrift

**Google Sans** (Variable Font, 400–700) über `@fontsource-variable/google-sans`, mit der App
ausgeliefert: keine Anfragen an Google-Server, funktioniert offline.

| Verwendung                               | Größe | Stärke         |
| ---------------------------------------- | ----- | -------------- |
| Seitentitel                              | 28px  | 600            |
| Titel eines Eintrags                     | 22px  | 600            |
| Abschnitt (außerhalb der weißen Gruppe)  | 18px  | 600            |
| Zeile, Fließtext, Eingabe                | 16px  | 400, aktiv 600 |
| Zweitzeile, Chips, Navigation            | 13px  | 400 / 600      |
| Gruppenüberschrift in Formularen, Badges | 12px  | 600            |

Eingaben nie unter 16px, sonst zoomt iOS hinein. Überschriften nutzen `--tracking-heading`.

## Listen

**Jede Liste der App benutzt dieselbe Grundlage** (`components/List.tsx`, `styles/lists.css`):
eine weiße Gruppe, Trennlinien erst ab dem Text, keine äußeren Linien. Eine Zeile hat vorne
(Checkbox, Symbol, Avatar), Inhalt (Zeit, Titel, Zweitzeile) und hinten (Wert, Personen, Knopf, Pfeil).

| Baustein    | Wofür                                                                      |
| ----------- | -------------------------------------------------------------------------- |
| `ListGroup` | die weiße Gruppe                                                           |
| `ListRow`   | Eintrag; als Link, Knopf oder ruhende Zeile, mit eigener Checkbox/Aktionen |
| `ActionRow` | Aktion am Ende einer Gruppe („Termin hinzufügen“, „Löschen“)               |
| `SwitchRow` | Schalter                                                                   |
| `OptionRow` | Auswahl mit Haken                                                          |
| `FormRow`   | Beschriftung links, Bedienelement rechts                                   |
| `Field`     | Texteingabe mit kleiner Bezeichnung                                        |
| `FormGroup` | Gruppe mit kleiner grauer Überschrift (Sheets)                             |

Zustände (gedrückt, gewählt, aktiv, erledigt, gesperrt, überfällig, lädt) sind Klassen bzw.
Eigenschaften dieser Bausteine. Tippflächen sind mindestens 44px groß, auch wenn das Symbol
kleiner ist.

## Weitere Bausteine

- **Seite:** `PageHeader` oder `PageToolbar`, dann `Section` (Überschrift mit optionaler
  `SectionAction` rechts) mit einer Gruppe. Leer: `EmptyState`, direkt auf dem
  Hintergrund ohne Karte. Meldungen: `Notice`, `FormError`.
- **Sheets:** `Sheet` mit `EntryHeader` (Abbrechen/Speichern) oder `SheetHeader` (Zurück/Schließen); Detailseiten über `PageStack`, Aufklappen über `Collapse`.
- **Bedienung:** `AddButton` (das Plus), `Menu`, `ChipNav`, `Composer`, `TimeInput`, `DateInput`,
  `Stepper` (Plus/Minus für Portionen), `.segmented` (zwei Ansichten; `.wide` mit Text über die
  ganze Breite).
- **Personen:** `Avatar`, `AvatarStack`, `PeopleOptions`.
- **Farben wählen:** `ColorSwatches`.

## Neue Funktionen gestalten

1. Erst nach einem vorhandenen Baustein suchen und ihn benutzen.
2. Reicht er nicht, ihn erweitern, statt daneben einen zweiten zu bauen.
3. Nur Tokens verwenden. Fehlt eines, in `tokens.css` mit Bedeutung ergänzen.
4. Keine Inline-Styles und keine lokalen Farben, Radien oder Schatten. Erlaubt sind berechnete
   Werte (Position im Kalender, Fortschritt) über Custom Properties.
5. Bei 320px und 375px, mit gelber und schwarzer Primärfarbe und langen Wörtern ansehen.

## Bewusste Ausnahmen

- Farben der Mülltonnen und Projekte (`--color-tag-*`) und Einkaufskategorien
  (`--color-category-*`): Die Farbe ist hier die Information. Kategorien zeigen sie in
  Listen als kleinen Kreis, auf den Einkaufskacheln als Hintergrund.
- Das Farbrad im Profil zeigt einen Regenbogen (`.accent-custom`).
- Im Kalender sind Häkchen (18px) und Schrift kleiner als sonst, weil der Platz die Uhrzeit abbildet.
- Einzelne Breiten ohne Token: Erinnerungskarten.
- Pfeile (`--color-text-tertiary`) haben auf Weiß rund 3,6:1, also weniger als Text.
- Kein dunkles Farbschema. Es ließe sich in `tokens.css` und `lib/theme.ts` ergänzen.

## Icons

**Phosphor Icons** (`@phosphor-icons/react`):

- Linien-Icons, die per `currentColor` die Farbe übernehmen. Der aktive Tab nutzt `fill`.
- Importiert werden die Namen mit `Icon`-Endung, z. B. `HouseIcon`.
- Die Größe kommt aus CSS (`.icon-xs` … `.icon-lg`), nicht aus der `size`-Prop.
- Andere Bibliotheken werden nicht gemischt. Einzige Ausnahme sind die Artikel im Einkauf: Sie
  nutzen das **Food Icon Pack** (Linien-Icons im selben Stil, ebenfalls in Textfarbe), siehe
  [Einkauf](#einkauf).
- Farbig sind nur der Hai und die selbst gewählten Emojis der Personen.

## App-Icon

Der Hai „Bla“ steht für die App nach außen: Homescreen, installierte App, Browser-Tab.

- Vorlage ist `apps/web/public/icons/bla.svg`: fester Hintergrund `#edece8`, unabhängig von der
  Primärfarbe, eckig (das Gerät rundet selbst), ohne Rahmen, Schatten oder Schrift. Der Anschnitt
  rechts und unten ist gewollt.
- Die PNGs in `public/icons/` und `public/apple-touch-icon.png` sind fertig exportiert und werden
  nicht erzeugt. `bla-maskable-*` ist nur für `purpose: 'maskable'` (Android) gedacht.
- Eingetragen sind sie an genau zwei Stellen: Manifest in `vite.config.ts`, Links in `index.html`.
- Bei einem neuen Bild den Dateinamen ändern oder `?v=` erhöhen, sonst behalten Geräte das alte.
- Der Hai in der App (`public/ki-hai.svg`, `ki-hai-spricht.svg`) ist davon unabhängig.

## Navigation

Unten schwebt auf jeder Seite dieselbe Navigation (`FloatingNav` in
`apps/web/src/components/TabBar.tsx`, eingebunden in `AppShell`): links eine Kapsel mit den vier
Bereichen, rechts der runde KI-Button.

- Nur der aktive Tab zeigt neben dem Icon seinen Namen, auf Pastell (`--color-primary-subtle`).
  Die anderen zeigen nur das Icon; ihr Name steht im `aria-label`.
- Die Kapsel ist leicht durchscheinend mit Weichzeichnung (`--color-floating`,
  `--blur-floating`). Zwischen Kapsel und KI-Button bleibt der Inhalt sichtbar und bedienbar.
- `--size-navigation` ist der Platz, den die Navigation unten samt Home-Indikator belegt. Alles, was
  darüber sitzt oder Platz lassen muss, rechnet damit.
- Wird es eng (320px), rücken die inaktiven Tabs zusammen; der aktive Name bleibt ganz lesbar.
- Bei offener Tastatur ist die Navigation ausgeblendet (`lib/useKeyboardInset.ts`). Sheets setzen
  ihren Hintergrund nach unten fort (`--sheet-underlay`), damit unter der iOS-Leiste nie die
  abgedunkelte Seite durchscheint.

| Tab           | Route                                                                   | Inhalt                                         |
| ------------- | ----------------------------------------------------------------------- | ---------------------------------------------- |
| Heute         | `/`                                                                     | Persönliche Tagesübersicht                     |
| Planung       | `/planung/kalender`, `/planung/aufgaben`, `/planung/projekte/:id`       | Kalender, Aufgaben, Projekte über Chip-Reihe   |
| Haushalt      | `/haushalt/wochenplan`, `/haushalt/einkauf/:liste`, `/haushalt/rezepte` | Wochenplan, Einkaufen, Rezepte über Chip-Reihe |
| Einstellungen | `/einstellungen`, `/einstellungen/profil`, `/einstellungen/haushalt`    | Profil oben, darunter Haushalt verwalten       |

Alte Adressen (`/kalender`, `/todos`, `/essen/…`, `/mehr/…`) leiten auf die neuen um.

Wunschliste und Freizeit kommen später als weitere Bereiche dazu.

Der **KI-Button** (der Hai aus `public/ki-hai.svg` auf Weiß, `--size-ai-button`) öffnet auf jeder Seite den KI-Chat
(`components/AiChat.tsx`) mit Plus für Bilder, Textfeld und Mikrofon (Web Speech API, braucht
HTTPS). Der Chat liegt im App-Rahmen: Die Seite darunter bleibt samt Scrollposition stehen.
Neue Einträge legt man mit dem **runden Plus** oben rechts an (Planung, Haushalt). Es ist überall derselbe Knopf (`AddButton`), so hoch wie die Chips (`--size-control`, 36px) mit dem Plus mittig. Bei Haushalt öffnet es ein Menü: neue Einkaufsliste,
neues Rezept, Rezept mit KI. In Planung
gibt es nur **ein** Plus für alles; es öffnet direkt den gemeinsamen Dialog (siehe unten).
Formulare öffnen sich als Bottom Sheet (`components/Sheet.tsx`).

### Unterseiten im Handy-Layout

Tabs mit Unterbereichen (Planung, Haushalt, Einstellungen) nutzen **`components/PageToolbar.tsx`** als erste
Zeile. Das ist der feste Baustein für jede weitere Seite dieser Art:

- **Keine sichtbare Überschrift:** Der aktive Tab unten zeigt schon, wo man ist. Für
  Screenreader bleibt eine unsichtbare `h1`.
- **Links die Chip-Reihe** (`components/ChipNav.tsx`, wie in der Spotify-Bibliothek):
  - Oberste Ebene: vorne das Icon des Bereichs, ohne Rahmen, gefüllt und so groß wie der
    aktive Tab unten; danach alle Bereiche als Chips.
  - Nach dem Antippen: statt des Icons ein Zurück-Chip, daneben der gewählte Bereich
    (Primärfarbe auf Pastell) und rechts dessen Unterbereiche (z. B. Haushalt › Einkaufen › Party). Zurück geht
    genau eine Ebene hoch.
  - Die Reihe scrollt seitlich und blendet rechts weich aus, solange dort noch Chips
    verborgen sind.
- **Rechts ein fester Knopf** (`action`), meist das Plus mit Menü. Er scrollt nicht mit.
- **Flache Variante** (`flat`, bei Planung): Icon und alle Bereiche bleiben stehen, der
  aktive ist hervorgehoben; erst tiefere Ebenen (ein Projekt) zeigen den Zurück-Chip.
- Der Tab öffnet die zuletzt genutzte Unterseite wieder (Planung beim ersten Mal: Kalender).
- Auf Tablet und Desktop werden daraus später Einträge in einer Seitenleiste.

Seitenüberschriften beginnen `--page-padding-top` (24px) unter der Statusleiste: Installierte
Web-Apps legen ab iOS 26 dort eine Unschärfe über den Inhalt, die sich aus der Web-App
heraus nicht abschalten lässt.

Ansichten derselben Daten (z. B. im Kalender) wechselt dagegen ein runder Button neben dem Plus.

## Heute (Startseite)

Die Startseite folgt der Tagesplanung. Welche Aufgabe wo steht, entscheidet genau eine
Funktion (`homeAgenda` in `packages/shared/src/agenda.ts`); jede Aufgabe steht nur einmal.

1. **Erinnerungen:** farbige Karten, waagerecht scrollbar (Aufgaben mit „Wichtige Erinnerung“).
   Ab 17 Uhr folgt **„Heute gibt es“** mit dem Gericht aus dem Wochenplan, sonst nichts.
2. **Tagesablauf:** heutige Termine und Aufgaben mit Uhrzeit, chronologisch. Je Eintrag oben
   die Zeitspanne („12:00–13:00 Uhr“), darunter ganz links das Häkchen und der Text. Aufgaben haben
   ein Häkchen, Termine ein Kalender-Symbol. Was gerade läuft, steht halbfett
   mit „Jetzt“. Vergangene Termine verschwinden; offene Aufgaben bleiben, auch wenn
   ihr Zeitraum vorbei ist (als „verpasst“, mit Schnellaktionen).
3. **Heute noch zu erledigen:** heute eingeplant ohne Uhrzeit, heute fällig, verpasste
   Planung und Überfälliges. **Überfällig** (Fälligkeit überschritten) steht kräftig mit
   Warnsymbol, **verpasst** (nur die Planung ist vorbei) kursiv mit Uhr-Symbol. Das
   Menü „…“ bietet Erledigen, Neu planen, Auf morgen verschieben und Planung entfernen.
4. **Weitere offene Aufgaben:** höchstens drei ungeplante (nahe Fälligkeit zuerst) und
   „Alle n“ zu Planung › Aufgaben. Keine Aufgabe steht zweimal.

Personen werden überall über ihre Avatare gezeigt (`AvatarStack`; keine Zuordnung = alle).

## Planung: Kalender, Aufgaben, Projekte

**Ein Dialog zum Anlegen und Bearbeiten** (`todos/TodoSheet.tsx`). Ein Eintrag besteht aus
gemeinsamen Angaben, beliebig vielen Terminen und optional einer Aufgabe; alles ist
kombinierbar. Die Unterzeile im Kopf (`todos/entryKind.ts`) nennt, was er gerade ist:

| Inhalt            | Unterzeile             | Gespeichert als                               |
| ----------------- | ---------------------- | --------------------------------------------- |
| Aufgabe           | Aufgabe                | Aufgabe ohne Planung                          |
| Aufgabe + Termine | Aufgabe mit 3 Terminen | **eine** Aufgabe, zu jedem Termin im Kalender |
| Termine           | Termin / 2 Termine     | gemeinsamer Eintrag (`groupId`), ohne Häkchen |
| nur Erinnerung    | Erinnerung             | eigenständige Erinnerung, Text = Titel        |

- **Allgemeines:** eine Karte mit Titel, Notiz und „Für wen?“. Gilt für den ganzen Eintrag und
  wird immer gespeichert (Zuständige, Beteiligte bzw. Personen der Erinnerung). Im Kalender ist
  die anlegende Person vorausgewählt, sonst „Alle“. Sichtbar ist alles im ganzen Haushalt.
- **Termine** (`SlotRows` in `todos/SchedulePicker.tsx`): eine Karte, je Termin eine Zeile mit
  Kalenderkachel, Tag und Zeit, darunter Ort und Erinnerung. Zeitlich sortiert, am Ende „Termin
  hinzufügen“. Ohne Termin zusätzlich „Nur erinnern“; so eine Erinnerung bleibt als eigene
  Zeile stehen, wenn später ein Termin dazukommt.
- **Termin im Detail** (`SlotDetail`): Beginn und Ende (je Tag und Uhrzeit), Dauer, Ganztägig; darunter
  Ort und Erinnerung nur für diesen Termin; zuletzt „Termin entfernen“.
- **Aufgabe:** Schalter „Als Aufgabe“, darunter aufklappend das Projekt. Die Gruppe steht ganz
  unten, damit sich beim Umschalten darüber nichts bewegt. Das gewählte Projekt bleibt im
  Entwurf, auch wenn der Schalter zwischendurch aus ist. Bei einer gespeicherten Aufgabe steht
  hier auch „Als erledigt markieren“.
- **Löschen:** ein Knopf ganz unten für jeden gespeicherten Eintrag, in der Primärfarbe, mit
  Nachfrage.
- **Detailansichten** sind Seiten im selben Sheet (`components/PageStack.tsx`), nie ein zweites
  Fenster. Haken und „Zurück“ behalten Änderungen im Entwurf (nur ein unberührter neuer Termin
  verschwindet bei „Zurück“); gespeichert wird mit dem Haken der Hauptansicht, ✕ verwirft.
- Termine eines Eintrags ohne Aufgabe speichert `PUT /events/entry` gemeinsam: Titel, Notiz und
  Personen für alle, fehlende Termine werden entfernt. Die Checkliste gilt für den Eintrag.
- „Einplanen“ in der Aufgabenliste nutzt dieselben Bausteine.
- Eine Fälligkeit zeigt der Dialog nicht; sie bleibt erhalten.
- Personen stehen nur als überlappende Avatare in der Zeile (`AvatarStack`, höchstens drei,
  dann „+2“), mit Namen in der Auswahl. Dieselbe Komponente zeigt sie in Aufgaben, Terminen,
  Projekten und auf der Startseite.

**Voreinstellungen je Ort**, alle änderbar: im Kalender der gezeigte Tag (in Tagesansichten
mit der nächsten freien Zeit), Tippen auf eine freie Uhrzeit übernimmt Tag und Zeit, in den
Aufgaben kein Termin, in einem Projekt das Projekt.

**Kalender:** Aufgaben sind weiß mit feinem Rand und eigenem Häkchen, Termine gefüllt.
Aufgaben ziehen (Handy: kurz halten, dann ziehen; Maus: direkt; nur der gezogene Termin ändert sich), Griff unten ändert die
Dauer, Raster 15 Minuten. Erledigte bleiben sichtbar, blass und durchgestrichen.

**Aufgaben:** oben Ansichten als Chips: Offen (Heute,
Geplant, Ohne Planung), Meine, Gemeinsam, Heute, Überfällig, Geplant, Ungeplant, Nach
Projekt, Erledigt; unten fest die Eingabeleiste zum schnellen Anlegen. Jede Zeile hat rechts den Kalender-Knopf: ohne Termin mit Plus (einplanen), mit Terminen
ohne Plus und mit einem Badge mit ihrer Zahl. Planung und Fälligkeit sind getrennt; Planen verändert nie die Fälligkeit.

**Projekte:** Liste mit Farbe, Fortschrittsbalken („4 von 7 erledigt“), Ziel und Personen;
abgeschlossene darunter. Im Projekt: Kopf mit Fortschritt und Stift zum Bearbeiten, schnell
anlegen, offene und erledigte Aufgaben. Löschen eines Projekts lässt seine Aufgaben stehen.

**Termin mit Checkliste:** Im Termin stehen die zugehörigen Aufgaben; jede wird für sich
geplant, zugeordnet und erledigt. Der Termin übernimmt keine Zeit in die Aufgaben.

**Löschen ist nicht Planung entfernen:** Löschen steht nur im Aufgaben-Sheet, mit Nachfrage.

## Haushalt

Chip-Reihe wie bei Planung: Wochenplan, Einkaufen, Rezepte. Eine eigene Übersicht gibt es nicht,
der Tab öffnet immer den Wochenplan.

- **Rezepte** (`RecipeList`, auch bei der Auswahl für den Plan): Bildkacheln `.recipe-tile` statt
  einer Liste, darunter Name, Zeit und Sterne. Die Kacheln bleiben etwa gleich groß
  (`--size-recipe-tile`), auf breiteren Displays stehen 3, 4 … nebeneinander. Ausnahme: Nur diese
  Seite darf breiter werden als `--size-content-max` (`--size-library-max`), damit das Raster den
  Platz nutzt.
- **Bild vor einer Zeile** (`RecipeThumb`): links, oben und unten gleich weit vom Rand der Gruppe,
  Rundung = `--radius-card` minus Abstand. Bei zweizeiligen Namen wächst das Bild mit.
- **Rezept ansehen:** überall `meals/RecipeView` (Bibliothek, Plan, Entwurf, Startseite). Zutaten in der
  Zubereitung sind `.ingredient-ref`: Primärtext auf heller Primärfläche, bricht um wie Text.
  Oben das Bild mit Kameraknopf (Bildmenü), daneben „Auf den Wochenplan“; beides nur bei
  gespeicherten Rezepten. Darunter Portionen, die Sterne (`components/StarRating`, eigene
  Bewertung; bei mehreren steht der Durchschnitt darunter) und der Umschalter Zutaten |
  Zubereitung. Ein nur geplantes Gericht hat statt der Sterne „Als Rezept speichern“.
- **Rezept bearbeiten:** `meals/RecipeEditor`; „Zutat einfügen“ setzt den Verweis an den Cursor.
- **Wochenplan** (`MealPlanPage`): eine Woche je Seite, eine `MealRow` je geplantem Gericht. Das
  Datum der aktuellen Woche steht in Primärfarbe; in jeder anderen führt der runde Knopf links
  neben dem Datum dorthin zurück. Die Vorgaben öffnet das Zahnrad links
  neben dem Plus, nur auf dieser Seite.
  Zustände:
  - **Leere Woche:** „Noch nichts geplant“ in der Mitte der Seite, darunter der Knopf „Neuen
    Wochenplan erstellen“ (`EmptyState action`), nicht in vergangenen Wochen.
  - **Übernommen:** ohne eigenen Hinweis; nur ansehen, Wocheneinkauf, Bearbeiten über den Stift im
    Kopf.
  - **Erstellen und Bearbeiten:** derselbe Sheet mit `EntryHeader` (✕ verwirft, Haken speichert):
    Gerichte („…“ öffnet „<Tag> ändern“, `MealPanel`), „Rezept hinzufügen“ und „Mit Bla planen“,
    Wocheneinkauf. Die Woche steht nur als Unterzeile da und ist nicht wechselbar. ✕ fragt nur
    nach, wenn etwas geändert wurde.
  - Wochen wechseln mit den Pfeilen oder durch Wischen nach links und rechts (`useSwipe`).
- **Gericht groß:** `MealCard` für „Heute gibt es“, mit und ohne Bild.

## Einstellungen

- **Oben das Profil statt einer Überschrift:** runder Avatar (`components/Avatar.tsx`,
  `--size-avatar-md` 44px, in Listen `--size-avatar-sm` 32px), daneben Name und darunter die
  E-Mail. Im Avatar steht das selbst gewählte Emoji (`users.emoji`), sonst die Initialen.
- **Profil** (Antippen des Avatars): Name und E-Mail ändern, **Mein Emoji**, Passwort ändern
  (andere Geräte werden dabei abgemeldet). Ganz unten – und nur hier – **Abmelden**.
- **Haushalt verwalten:** Haushalte (wechseln, verlassen, neu anlegen), Mitglieder, Person
  hinzufügen. Das eigene Profil steht hier nicht.
- Neue Punkte kommen in `SECTIONS` in `pages/SettingsPage.tsx`.
- Google Kalender ist vorerst ausgeblendet (`settings/GoogleSection.tsx` bleibt erhalten).

## Einkauf

**Mehrere Einkaufslisten** (Tabelle `shopping_lists`, z. B. Wocheneinkauf, Drogerie, Party):
`/haushalt/einkauf` zeigt zuerst alle Listen mit der Zahl offener Artikel. Antippen öffnet eine
Liste (`/haushalt/einkauf/:liste`), der Stift benennt sie um oder löscht sie, „Neue
Einkaufsliste“ legt eine an. Die Listen stehen auch als Chips unter „Einkaufen“ (Haushalt ›
Einkaufen › Party). Das Plus oben rechts legt eine neue Liste an. Die letzte Liste
lässt sich nicht löschen; ein neuer Haushalt startet mit „Einkaufsliste“.

In einer Liste:

Schnell wie in Bring: tippen, Enter, weitertippen. Die Eingabe liegt fest unten im Stil der
KI-Eingabe; Vorschläge und Mengen erscheinen darüber. Die Tastatur bleibt offen, auch beim
Antippen von Vorschlägen und Mengen. Enter bei einem halben Wort („Gurk“) nimmt den ersten
Vorschlag; bei seltenen Artikeln erst, wenn das meiste getippt ist („Holz“ bleibt „Holz“).

- Mengen direkt mitschreiben: „2 kg Kartoffeln“, „Milch 2 l“, „3x Joghurt“
  (`parseShoppingInput` in `packages/shared/src/shopping-quantities.ts`).
- Vorschläge erscheinen als kleine Kacheln wie in der Liste, ab fünf in zwei Zeilen und seitlich
  scrollbar. Antippen fügt sofort hinzu.
- **Mengenleiste** (`shopping/QuantityPanel.tsx`): erscheint danach für den gerade hinzugefügten
  Artikel. Eine Zeile mit fertigen Mengen samt Einheit („500 g“, „1 kg“), ein Tipp übernimmt sie.
  Rechts, immer sichtbar, das Feld „Andere“: Eine bloße Zahl bekommt die passende Einheit, freier Text bleibt; das
  Ergebnis steht daneben als hervorgehobener Chip. „Ohne Menge“ schließt die Leiste, Weitertippen
  überspringt sie. Die Mengen kommen aus dem Mengenprofil des Artikels (`quantityProfiles`).
- **Eigenes Icon:** Bei Artikeln, die der Katalog nicht kennt, steht ganz links in der Mengenzeile
  „Icon“ (`shopping/IconPicker.tsx`): alle Food-Icons und allgemeine Symbole (`articleSymbols` in
  `packages/shared/src/shopping-icons.ts`), mit Suche. Die Wahl steht in `shopping_articles.icon`
  und gilt für den Haushalt auch künftig.
- **Kacheln:** quadratisch, Hintergrund in der Farbe der Kategorie, oben das Icon, darunter der
  Name (bis zwei Zeilen) und direkt darunter die Menge in einer kleinen, etwas dunkleren Box,
  abgekürzt („3 Stk.“); lange Angaben werden gekürzt. Alles steht als
  Block in der Mitte der Kachel, die Icons sind überall gleich groß. Antippen hakt
  ab, unter „Zuletzt gekauft“ holt ein Tippen den Artikel zurück.
- **Icons** (`shopping/ArticleIcon.tsx`): Food-Icon aus dem Katalog, sonst Phosphor
  (`shopping/articleIcons.ts`), sonst der Anfangsbuchstabe. Die 743 SVGs stammen aus dem
  npm-Paket `food-icon-pack`; `vite.food-icons.ts` liefert sie vom eigenen Server aus, geladen
  werden nur die gezeigten. Der Lizenzhinweis (CC BY 4.0) unten in den Einstellungen ist Pflicht.
- **Artikelkatalog:** siehe [ARCHITEKTUR.md](ARCHITEKTUR.md#artikelkatalog).
- **Eigene Artikel:** Jeder eingetragene Artikel landet in der Tabelle `shopping_articles` des
  Haushalts, auch Begriffe, die der Katalog nicht kennt. Sie erscheinen danach als Vorschläge,
  meistgenutzte zuerst. Bei einem unbekannten Artikel fragt das Feld über der Eingabe einmal
  nach der Kategorie; die Wahl gilt auch für künftige Einträge.
- **Leiste der Liste:** Oben in jeder Einkaufsliste wechselt links ein Umschalter zwischen
  **Kacheln** und **Liste** (Zeilen mit Icon, Name, Menge; die Wahl merkt sich das Gerät),
  rechts wählt man den **Markt** (Tabelle `shopping_stores`). Die Artikel stehen in dessen
  Laufreihenfolge der Kategorien. Der Stift hinter einem Markt öffnet seine Bearbeitung
  (Name, Reihenfolge per Ziehen am Griff oder mit den Pfeilen), „Neuer Markt“ legt einen an.
  Ein Haushalt startet mit „Standard“ (übliche Reihenfolge: Obst & Gemüse zuerst, Tiefkühl
  zuletzt), „REWE Andernach“ und „HIT Andernach“. Die Auswahl merkt sich jedes Gerät.

## Kalender

Zwei Modi, umschaltbar über den runden Button neben dem Plus:

- **Geteilt (pro Person):** Tagesansicht mit einer Spalte pro Person. Die Namen (und Ganztägiges)
  gehören zur weißen Fläche und bleiben beim Scrollen oben stehen, samt runden Ecken.
- **Kalender:** wie im Apple-Kalender mit den Zoomstufen Jahr → Monat → Woche → Tag.

Bedienung:

- **Pinch** (zwei Finger) wechselt die Zoomstufe; hineinzoomen öffnet den Tag bzw. Monat
  unter den Fingern. Am Rechner: Strg + Mausrad oder Trackpad-Pinch.
- **Monat und Jahr scrollen endlos** senkrecht; die Überschrift zeigt immer den Monat bzw.
  das Jahr, das gerade oben steht.
- **Wischen** nach links/rechts blättert in Tag und Woche weiter.
- **„Heute“** unten links (und Antippen der Überschrift) springt zurück: im Kalender-Modus
  in den Monat mit dem heutigen Tag, in der geteilten Ansicht auf heute.
- Zoomen und Blättern sind **animiert** (View Transitions, ab iOS 18): hineinzoomen vergrößert
  vom Punkt unter den Fingern aus, Wischen gleitet seitlich. Ohne Unterstützung oder bei
  „Bewegung reduzieren“ wechselt die Ansicht sofort.
- Der Browser-Zoom ist auf der Kalenderseite abgeschaltet, damit ein Pinch nie die Seite
  vergrößert. Die Sperre sitzt auch direkt am berührten Element: Wechselt die Ansicht mitten
  in der Geste, landen Safaris weitere Touch-Events sonst bei einem entfernten Element und die
  Seite würde doch vergrößert. Bleibt trotzdem ein Zoom übrig, setzt die App ihn nach der
  Geste zurück.
- Überschrift, Ansichts-Button und Plus bleiben oben immer sichtbar.
- Modus, Zoomstufe und Datum stehen in der URL (`/kalender?modus=kalender&zoom=monat&datum=…`).

Tagesansicht:

- Zeitachse 0–24 Uhr, die Seite scrollt senkrecht. Beim Öffnen springt sie zur aktuellen Uhrzeit.
- Eine Spalte pro Person, die eigene zuerst.
- **Einzeltermine:** Pastellfläche in der Spalte der Person.
- **Gemeinsame Termine:** kräftigere Fläche (`--color-event-shared`), die sich über die Spalten aller Beteiligten erstreckt.
- Eine Linie zeigt die aktuelle Uhrzeit.
- Die Positionen berechnet `apps/web/src/calendar/layout.ts`, mit Tests.
- Woche und Monat zeigen bis zu drei Einträge pro Tag, das Jahr zwölf Mini-Monate.
- Noch offen: Termine, die sich in einer Spalte überschneiden, liegen übereinander.

## Eingabeleiste unten (`components/Composer.tsx`)

Schnelles Anlegen sieht überall gleich aus und funktioniert gleich: Einkaufsliste, Aufgaben,
Aufgaben im Projekt. Die Leiste sitzt fest über der Tab-Leiste (bei offener Tastatur direkt
darüber), über die ganze Breite, mit Höhe, Fläche, Schatten und seitlichem Abstand der Tab-Leiste, mit ✕ zum Leeren und Pfeil zum Hinzufügen. Enter legt an,
das Feld leert sich sofort und die Tastatur bleibt offen. Vorschläge stehen in einem Bereich
darüber (`panel`). Die Seite braucht `has-composer`, damit unten nichts verdeckt wird.
In einem Formular (Aufgaben im Termin) gibt es dieselbe Leiste an Ort und Stelle (`inline`);
Enter speichert dort nur die Aufgabe, nicht den Termin.

## Zum Aktualisieren ziehen (`components/PullToRefresh.tsx`)

Auf jeder Seite: ganz oben die Seite mit einem Finger nach unten ziehen. Oben erscheint ein
Kreis mit Pfeil, der dem Finger folgt; dreht sich der Pfeil nach oben, reicht die Strecke.
Loslassen lädt alle gerade angezeigten Daten neu, der Kreis dreht sich solange (mindestens
kurz, damit man es sieht). Gilt auch in scrollbaren Bereichen (Kalender), wenn sie ganz oben
stehen. Nicht in Sheets, Eingabefeldern und der Leiste unten; Pinch-Zoom und das Ziehen von
Aufgaben im Kalender haben Vorrang. Das eigene Neuladen des Browsers ist aus.

**Nachfedern:** In der installierten App auf iPhone und iPad federn Seiten und Sheets am Anfang und
Ende wie in nativen Apps nach. Das macht iOS selbst, die App schaltet es nur nicht ab
(`overscroll-behavior` in `base.css`, `sheets.css`); nichts davon nachbauen. Neue Scrollbereiche
bekommen höchstens `contain`, nie `none`.

## Uhrzeit eingeben (`components/TimeInput.tsx`)

Kein Auswahlrad: zwei Zahlenfelder (Stunden : Minuten) mit der Zahlentastatur. Erst zwei
Ziffern Stunden, dann springt der Cursor zu den Minuten, die mit „00“ vorbelegt sind; die Zeit
gilt schon nach den Stunden (15 → 15:00). Nach zwei Minutenziffern schließt die Tastatur.
Eine Ziffer ab 3 bei Stunden (ab 6 bei Minuten) reicht: 9 → 09. Die erste Ziffer nach dem
Antippen ersetzt den alten Inhalt. Wohin man auch tippt (auch auf die Minuten), die Eingabe
beginnt bei den Stunden; Rücktaste im leeren Minutenfeld springt zu den Stunden. Die Ziffern
stehen eng und halbfett (wie Beschriftungen).
Gilt für alle Uhrzeiten (Termin-Kasten, Termin bearbeiten).

## Kein automatisches Ausfüllen (`lib/noAutofill.ts`, `components/Field.tsx`)

Eingabefelder schlagen nichts aus Kontakten oder dem Verlauf vor: Formulare und Felder haben
`autocomplete="off"`. Safari beachtet das für Kontaktvorschläge nicht, sondern erkennt Felder
an Wörtern wie „Titel“, „Name“, „E-Mail“, „Ort“; darum bekommen solche Beschriftungen über
`plainLabel()` ein unsichtbares Wortverbindungszeichen. `Field` macht beides von selbst,
solange kein eigenes `autoComplete` angegeben ist. Ausnahme: Anmeldung, Einrichtung und
Passwörter behalten ihre Angaben, damit der Passwortmanager funktioniert.

## Persönliche Primärfarbe (`lib/theme.ts`, Einstellungen › Profil › Meine Farbe)

Jede Person wählt eine Primärfarbe: 8 Vorschläge (Petrol `#137b7c` ist Standard) oder das Farbrad.
Gespeichert wird sie im Konto (`users.accentColor`, #rrggbb). Daraus berechnet die App:

- `--color-primary`: Plus-Knöpfe, Buttons, Schalter, Häkchen, Fortschritt, heute im Kalender
- `--color-on-primary`: Weiß oder fast Schwarz, je nachdem, was auf der Farbe lesbar ist
- `--color-primary-subtle`: Pastellton (12 % Farbe in Weiß) für aktive Flächen; `--color-primary-muted` kräftiger
- `--color-primary-text`: Primärfarbe als Schrift/Icon auf Weiß und Pastell, notfalls
  abgedunkelt (mind. 4.5:1), damit z. B. Gelb lesbar bleibt

Prinzip: Aktives als Fläche in Primärfarbe (Plus, Button) oder als Primärfarbe auf Pastell mit
Rand in Primärfarbe (gewählte Chips, Datums-Chips, Ansichts-Umschalter, gewähltes Emoji,
gewählter Menüeintrag). Aktiver Tab unten und das Bereichs-Icon in der Chip-Reihe in
`--color-primary-text`. Zweitrangige Buttons und runde Zweit-Knöpfe: Pastell mit Primärschrift.
Termine einer Person haben Pastell als Hintergrund. Informationsfarben (Mülltonnen,
Kategorien) bleiben davon unberührt. Die zuletzt bekannte Farbe liegt im localStorage und wird
vor dem ersten Zeichnen gesetzt, damit nichts aufflackert.

## Erinnerungen (`components/ReminderPages.tsx`, `components/ReminderEditor.tsx`)

- Erinnerungen sind ein eigenes Konzept (Tabelle `reminders`): zu einem Termin, zu einer
  Aufgabe (optional zu einem bestimmten ihrer Termine) oder eigenständig. Mehrere je Eintrag.
- **Relativ** (Vorlauf in Minuten oder Tagen) wandert mit, wenn der Termin verschoben wird;
  **absolut** (fester Tag, optional Uhrzeit) bleibt. Ohne Uhrzeit gilt der ganze Tag.
- Der Zeitpunkt wird gespeichert (`fireAt`) und bei jeder Änderung am Bezug neu berechnet –
  Grundlage für spätere Push-Benachrichtigungen (`notifiedAt`).
- Im Dialog hat jeder Termin seine eigenen Erinnerungen, in seiner Detailansicht: „Keine“,
  Voreinstellungen wie in üblichen Kalendern oder „Datum und Uhrzeit“. Ohne Termin gibt es
  „Nur erinnern“ mit festem Tag und Uhrzeit.
- Bei ganztägigen Einträgen nur Tage, mit Uhrzeit oder „Ganzer Tag“. Beim Import und in der
  einzelnen Erinnerung steht dieselbe Auswahl kompakt als `ReminderEditor`.
- Startseite: fällige Erinnerungen aus allen Quellen oben als Karten (`activeReminders`).
  Antippen öffnet Termin, Aufgabe bzw. Erinnerung – die Karte bleibt. Nur Aufgaben haben ein
  Häkchen: es erledigt die Aufgabe, die Karte bleibt abgehakt stehen. Karten gehen von selbst,
  wenn der Anlass vorbei ist (Termin zu Ende, erledigte Aufgabe nach ihrem Tag, eigenständige
  am Ende ihres Tages); offene Aufgaben bleiben, bis sie erledigt sind. Aufgaben mit Karte
  stehen darunter nicht noch einmal.

## Datenimport (Einstellungen › Haushalt verwalten › Datenimport)

- ICS-Dateien bis 2 MB, gelesen mit `ical.js` (keine KI). Wiederholungen werden bis zwei Jahre
  voraus aufgelöst; Abweichungen einzelner Vorkommen und Absagen werden berücksichtigt.
- Ablauf: Datei → Einstellungen (Termine, Aufgaben fällig am Tag oder beides: Aufgaben mit
  Termin; ganztägig, Vergangenes,
  Erinnerungen, je Kategorie mitnehmen, Farbe und Erinnerungstext) → Vorschau (schreibt
  nichts) → „n Einträge importieren“.
- Wiedererkennung über die ICS-UID samt Vorkommen (`externalKey`): erneutes Importieren legt
  nichts doppelt an; geänderte Einträge werden nur in Titel, Zeit, Ort und Notiz aktualisiert.
- Farben je Kategorie werden aus dem Namen vorgeschlagen (Restmüll, Bio, Papier, Gelb …) und
  sind frei änderbar; nichts ist auf eine Stadt zugeschnitten.

## Termine bearbeiten

- Ein bestehender Termin öffnet sich in derselben Maske, darunter seine Checkliste. „Als
  Aufgabe“ macht ihn zu einer abhakbaren Aufgabe (der Termin entfällt). Nimmt man seinen
  letzten Termin weg, geht er nur als Aufgabe weiter oder wird gelöscht.
- Ganztägige Termine stehen nicht im Tagesablauf der Startseite; woran zu denken ist (z. B.
  Mülltonne), zeigen die Erinnerungen oben.

## Feste Kopfleiste

- Die erste Zeile jeder Seite (Bereichs-Icon, Chips, Plus; `PageToolbar`) bleibt beim
  Scrollen oben stehen – mit dem Seitenhintergrund bis unter die Statusleiste und einem weichen
  Übergang darunter (`--size-header-fade`). Im Kalender gilt dasselbe für den Kalenderkopf.

## Sheets und KI-Chat

- Jeder Sheet öffnet sich ganz bis nach oben (`--size-sheet`), egal wie viel darin steht;
  darüber bleibt ein schmaler Streifen der Seite sichtbar.
- Jeder Sheet gleitet von unten herein und wieder hinaus (`--duration-sheet`,
  `--duration-sheet-out`, `--easing-sheet`), der Hintergrund blendet mit. Dafür bleibt `<Sheet>`
  immer eingehängt und bekommt `open`; `{offen && <Sheet open>}` würde ohne Animation
  verschwinden. Der letzte Inhalt bleibt beim Schließen von selbst stehen.
- Jeder Sheet (`components/Sheet`) hat oben einen Griff. Steht der Inhalt ganz oben, schließt
  ein Zug nach unten den Sheet (`useSheetDrag`); kurze Züge federn zurück, Eingabefelder und
  seitliche Gesten bleiben unberührt.
- KI (`components/AiChat.tsx`): Der KI-Button öffnet den Chat, die Eingabe ist gleich aktiv.
  Nach dem Absenden schließt sich die Bildschirmtastatur, damit die Antwort Platz hat.
  Eigene Nachrichten rechts in der Primärfarbe, links der Hai (`ChatShark`, gespiegelt) mit
  seiner weißen Sprechblase. Schließen (✕ oder wegwischen) beendet das Gespräch.
- **Blå-Sprache** (`lib/blaa.ts`, `BlaaText`): Der Hai redet sofort nach dem Absenden, nur mit
  „Bla“, „laber“ und „Palaber“. Rein lokal: geht nie an die KI und nie in den Verlauf. Höchstens
  15 Wörter; dauert es länger, erneuern sie sich an Ort und Stelle. Trifft die Antwort ein,
  liegt sie an derselben Stelle darüber und blendet Wort für Wort weich über, die Blase wächst mit
  (höchstens gut 3 s); danach erscheinen die Verweise, und der Hai kommt zur Ruhe.
  Es spricht immer nur der aktuelle Hai; fertige Nachrichten werden nie wieder animiert. Bei
  „Bewegung reduzieren“ stehen Hai und Wörter still.
- Die Mundbewegung steckt in `public/ki-hai-spricht.svg` und bleibt unverändert; das Nicken
  macht `ChatShark`. Keine weiteren Effekte.
- Antworten dürfen einfaches Markdown enthalten (`lib/richText.ts`); Links werden zu Text.
- **Verweise** (`AiReferences`): Unter der Antwort steht jedes angelegte oder geänderte Objekt als
  Zeile zum Öffnen. Einträge öffnen sich über dem Chat, Einkaufslisten blenden ihn aus – der
  KI-Button zeigt ihn danach unverändert wieder. Gelöschtes heißt „Nicht mehr verfügbar“.

## Dialoge: weiße Gruppen auf Graubeige

- Gilt für alle Formulare im Sheet: Eintrag, Termin, Aufgabe, „Einplanen“, Projekt, Erinnerung,
  Einkaufsliste, Markt. Seitenhintergrund, weiße Gruppen ohne Rahmen.
- Kopfzeile (`EntryHeader`): links ✕ bzw. „Zurück“, mittig der Titel mit optionaler Unterzeile
  in der Primärfarbe, rechts der Haken. Sie bleibt beim Scrollen stehen; einen Speichern-Knopf
  unten gibt es nicht.
- Titel bzw. Name (`TitleInput`) groß und fett, direkt darunter die Notiz (`NoteInput`) in
  normaler Schrift: in einer weißen Karte, ohne Bezeichnung und ohne Trennlinie dazwischen; beide
  wachsen mit. Allein in einer Karte ist `NoteInput` so hoch wie eine Zeile, der Text steht mittig.
  Grau sind nur Platzhalter.
- Beschriftungen stehen klein und grau über der Karte (`FormGroup`), Werte in Zeilen rechts
  (`FormRow`). Datum (`DateInput`, „23. Dez. 2026“) und Uhrzeit sind graue Pillen.
- „Beginn“ und „Ende“ haben je Tag und Uhrzeit. Reine Termine können über mehrere Tage gehen
  (`todos/slotTime.ts`); Aufgaben enden am selben Tag, sonst zeigt der Dialog einen Hinweis.
  Verschiebt man den Beginn, wandert das Ende mit.
