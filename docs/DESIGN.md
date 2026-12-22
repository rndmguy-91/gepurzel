# Design

gepurzel ist eine ruhige, ernsthafte Alltags-App. Das Design soll entlasten, nicht unterhalten.

## Grundsätze

- **Mobile first:** Zuerst wird alles für das iPhone gebaut. Tablet, Desktop und der große Touchscreen folgen später über `min-width`-Media-Queries.
- **Schwarz-Weiß:** Vorerst nur Graustufen. Primär- und Sekundärfarbe sind als Tokens angelegt und zeigen noch auf Grau. Später ändert sich nur der Token.
- **Keine bunten Icons oder Emojis** in der Oberfläche. Icons übernehmen immer die Textfarbe.
- **Farbe nur, wo sie Information trägt:** Erinnerungen (z. B. Farbe der Mülltonne) und
  Einkaufskategorien. Auch diese Farben sind Tokens (`--color-tag-*`, `--color-category-*`).
- **Design Tokens statt fester Werte:** Komponenten verwenden ausschließlich Tokens.

## Design Tokens

Alle Tokens stehen in [`apps/web/src/styles/tokens.css`](../apps/web/src/styles/tokens.css).

| Gruppe           | Beispiele                                                                                   | Zweck                                    |
| ---------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Grundpalette     | `--gray-50` … `--gray-900`, `--white`, `--black`                                            | nur innerhalb von `tokens.css` verwenden |
| Farben           | `--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-border`     | Flächen und Text                         |
| Marke            | `--color-primary`, `--color-on-primary`, `--color-secondary`, `--color-on-secondary`        | Buttons, Hervorhebungen                  |
| Schrift          | `--font-family`, `--font-size-xs` … `--font-size-3xl`, `--font-weight-*`, `--line-height-*` | Typografie                               |
| Laufweite        | `--tracking-heading` (−0.05em, entspricht −50 in Figma/Adobe)                               | engere Überschriften                     |
| Abstände         | `--space-1` … `--space-12` (4px-Raster)                                                     | Grundwerte                               |
| Innenabstände    | `--padding-page-x`, `--padding-card`, `--padding-row-*`, `--padding-control-*`              | Polsterung                               |
| Zwischenabstände | `--gap-xs` … `--gap-lg`, `--gap-section`                                                    | `gap` in Flex und Grid                   |
| Radien           | `--radius-sm` … `--radius-xl`, `--radius-card`, `--radius-control`                          | Ecken                                    |
| Größen           | `--size-touch` (44px), `--size-icon-*`, `--size-tabbar`, `--size-content-max`               | Tippflächen, Icons, Layout               |
| Kalender         | `--calendar-hour-height`, `--color-event-single-*`, `--color-event-shared-*`, `--color-now` | Tagesansicht                             |

Regel: In Komponenten nur semantische Tokens verwenden (`--color-*`, `--padding-*`, `--gap-*`, `--radius-card` …), nie `--gray-*` oder feste Werte.

## Schrift

**Google Sans** (Variable Font, Gewichte 400–700) über `@fontsource-variable/google-sans`. Die Schrift wird mit der App ausgeliefert. Es gehen keine Anfragen an Google-Server, das ist datenschutzfreundlich und funktioniert offline.

Überschriften (`h1`–`h3`, Wortmarke) nutzen `--tracking-heading`.

## Icons

**Phosphor Icons** (`@phosphor-icons/react`):

