# Deployment

Ziel: Jeder Push auf `main` wird automatisch geprüft und – nur wenn alles grün ist – auf dem
netcup-Server per Coolify ausgerollt. Die Produktionsdatenbank bleibt dabei immer erhalten.

## Ablauf

```
git push main
   │
   ▼
GitHub Actions (.github/workflows/ci.yml)
   1. Prüfungen   Datenbank-Sicherheit · Lint · Format · Typecheck · Unit-Tests · Build
                  · Migrationen passend zum Schema · E2E-Tests gegen PostgreSQL
   2. Docker      Production-Images bauen, kompletten Stack starten, Health-Checks,
                  Neustart-Test (Daten bleiben erhalten)
   3. Deploy      Coolify-Webhook aufrufen  ← nur wenn 1. und 2. erfolgreich
   │
   ▼
Coolify auf netcup
   - baut die Images aus docker-compose.prod.yml
   - startet api: `prisma migrate deploy` → danach die API
   - wartet auf "healthy" (GET /api/health prüft auch die Datenbank)
   - erst dann wird der Verkehr auf die neue Version umgeschaltet
```

Schlägt eine Migration fehl, wird der neue API-Container nie „healthy“. Die laufende Version
bleibt dann aktiv, und die Logs in Coolify zeigen den Fehler.

## Schutz der Produktionsdatenbank

Die Datenbank darf bei einem Deployment **niemals** neu initialisiert oder gelöscht werden.
Dafür sorgen mehrere Ebenen:

| Ebene                    | Maßnahme                                                                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Persistenz               | Benanntes Docker-Volume `db-data`. Coolify behält Volumes bei Redeployments.                                                                  |
| Initialisierung          | Das Postgres-Image initialisiert nur ein **leeres** Datenverzeichnis, ein vorhandenes nie.                                                    |
| Migrationen              | Ausschließlich `prisma migrate deploy`: führt nur neue Migrationen aus, setzt nie zurück.                                                     |
| CI-Sperre                | `scripts/check-db-safety.mjs` bricht ab bei `migrate reset`, `db push`, `--accept-data-loss`, `down -v`, `DROP DATABASE` … in Deploy-Dateien. |
| Unveränderliche Historie | Die CI bricht ab, wenn eine bereits eingecheckte Migration geändert oder gelöscht wird.                                                       |
| Schema-Abgleich          | Die CI bricht ab, wenn das Prisma-Schema geändert wurde, aber die Migration fehlt.                                                            |
| Warnung                  | `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, `DELETE FROM` in Migrationen erzeugen eine sichtbare Warnung.                                        |
| Backups                  | Backup-Dienst: Dump bei jedem Containerstart (in der Regel jedes Deployment) und täglich, 14 Tage aufbewahrt.                                 |
| Netzwerk                 | Die Datenbank hat keinen veröffentlichten Port.                                                                                               |

**Nie tun:** In Coolify eine Ressource mit der Option „Delete volumes“ löschen, auf dem Server
`docker compose down -v` oder `docker volume prune` ausführen, oder `POSTGRES_PASSWORD` nach der
ersten Einrichtung ändern (das Passwort steht in der bestehenden Datenbank und ändert sich dort
nicht automatisch).

### Migrationen, die zu laufendem Code passen

Während eines Deployments läuft kurz die alte Version gegen das neue Schema. Darum Änderungen
in zwei Schritten machen („expand/contract“):

1. **Erweitern:** neue Spalte/Tabelle hinzufügen (optional oder mit Default), Code nutzt beide.
2. **Später aufräumen:** alte Spalte erst in einem späteren Deployment entfernen.

## Einmalige Einrichtung

### 1. netcup-Server

1. VPS oder Root-Server bei netcup: mindestens 2 vCPU / 4 GB RAM (Coolify selbst braucht ~2 GB).
2. Im **Server Control Panel (SCP)** das Image **Ubuntu 24.04** installieren und einen
   SSH-Schlüssel hinterlegen. Danach den Passwort-Login per SSH abschalten
   (`PasswordAuthentication no` in `/etc/ssh/sshd_config`) und Updates einspielen.
3. **Firewall** – erlaubt sein sollen nur:
   - eingehend `22/tcp` nur von deiner eigenen IP (oder später über Tailscale/WireGuard)
   - eingehend `80/tcp` und `443/tcp` – ideal nur von den [Cloudflare-IP-Bereichen](https://www.cloudflare.com/ips/)
   - eingehend `8000/tcp` (Coolify-Oberfläche) nur von deiner IP, bis Coolify eine eigene Domain mit HTTPS hat

   Am besten eine Firewall **vor** dem Server nutzen, wenn das SCP eine anbietet. Mit einer
   Firewall auf dem Server selbst (`ufw`) gilt: **Docker umgeht ufw** für veröffentlichte
   Container-Ports. Die Coolify-Ports (8000, 6001, 6002) wären dann trotz ufw-Regel offen.
   In diesem Fall die Regeln zusätzlich in der iptables-Kette `DOCKER-USER` setzen
   (z. B. mit dem Hilfsskript `ufw-docker`) und von außen mit einem Portscan prüfen.

4. Optional: Snapshots des Servers im SCP anlegen, vor allem vor größeren Änderungen
   (zusätzlich zu den DB-Backups).

### 2. Coolify installieren

Per SSH auf dem Server die Installationsanleitung von [coolify.io/docs](https://coolify.io/docs/get-started/installation)
befolgen (ein Installationsskript). Danach unter `http://<server-ip>:8000` das Admin-Konto anlegen.
Empfehlung: Coolify-Oberfläche später unter einer eigenen Subdomain (z. B. `coolify.gepurzel.app`)
mit HTTPS betreiben und Port 8000 in der Firewall wieder schließen.

