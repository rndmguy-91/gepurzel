# Hinweise für die Entwicklung von gepurzel

- Architektur und Entscheidungen: `docs/ARCHITEKTUR.md`, Design-Regeln: `docs/DESIGN.md`,
  KI-Assistent: `docs/KI.md`, Deployment: `docs/DEPLOYMENT.md`.
- Antworten an den Nutzer auf Deutsch.

## KI-Werkzeuge mitdenken

Bei jeder neuen fachlichen Funktion prüfen, ob sie auch über den KI-Assistenten verfügbar
sein sollte. Wenn das sinnvoll ist, ein passendes Werkzeug im zentralen Katalog unter
`apps/api/src/ai/tools/` ergänzen (Anleitung in `docs/KI.md`).

Nicht jede interne Funktion gehört in den Katalog: Werkzeuge bilden verständliche, fachliche
Benutzeraktionen ab („Aufgabe anlegen“, „Artikel auf die Einkaufsliste“), nicht technische
Einzelschritte. Löschende oder massenhaft ändernde Aktionen nur mit ausdrücklicher Bestätigung.

## Designsystem verwenden

`docs/DESIGN.md` ist für jede Oberfläche verbindlich, auch bei kleinen Erweiterungen:

- Zuerst nach einem vorhandenen Baustein in `apps/web/src/components/` suchen und ihn benutzen.
  Reicht er nicht, ihn erweitern; keine zweite Variante daneben bauen.
- Listen, Einstellungen und Formulare bestehen aus den Zeilen in `components/List.tsx`.
- Farben, Abstände, Radien, Schatten und Schriftgrößen nur über die Tokens in
  `apps/web/src/styles/tokens.css`. Keine festen Werte, keine Inline-Styles für Gestaltung.
- Ausnahmen gehören mit Begründung nach `docs/DESIGN.md`.