- Linien-Icons, die per `currentColor` die Textfarbe übernehmen und damit über Tokens einfärbbar sind.
- Mehrere Strichstärken. Die Tab-Leiste nutzt `regular` für inaktive und `fill` für den aktiven Tab.
- Importiert werden die Namen mit `Icon`-Endung, z. B. `HouseIcon`. Die Namen ohne Endung sind veraltet.
- Die Größe kommt aus CSS (`.icon-sm`, `.icon-md`, `.icon-lg` bzw. `--size-icon-*`), nicht aus der `size`-Prop.
- Artikel im Einkauf bekommen ebenfalls Phosphor-Icons (rund 50 Lebensmittel und Drogerieartikel,
  `apps/web/src/shopping/articleIcons.ts`). Ohne passendes Icon steht der Anfangsbuchstabe da.
  Andere Bibliotheken mit mehr Lebensmitteln (Lucide, Tabler) haben einen anderen Strich und
  werden bewusst nicht gemischt.

## Navigation

Unten eine feste Tab-Leiste (`apps/web/src/components/TabBar.tsx`) mit fünf Bereichen:

| Tab           | Route                                                                | Inhalt                                         |
| ------------- | -------------------------------------------------------------------- | ---------------------------------------------- |
| Heute         | `/`                                                                  | Persönliche Tagesübersicht                     |
| Planung       | `/planung/kalender`, `/planung/aufgaben`, `/planung/projekte/:id`    | Kalender, Aufgaben, Projekte über Chip-Reihe   |
| Haushalt      | `/haushalt`, `/haushalt/einkauf/:liste`, `/haushalt/rezepte` …       | Einkaufen, Rezepte, Wochenplan über Chip-Reihe |
| Einstellungen | `/einstellungen`, `/einstellungen/profil`, `/einstellungen/haushalt` | Profil oben, darunter Haushalt verwalten       |

Alte Adressen (`/kalender`, `/todos`, `/essen/…`, `/mehr/…`) leiten auf die neuen um.

Wunschliste und Freizeit kommen später als weitere Bereiche dazu.

Die **KI-Leiste** (`components/AiBar.tsx`) gibt es nur auf Heute: schmal und schwebend über
der Tab-Leiste (bei offener Tastatur direkt über der Tastatur, `lib/useKeyboardInset.ts`), mit Plus für Bilder, Textfeld und Mikrofon (Web Speech API, braucht HTTPS).
Neue Einträge legt man mit dem **runden schwarzen Plus** oben rechts an (Planung, Haushalt). Es ist überall derselbe Knopf (`.fab`), so hoch wie die Chips (`--size-fab` =
`--size-chip`, 36px) mit dem Plus mittig. Bei Haushalt öffnet es ein Menü: neue Einkaufsliste,
neues Rezept und Wochenplan (die beiden letzten noch ausgegraut, „Kommt bald“). In Planung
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
    (schwarz) und rechts dessen Unterbereiche (z. B. Haushalt › Einkaufen › Party). Zurück geht
    genau eine Ebene hoch.
  - Die Reihe scrollt seitlich und blendet rechts weich aus, solange dort noch Chips
    verborgen sind.
- **Rechts ein fester Knopf** (`action`), meist das Plus mit Menü. Er scrollt nicht mit.
- **Flache Variante** (`flat`, bei Planung): Icon und alle Bereiche bleiben stehen, der
  aktive ist schwarz; erst tiefere Ebenen (ein Projekt) zeigen den Zurück-Chip.
- Der Tab öffnet die zuletzt genutzte Unterseite wieder (Planung beim ersten Mal: Kalender).
- Auf Tablet und Desktop werden daraus später Einträge in einer Seitenleiste.

Seitenüberschriften beginnen `--padding-page-top` (24px) unter der Statusleiste: Installierte
Web-Apps legen ab iOS 26 dort eine Unschärfe über den Inhalt, die sich aus der Web-App
heraus nicht abschalten lässt.

Ansichten derselben Daten (z. B. im Kalender) wechselt dagegen ein runder Button neben dem Plus.

## Heute (Startseite)

Die Startseite folgt der Tagesplanung. Welche Aufgabe wo steht, entscheidet genau eine
Funktion (`homeAgenda` in `packages/shared/src/agenda.ts`); jede Aufgabe steht nur einmal.

