-- Nur lokal: zusätzliche, leere Datenbank für die E2E-Tests (npm run test:e2e).
-- Läuft einmalig beim allerersten Start des lokalen Postgres-Volumes.
CREATE DATABASE gepurzel_e2e;
