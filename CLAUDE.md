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