1. **Erinnerungen:** farbige Karten, waagerecht scrollbar (Aufgaben mit „Wichtige Erinnerung“).
2. **Tagesablauf:** heutige Termine und Aufgaben mit Uhrzeit, chronologisch. Aufgaben haben
   ein Häkchen, Termine ein Kalender-Symbol. Was gerade läuft, steht mit „jetzt“ und
   schwarzem Balken. Vergangene Termine verschwinden; offene Aufgaben bleiben, auch wenn
   ihr Zeitraum vorbei ist (als „verpasst“, mit Schnellaktionen).
3. **Heute noch zu erledigen:** heute eingeplant ohne Uhrzeit, heute fällig, verpasste
   Planung und Überfälliges. **Überfällig** (Fälligkeit überschritten) steht kräftig mit
   Warnsymbol, **verpasst** (nur die Planung ist vorbei) kursiv mit Uhr-Symbol. Das
   Menü „…“ bietet Erledigen, Neu planen, Auf morgen verschieben und Planung entfernen.
4. **Weitere offene Aufgaben:** höchstens drei ungeplante (nahe Fälligkeit zuerst) und
   „Alle n“ zu Planung › Aufgaben. Keine Aufgabe steht zweimal.

Personen werden überall über ihre Avatare gezeigt (`AvatarStack`; keine Zuordnung = alle).

## Planung: Kalender, Aufgaben, Projekte

**Ein Dialog für neue Einträge** (`todos/TodoSheet.tsx`, Titel „Neuer Eintrag“) mit zwei
Kästen (`components/ToggleBox.tsx`): links der Schalter, daneben Titel und Zusammenfassung,
rechts der Pfeil zum Auf- und Zuklappen (weich animiert, ohne bei „Bewegung reduzieren“).

| Schalter         | Ergebnis                                                      |
| ---------------- | ------------------------------------------------------------- |
| nur Aufgabe      | Aufgabe ohne Planung (Aufgaben, nicht im Kalender)            |
| Aufgabe + Termin | eingeplante Aufgabe, zu jedem Termin im Kalender, mit Häkchen |
| nur Termin       | reine Termine ohne Häkchen (einer je Termin-Abschnitt)        |

**Termin** (`todos/SchedulePicker.tsx`): je Termin die Felder Datum, Beginn und Ende (gleich
gestaltet), darunter die Dauer als Schnellwahl (15 Min., 30 Min., 1 Std., 2 Std.) und
„Ganztägig“ (an = am Tag ohne Uhrzeit). Darunter, unter einer Trennlinie bis zum Rand,
„Weiteren Termin hinzufügen“: hängt einen Abschnitt an (einen Tag nach dem letzten, gleiche
Zeit); ab zwei Terminen hat jeder ein ✕. Ein reiner Termin braucht kein „Wer?“: sichtbar ist
er im ganzen Haushalt, zugeordnet der Person, die ihn anlegt. **Aufgabe**: Für wen?, Projekt. Darunter
die Notiz. Fälligkeit, Erinnerung und die Zuordnung zu einem Termin zeigt der Dialog nicht
mehr; beim Bearbeiten bleiben sie erhalten. Voreinstellung: im Kalender nur „Termin“, sonst
„Aufgabe“. Derselbe Termin-Kasten steht im „Einplanen“-Sheet einer Aufgabenzeile. Sheets
scrollen nie seitlich; beim Öffnen hat der Sheet selbst den Fokus, nicht das ✕.

**Voreinstellungen je Ort**, alle änderbar: im Kalender der gezeigte Tag (in Tagesansichten
mit der nächsten freien Zeit), Tippen auf eine freie Uhrzeit übernimmt Tag und Zeit, in den
Aufgaben kein Termin, in einem Projekt das Projekt.

**Kalender:** Aufgaben sind hell mit gestricheltem Rand und eigenem Häkchen, Termine gefüllt.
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

