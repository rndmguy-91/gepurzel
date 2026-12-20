#!/bin/sh
# Einfacher Backup-Dienst: erstellt einmal täglich (zur Stunde BACKUP_HOUR, Serverzeit UTC)
# einen komprimierten pg_dump und löscht Sicherungen, die älter als BACKUP_KEEP_DAYS sind.
# Beim Containerstart wird sofort eine Sicherung angelegt – also auch bei jedem Deployment,
# bevor neue Migrationen laufen können (der API-Container wartet nicht darauf, aber
# der Dump startet zeitgleich und ist in Sekunden fertig).
#
# Wiederherstellen: siehe docs/DEPLOYMENT.md
set -eu

KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
HOUR="${BACKUP_HOUR:-3}"

backup() {
  file="/backups/gepurzel-$(date -u +%Y%m%d-%H%M%S).dump"
  echo "[backup] Erstelle ${file} …"
  if pg_dump --format=custom --no-owner --file="${file}.tmp"; then
    mv "${file}.tmp" "${file}"
    echo "[backup] Fertig ($(du -h "${file}" | cut -f1))"
  else
    rm -f "${file}.tmp"
    echo "[backup] FEHLER beim Erstellen der Sicherung" >&2
  fi
  find /backups -name 'gepurzel-*.dump' -mtime +"${KEEP_DAYS}" -print -delete
}

until pg_isready -q; do sleep 2; done
backup

last_day="$(date -u +%Y%m%d)"
while true; do
  sleep 300
  today="$(date -u +%Y%m%d)"
  if [ "$today" != "$last_day" ] && [ "$(date -u +%H)" -ge "$HOUR" ]; then
    backup
    last_day="$today"
  fi
done