### 3. Cloudflare-DNS

- `A`-Record `gepurzel.app` → Server-IP, **Proxy aktiviert** (orange Wolke)
- SSL/TLS-Modus **Full (strict)**: Coolify/Traefik holt sich ein Let's-Encrypt-Zertifikat.
  Falls die Zertifikatsausstellung hinter dem Proxy hakt, Proxy kurz deaktivieren, Zertifikat
  ausstellen lassen, Proxy wieder aktivieren – oder ein Cloudflare-Origin-Zertifikat nutzen.

### 4. Ressource in Coolify anlegen

1. **Sources:** GitHub-App verbinden und Zugriff auf das Repository `gepurzel` gewähren.
2. **New Resource → Docker Compose** (aus dem GitHub-Repository), Branch `main`,
   Compose-Datei: `docker-compose.prod.yml`.
3. **Domain:** beim Service `web` → `https://gepurzel.app` (Port 80). Die anderen Services
   bekommen keine Domain.
4. **Environment Variables** (als „Secret“/gesperrt markieren):

   | Variable                                                                                  | Wert                                                                          |
   | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
   | `POSTGRES_PASSWORD`                                                                       | Ausgabe von `openssl rand -hex 32` (nur Hex-Zeichen!)                         |
   | `POSTGRES_USER`                                                                           | optional, Standard `gepurzel`                                                 |
   | `POSTGRES_DB`                                                                             | optional, Standard `gepurzel`                                                 |
   | `SESSION_TTL_DAYS`                                                                        | optional, Standard `30`                                                       |
   | `BACKUP_KEEP_DAYS`                                                                        | optional, Standard `14`                                                       |
   | `APP_TIMEZONE`                                                                            | optional, Standard `Europe/Berlin`                                            |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URL`, `TOKEN_ENCRYPTION_KEY` | optional, für Google Kalender, siehe [GOOGLE-KALENDER.md](GOOGLE-KALENDER.md) |
   | `OPENAI_API_KEY`                                                                          | optional, KI-Assistent (siehe [KI.md](KI.md)); ohne läuft die App ohne KI     |
   | `OPENAI_MODEL`                                                                            | optional, Standard `gpt-6-luna`                                               |
   | `OPENAI_IMAGE_MODEL`, `OPENAI_IMAGE_QUALITY`                                              | optional, Rezeptbilder der KI (siehe [KI.md](KI.md))                          |

Das Passwort zusätzlich im Passwortmanager ablegen – ohne es sind Backups schwer nutzbar.

5. **Automatisches Deployment von Coolify ausschalten** (Option „Auto Deploy“ deaktivieren).
   Sonst würde Coolify bei jedem Push sofort deployen, **bevor** die Prüfungen gelaufen sind.
   Das Deployment löst stattdessen GitHub Actions aus.
6. Optional: „Include Source Commit in Build“ aktivieren, dann zeigt `/api/health` die Commit-Version.
7. Einmal manuell **Deploy** klicken und prüfen: `https://gepurzel.app/api/health` liefert
   `{"status":"ok","database":"ok",…}`. Danach die Ersteinrichtung in der App durchführen.

### 5. GitHub mit Coolify verbinden

1. In Coolify: **Keys & Tokens → API Tokens** → Token mit Berechtigung „deploy“ erstellen.
2. In der Ressource unter **Webhooks** die „Deploy Webhook“-URL kopieren
   (Form: `https://<coolify-domain>/api/v1/deploy?uuid=…&force=false`).