## Haushalt: Startseite

Ohne gewählten Bereich (`/haushalt`) zeigt Haushalt oben das **nächste Gericht** der Woche
(bis es Rezepte und Wochenplan gibt, ein Hinweis mit Weg zum Wochenplan) und darunter eine
**Vorschau der Einkaufsliste**: fünf Kacheln in der Reihenfolge des gewählten Markts, die
sechste („…“, „n weitere“) öffnet die Liste. Gezeigt wird die zuletzt geöffnete Liste.

## Einstellungen

- **Oben das Profil statt einer Überschrift:** runder Avatar (`components/Avatar.tsx`,
  `--size-avatar` 44px, in Listen `--size-avatar-sm` 32px), daneben Name und darunter die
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
KI-Leiste; Vorschläge und Mengen erscheinen darüber. Die Tastatur bleibt offen, auch beim
Antippen von Vorschlägen und Mengen. Enter bei einem halben Wort („Gurk“) nimmt den ersten
Vorschlag.

- Mengen direkt mitschreiben: „2 kg Kartoffeln“, „Milch 2 l“, „3x Joghurt“
  (`parseShoppingInput` in `packages/shared/src/shopping.ts`).
- Vorschläge aus dem Katalog antippen fügt sofort hinzu.
- Danach bietet eine Mengenleiste passende Mengen für den gerade hinzugefügten Artikel an
  (z. B. „500 g“ bei Hackfleisch) plus ein kleines Feld für eigene Mengen. Wer sie ignoriert
  und weitertippt, behält den Artikel ohne Menge. Artikel stehen als
  Kacheln in der Farbe ihrer Kategorie, mit Icon oder Anfangsbuchstabe. Antippen hakt sie ab,
  unter „Zuletzt gekauft“ holt ein Tippen sie zurück.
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

- **Geteilt (pro Person):** Tagesansicht mit einer Spalte pro Person.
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
- **Einzeltermine:** heller Block mit schwarzem Markierungsstreifen in der Spalte der Person.
- **Gemeinsame Termine:** schwarzer Block, der sich über die Spalten aller Beteiligten erstreckt.
- Eine Linie zeigt die aktuelle Uhrzeit.
- Die Positionen berechnet `apps/web/src/calendar/layout.ts`, mit Tests.
- Woche und Monat zeigen bis zu drei Einträge pro Tag, das Jahr zwölf Mini-Monate.
- Noch offen: Termine, die sich in einer Spalte überschneiden, liegen übereinander.

## Eingabeleiste unten (`components/Composer.tsx`)

Schnelles Anlegen sieht überall gleich aus und funktioniert gleich: Einkaufsliste, Aufgaben,
Aufgaben im Projekt. Die Leiste sitzt fest über der Tab-Leiste (bei offener Tastatur direkt
darüber), im Stil der KI-Leiste mit ✕ zum Leeren und Pfeil zum Hinzufügen. Enter legt an,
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
Aufgaben im Kalender haben Vorrang. Das eigene Neuladen bzw. Federn des Browsers ist aus
(`overscroll-behavior-y: none`).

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

