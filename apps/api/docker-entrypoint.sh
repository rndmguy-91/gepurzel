#!/bin/sh
# Startet die API in Produktion.
#
# 1. Wendet ausstehende Datenbank-Migrationen an – ausschließlich mit `prisma migrate deploy`.
#    Dieser Befehl führt nur neue Migrationen aus, löscht nie Daten und setzt die Datenbank
#    nie zurück. Schlägt eine Migration fehl, startet die API nicht, und Coolify behält die
#    alte, laufende Version (der Health-Check wird nie grün).
#    Mehrere gleichzeitig startende Container sind sicher: Prisma nutzt eine Datenbanksperre.
# 2. Startet den Node-Prozess mit exec, damit er SIGTERM direkt erhält (sauberes Herunterfahren).
set -eu

echo "[gepurzel] Wende Datenbank-Migrationen an (prisma migrate deploy) …"
npx --no-install prisma migrate deploy

echo "[gepurzel] Starte API (Version ${APP_VERSION:-unknown}) …"
exec node dist/main.js
