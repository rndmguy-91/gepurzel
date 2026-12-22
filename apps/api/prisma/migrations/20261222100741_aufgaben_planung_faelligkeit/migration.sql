-- Aufgaben: Planung (Tag, Uhrzeit, Dauer) getrennt von der Fälligkeit, mehrere
-- zuständige Personen und „erledigt von“. Alle bestehenden Daten bleiben erhalten.

-- 1. Bisheriges „dueDate“ bedeutete „an diesem Tag erledigen“, also die Planung:
--    umbenennen statt kopieren, dann eine neue, unabhängige Fälligkeit anlegen.
ALTER TABLE "todos" RENAME COLUMN "dueDate" TO "plannedDate";
ALTER INDEX "todos_householdId_dueDate_idx" RENAME TO "todos_householdId_plannedDate_idx";
ALTER TABLE "todos" ADD COLUMN "dueDate" DATE;
CREATE INDEX "todos_householdId_dueDate_idx" ON "todos"("householdId", "dueDate");

-- 2. Uhrzeit und Dauer als lokale Wanduhrzeit (Minuten), dazu „erledigt von“
ALTER TABLE "todos"
  ADD COLUMN "startMinute" INTEGER,
  ADD COLUMN "durationMinutes" INTEGER,
  ADD COLUMN "doneById" UUID;

-- 3. Mehrere zuständige Personen: die bisherige Person wird übernommen
ALTER TABLE "todos" ADD COLUMN "assigneeIds" UUID[] NOT NULL DEFAULT '{}';
UPDATE "todos" SET "assigneeIds" = ARRAY["assigneeId"] WHERE "assigneeId" IS NOT NULL;
-- erst nach dem Übernehmen entfernen: die Daten stehen jetzt in "assigneeIds"
ALTER TABLE "todos" DROP COLUMN "assigneeId";

-- 4. Regeln, die auch ohne App gelten: keine Uhrzeit ohne Tag, keine Dauer ohne Uhrzeit
ALTER TABLE "todos"
  ADD CONSTRAINT "todos_start_needs_date" CHECK ("startMinute" IS NULL OR "plannedDate" IS NOT NULL),
  ADD CONSTRAINT "todos_duration_needs_start" CHECK ("durationMinutes" IS NULL OR "startMinute" IS NOT NULL),
  ADD CONSTRAINT "todos_start_range" CHECK ("startMinute" IS NULL OR ("startMinute" >= 0 AND "startMinute" < 1440)),
  ADD CONSTRAINT "todos_duration_range" CHECK ("durationMinutes" IS NULL OR ("durationMinutes" > 0 AND "durationMinutes" <= 1440));

-- 5. Aufgaben eines Termins schnell finden (Checkliste im Termin)
CREATE INDEX "todos_eventId_idx" ON "todos"("eventId");
