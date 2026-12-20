#!/usr/bin/env node
/**
 * Schutz der Produktionsdatenbank – läuft in der CI vor jedem Deployment.
 *
 * 1. Verbietet Befehle, die Daten löschen oder die Datenbank neu aufsetzen, überall dort,
 *    wo Code beim Deployment ausgeführt wird (Dockerfiles, Entrypoints, npm-Skripte, Prod-Compose).
 * 2. Verbietet das nachträgliche Ändern oder Löschen bereits eingecheckter Migrationen
 *    (wenn ein Vergleichs-Branch übergeben wird: `node scripts/check-db-safety.mjs origin/main`).
 * 3. Warnt bei potenziell datenvernichtenden SQL-Anweisungen in neuen Migrationen.
 *
 * Aufruf lokal: npm run check:db-safety
 */
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FORBIDDEN = [
  /prisma\s+migrate\s+reset/i,
  /prisma\s+db\s+push/i,
  /--force-reset/i,
  /--accept-data-loss/i,
  /prisma\s+migrate\s+dev/i,
  /down\s+(-v|--volumes)/i,
  /DROP\s+DATABASE/i,
  /DROP\s+SCHEMA/i,
];

const DESTRUCTIVE_SQL = [/DROP\s+TABLE/i, /DROP\s+COLUMN/i, /TRUNCATE/i, /DELETE\s+FROM/i];

/** Dateien, deren Inhalt beim Build oder Start in Produktion ausgeführt wird. */
const DEPLOY_FILES = [
  'apps/api/Dockerfile',
  'apps/api/docker-entrypoint.sh',
  'apps/web/Dockerfile',
  'docker-compose.prod.yml',
  'docker/backup/Dockerfile',
  'docker/backup/backup.sh',
];

const MIGRATIONS_DIR = 'apps/api/prisma/migrations';
let errors = 0;

function fail(message) {
  errors++;
  console.error(`::error::${message}`);
}

function withoutComments(text) {
  return text
    .split('\n')
    .map((line) => (/^\s*(#|\/\/|--)/.test(line) ? '' : line))
    .join('\n');
}

// 1. Verbotene Befehle in Deploy-Dateien
for (const file of DEPLOY_FILES) {
  if (!existsSync(file)) continue;
  const content = withoutComments(readFileSync(file, 'utf8'));
  for (const pattern of FORBIDDEN) {
    if (pattern.test(content)) fail(`${file}: verbotener Befehl gefunden (${pattern})`);
  }
}

// …und in npm-Skripten, die in Produktion laufen könnten (start, build, postinstall, …)
for (const file of ['package.json', 'apps/api/package.json', 'apps/web/package.json']) {
  const scripts = JSON.parse(readFileSync(file, 'utf8')).scripts ?? {};
  for (const [name, command] of Object.entries(scripts)) {
    // "db:migrate" ist ausdrücklich nur für die lokale Entwicklung gedacht
    if (name === 'db:migrate') continue;
    for (const pattern of FORBIDDEN) {
      if (pattern.test(command))
        fail(`${file}: Skript "${name}" enthält verbotenen Befehl (${pattern})`);
    }
  }
}

// 2. Bestehende Migrationen dürfen nicht verändert werden
const baseRef = process.argv[2];
if (baseRef) {
  const diff = execSync(`git diff --name-status ${baseRef}...HEAD -- ${MIGRATIONS_DIR}`, {
    encoding: 'utf8',
  });
  for (const line of diff.split('\n').filter(Boolean)) {
    const [status, path] = line.split('\t');
    if (status !== 'A' && path?.endsWith('migration.sql')) {
      fail(
        `${path}: bestehende Migration wurde geändert oder gelöscht (${status}). Bitte eine neue Migration anlegen.`,
      );
    }
  }
}

// 3. Warnungen für destruktives SQL in Migrationen
if (existsSync(MIGRATIONS_DIR)) {
  for (const dir of readdirSync(MIGRATIONS_DIR, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const file = join(MIGRATIONS_DIR, dir.name, 'migration.sql');
    if (!existsSync(file)) continue;
    const sql = withoutComments(readFileSync(file, 'utf8'));
    for (const pattern of DESTRUCTIVE_SQL) {
      if (pattern.test(sql)) {
        console.warn(
          `::warning file=${file}::Migration enthält ${pattern} – bitte prüfen, ob dabei Daten verloren gehen.`,
        );
      }
    }
  }
}

if (errors > 0) {
  console.error(`\n${errors} Problem(e) gefunden. Die Produktionsdatenbank wäre gefährdet.`);
  process.exit(1);
}
console.log('Datenbank-Sicherheitsprüfung bestanden.');
