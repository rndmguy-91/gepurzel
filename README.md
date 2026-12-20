# gepurzel.app 🐻

Gemeinsamer, KI-gestützter Lebensorganizer für unseren Haushalt: Kalender, To-dos, Rezepte,
Einkaufsliste, Wunschlisten, Freizeit und Projekte.

- **Architektur und Entscheidungen:** [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md)
- **Deployment (netcup + Coolify):** [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- **Design, Tokens, Icons:** [docs/DESIGN.md](docs/DESIGN.md)
- **Google Kalender anbinden:** [docs/GOOGLE-KALENDER.md](docs/GOOGLE-KALENDER.md)

## Aufbau

```
apps/api         NestJS-API (modularer Monolith), Prisma, PostgreSQL
apps/web         React-PWA (Vite), in Produktion von nginx ausgeliefert
packages/shared  Zod-Schemas und Typen – gemeinsam für API, App und später KI/MCP
docker/          Backup-Dienst, lokale Postgres-Initialisierung
scripts/         Prüfskripte (u. a. Schutz der Produktionsdatenbank)
```

## Lokale Entwicklung

Voraussetzungen: **Node.js 24** (Version steht in `.nvmrc`, wird von Volta und fnm automatisch genutzt) und **Docker Desktop**.

```powershell
npm install
Copy-Item .env.example .env
npm run db:up         # startet PostgreSQL in Docker
npm run db:migrate    # wendet Migrationen an (und erzeugt neue, wenn das Schema geändert wurde)
npm run dev           # API auf :3000, App auf http://localhost:5173
```

Beim ersten Aufruf fragt die App nach der **Ersteinrichtung** (Haushalt + erstes Konto).
Weitere Personen legt man danach im Dashboard unter „Haushalt → Person hinzufügen“ an.

### Nützliche Befehle

| Befehl                                     | Zweck                                                  |
| ------------------------------------------ | ------------------------------------------------------ |
| `npm run lint`                             | ESLint                                                 |
| `npm run format`                           | Prettier (formatiert alles)                            |
| `npm run typecheck`                        | TypeScript-Prüfung aller Pakete                        |
| `npm test`                                 | Unit-Tests                                             |
| `npm run test:e2e`                         | Baut alles und testet die API gegen `E2E_DATABASE_URL` |
| `npm run check:db-safety`                  | Prüft auf gefährliche Datenbankbefehle                 |
| `npm run db:studio`                        | Prisma Studio (Datenbank im Browser ansehen)           |
| `docker compose --profile full up --build` | Kompletter Stack wie in Produktion auf :8080           |

### Datenbankschema ändern

1. `apps/api/prisma/schema.prisma` anpassen
2. `npm run db:migrate -- --name kurze-beschreibung` erzeugt eine neue Migration
3. Migration (`apps/api/prisma/migrations/...`) mit einchecken

Bereits eingecheckte Migrationen werden **nie** nachträglich geändert – die CI verhindert das.
