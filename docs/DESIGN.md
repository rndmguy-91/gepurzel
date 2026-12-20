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

## Navigation

Unten eine feste Tab-Leiste (`apps/web/src/components/TabBar.tsx`) mit fünf Bereichen:

| Tab           | Route                              | Inhalt                                   |
| ------------- | ---------------------------------- | ---------------------------------------- |
| Home          | `/`                                | Tagesübersicht                           |
| Kalender      | `/kalender`                        | Tagesansicht mit einer Spalte pro Person |
| To-dos        | `/todos`                           | Aufgaben                                 |
| Essen         | `/essen/einkauf`, `/essen/rezepte` | Einkauf und Rezepte, umschaltbar         |
| Einstellungen | `/einstellungen`                   | Konto, Haushalt, Abmelden                |

Wunschliste und Freizeit kommen später als weitere Bereiche dazu.

Über der Tab-Leiste liegt die **KI-Leiste** (`components/AiBar.tsx`): Plus für Bilder,
Textfeld, Mikrofon für Spracheingabe (Web Speech API, braucht HTTPS). Sie fehlt nur in den
Einstellungen. Neue Einträge legt man mit dem **runden schwarzen Plus** oben rechts an
(To-dos, Kalender); Formulare öffnen sich als Bottom Sheet (`components/Sheet.tsx`).

## Home

1. **Erinnerungen:** farbige Karten, waagerecht scrollbar (To-dos mit „Wichtige Erinnerung“).
2. **Termine heute:** eine Spalte pro Person, gemeinsame Termine über beide; der jeweils
   nächste Termin ist umrandet.
3. **To-dos heute**, darunter **Vorschläge**, wenn weniger als drei offen sind.

## Einkauf

Eingabefeld mit Vorschlägen aus dem Katalog (`packages/shared/src/shopping.ts`). Nach der
Auswahl erscheint darunter eine Mengenleiste mit passenden Mengen (z. B. „500 g“ bei
Hackfleisch, „1 l“ bei Milch) und einem kleinen Feld für eigene Mengen. Artikel stehen als
Kacheln in der Farbe ihrer Kategorie, mit Anfangsbuchstabe. Antippen hakt sie ab, unter
„Zuletzt gekauft“ holt ein Tippen sie zurück.

## Kalender-Tagesansicht

- Zeitachse 0–24 Uhr, die Seite scrollt senkrecht. Beim Öffnen springt sie zur aktuellen Uhrzeit.
- Eine Spalte pro Person, die eigene zuerst.
- **Einzeltermine:** heller Block mit schwarzem Markierungsstreifen in der Spalte der Person.
- **Gemeinsame Termine:** schwarzer Block, der sich über die Spalten aller Beteiligten erstreckt.
- Eine Linie zeigt die aktuelle Uhrzeit.
- Die Positionen berechnet `apps/web/src/calendar/layout.ts`, mit Tests.
- Weitere Ansichten wie im Apple-Kalender: Tag (alle in einer Spalte), Woche und Monat mit
  bis zu drei Einträgen pro Tag, Jahr mit zwölf Mini-Monaten. Ansicht und Datum stehen in der
  URL (`/kalender?ansicht=monat&datum=2026-12-20`).
- Noch offen: Termine, die sich in einer Spalte überschneiden, liegen übereinander.
