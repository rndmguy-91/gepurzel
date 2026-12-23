-- Nur neue, optionale Felder: bestehende Daten bleiben unverändert.
-- Ort je Termin einer Aufgabe
ALTER TABLE "todo_slots" ADD COLUMN "location" TEXT;

-- Eigenständige Erinnerungen: für wen (leer = alle)
ALTER TABLE "reminders" ADD COLUMN "personIds" UUID[] DEFAULT ARRAY[]::UUID[];
