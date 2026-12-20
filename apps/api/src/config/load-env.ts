import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Lokale Entwicklung: lädt die .env aus dem Repo-Wurzelverzeichnis, falls vorhanden.
 * In Produktion gibt es keine .env-Datei – dort setzt Coolify die Variablen direkt.
 * Bereits gesetzte Umgebungsvariablen werden nie überschrieben.
 */
const candidates = [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')];
const envFile = candidates.find((file) => existsSync(file));
if (envFile && process.env['NODE_ENV'] !== 'production') {
  process.loadEnvFile(envFile);
}