Jede Person wählt eine Primärfarbe: 8 Vorschläge (Schwarz ist Standard) oder das Farbrad.
Gespeichert wird sie im Konto (`users.accentColor`, #rrggbb). Daraus berechnet die App:

- `--color-primary`: Plus-Knöpfe, Buttons, Schalter, Häkchen, Fortschritt, heute im Kalender
- `--color-on-primary`: Weiß oder fast Schwarz, je nachdem, was auf der Farbe lesbar ist
- `--color-primary-soft`: Pastellton (14 % Farbe in Weiß) für Hintergründe
- `--color-primary-ink`: Primärfarbe als Schrift/Icon auf Weiß und Pastell, notfalls
  abgedunkelt (mind. 4.5:1), damit z. B. Gelb lesbar bleibt

Prinzip: Aktives als Fläche in Primärfarbe (Plus, Button) oder als Primärfarbe auf Pastell mit
Rand in Primärfarbe (gewählte Chips, Datums-Chips, Ansichts-Umschalter, gewähltes Emoji,
gewählter Menüeintrag). Aktiver Tab unten und das Bereichs-Icon in der Chip-Reihe in
`--color-primary-ink`. Zweitrangige Buttons und runde Zweit-Knöpfe: Pastell mit Primärschrift.
Termine einer Person haben Pastell als Hintergrund. Informationsfarben (Mülltonnen,
Kategorien) bleiben davon unberührt. Die zuletzt bekannte Farbe liegt im localStorage und wird
vor dem ersten Zeichnen gesetzt, damit nichts aufflackert.

## Erinnerungen (`components/ReminderEditor.tsx`, `components/ReminderBox.tsx`)

- Erinnerungen sind ein eigenes Konzept (Tabelle `reminders`): zu einem Termin, zu einer
  Aufgabe (optional zu einem bestimmten ihrer Termine) oder eigenständig. Mehrere je Eintrag.
- **Relativ** (Vorlauf in Minuten oder Tagen) wandert mit, wenn der Termin verschoben wird;
  **absolut** (fester Tag, optional Uhrzeit) bleibt. Ohne Uhrzeit gilt der ganze Tag.
- Der Zeitpunkt wird gespeichert (`fireAt`) und bei jeder Änderung am Bezug neu berechnet –
  Grundlage für spätere Push-Benachrichtigungen (`notifiedAt`).
- Im Dialog „Neuer Eintrag“ ist „Erinnerung“ ein eigener Kasten mit Schalter, wie „Termin“
  und „Aufgabe“ (`components/ReminderBox.tsx`), frei kombinierbar: mit Termin bezieht sie sich
  auf ihn (bei mehreren: „Für jeden Termin“ oder nur einen), ohne Termin gilt ein fester Tag,
  allein ist es eine eigenständige Erinnerung (Text = Titel).
- Eine Auswahl wie in üblichen Kalendern; bei ganztägigen Einträgen nur Tage (mit optionaler
  Uhrzeit). Derselbe `ReminderEditor` im Dialog und beim Import.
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

- Ein bestehender Termin öffnet sich in derselben Maske wie „Neuer Eintrag“, nur mit
  „Speichern“: „Termin“ bleibt an, darunter Erinnerungen und die Checkliste des Termins.
  „Aufgabe“ einschalten macht aus dem Termin eine abhakbare Aufgabe (der Termin entfällt).
- Ganztägige Termine stehen nicht im Tagesablauf der Startseite; woran zu denken ist (z. B.
  Mülltonne), zeigen die Erinnerungen oben.

## Feste Kopfleiste

- Die erste Zeile jeder Seite (Bereichs-Icon, Chips, Plus; `PageToolbar`) bleibt beim
  Scrollen oben stehen – mit weißem Hintergrund bis unter die Statusleiste und einem weichen
  Übergang darunter (`--size-header-fade`). Im Kalender gilt dasselbe für den Kalenderkopf.

## Sheets und KI-Chat

- Jeder Sheet (`components/Sheet`) hat oben einen Griff. Steht der Inhalt ganz oben, schließt
  ein Zug nach unten den Sheet (`useSheetDrag`); kurze Züge federn zurück, Eingabefelder und
  seitliche Gesten bleiben unberührt.
- KI: Die Leiste auf der Startseite sitzt so weit über der Tab-Leiste wie vom Rand entfernt.
  Die erste Nachricht öffnet den Chat als Sheet in voller Höhe: eigene Nachrichten rechts
  (Pastell, Primärschrift), Antworten links (hellgrau), darunter ausgeführte Aktionen und
  unten die Eingabe für Folgefragen. Schließen (✕ oder wegwischen) beendet das Gespräch.