3. In GitHub: **Settings → Environments → New environment „production“** anlegen.
   Optional „Deployment branches: main“ einschränken.
4. Im Environment `production` zwei **Secrets** anlegen:
   - `COOLIFY_WEBHOOK` = die Webhook-URL
   - `COOLIFY_TOKEN` = der API-Token
5. Empfohlen: **Branch-Schutz für `main`** (Settings → Branches): Status-Check „Prüfungen“
   und „Docker-Images und Stack-Test“ müssen grün sein.

Ab jetzt: Push auf `main` → Prüfungen → automatisches Deployment.
Solange die Secrets fehlen, überspringt die Pipeline den Deploy-Schritt mit einem Hinweis.

## Secrets und Umgebungsvariablen

- Lokal: `.env` (aus `.env.example`), ist in `.gitignore` und wird nie eingecheckt.
- Produktion: ausschließlich in Coolify (verschlüsselt gespeichert) – keine `.env` auf dem Server,
  nichts im Repository oder in Images. `.dockerignore` schließt `.env*` aus.
- CI: GitHub-Secrets im Environment `production`, nur im Deploy-Job verfügbar.
- Die API prüft ihre Konfiguration beim Start (`apps/api/src/config/env.ts`) und startet in
  Produktion nicht ohne `COOKIE_SECURE=true`.

## Health-Checks

| Endpunkt               | Prüft                           | Genutzt von                                 |
| ---------------------- | ------------------------------- | ------------------------------------------- |
| `GET /api/health`      | API läuft **und** DB erreichbar | Docker-Healthcheck api, Coolify, Monitoring |
| `GET /api/health/live` | nur der Prozess                 | einfache Erreichbarkeitsprüfung             |
| `GET /healthz`         | nginx liefert aus               | Docker-Healthcheck web                      |

Tipp: Einen kostenlosen Uptime-Monitor (z. B. Uptime Kuma in Coolify) auf
`https://gepurzel.app/api/health` zeigen lassen.

## Backups

Der Service `backup` legt `pg_dump`-Dateien (Custom-Format) im Volume `db-backups` ab:
bei jedem Containerstart und dann täglich um `BACKUP_HOUR` Uhr (UTC).
Rezeptbilder liegen verkleinert in der Datenbank und sind damit enthalten; je Bild wächst jedes
Backup um einige hundert Kilobyte.

**Wichtig:** Diese Backups liegen auf demselben Server. Für echte Sicherheit zusätzlich eine
Kopie außerhalb, idealerweise bei einem anderen Anbieter (z. B. eine Storage Box, ~3–4 €/Monat) per `rsync`/`rclone`-Cronjob
oder über die S3-Backup-Funktion von Coolify. Das ist der nächste Ausbauschritt.

### Backup manuell erstellen (z. B. vor einer heiklen Migration)

```sh
# auf dem Server, im Verzeichnis/Projekt der Coolify-Ressource
docker compose -f docker-compose.prod.yml exec backup sh -c 'pg_dump -Fc -f /backups/manuell-$(date +%Y%m%d-%H%M).dump'
```

### Wiederherstellen

```sh
# 1. API stoppen, damit niemand schreibt
docker compose -f docker-compose.prod.yml stop api web
# 2. Dump einspielen (ersetzt den Inhalt der Datenbank!)
docker compose -f docker-compose.prod.yml exec backup \
  sh -c 'pg_restore --clean --if-exists --no-owner -d "$PGDATABASE" /backups/<datei>.dump'
# 3. Wieder starten
docker compose -f docker-compose.prod.yml start api web
```

Wiederherstellen einmal ausprobieren, bevor man es im Ernstfall braucht.

## Fehlerbehebung

| Problem                                 | Ursache / Lösung                                                                          |
| --------------------------------------- | ----------------------------------------------------------------------------------------- |
| Deploy-Job „übersprungen“               | `COOLIFY_WEBHOOK`/`COOLIFY_TOKEN` fehlen im Environment `production`                      |
| api wird nicht „healthy“                | Coolify-Logs des api-Containers: meist Migration fehlgeschlagen oder falsches DB-Passwort |
| `In Produktion muss COOKIE_SECURE=true` | Wird von `docker-compose.prod.yml` gesetzt – nicht überschreiben                          |
| Anmeldung klappt, aber man fliegt raus  | Seite wird nicht per HTTPS aufgerufen (Secure-Cookie) – Cloudflare SSL „Full (strict)“    |
| 502 auf `/api`                          | api-Container läuft nicht; `docker compose ps` und Logs prüfen                            |
