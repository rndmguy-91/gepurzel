import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Lokal liegt die .env im Repo-Wurzelverzeichnis. In Containern kommen die Variablen aus der Umgebung.
// Vorhandene Umgebungsvariablen werden dabei nicht überschrieben.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env['DATABASE_URL'] ?? '',
    // Nur für die Prüfung "Schema und Migrationen passen zusammen" (CI). Wird dabei geleert!
    shadowDatabaseUrl: process.env['SHADOW_DATABASE_URL'],
  },
});
