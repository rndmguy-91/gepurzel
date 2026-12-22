-- Mehrere Termine je Aufgabe: Die Planung (Tag, Uhrzeit, Dauer) zieht aus "todos" in eine
-- eigene Tabelle. Jede bisherige Planung wird dabei als erster Termin übernommen.

-- 1. Neue Tabelle
CREATE TABLE "todo_slots" (
    "id" UUID NOT NULL,
    "todoId" UUID NOT NULL,
    "plannedDate" DATE NOT NULL,
    "startMinute" INTEGER,
    "durationMinutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "todo_slots_pkey" PRIMARY KEY ("id"),
    -- Regeln, die auch ohne App gelten
    CONSTRAINT "todo_slots_duration_needs_start" CHECK ("durationMinutes" IS NULL OR "startMinute" IS NOT NULL),
    CONSTRAINT "todo_slots_start_range" CHECK ("startMinute" IS NULL OR ("startMinute" >= 0 AND "startMinute" < 1440)),
    CONSTRAINT "todo_slots_duration_range" CHECK ("durationMinutes" IS NULL OR ("durationMinutes" > 0 AND "durationMinutes" <= 1440))
);

CREATE INDEX "todo_slots_todoId_idx" ON "todo_slots"("todoId");
CREATE INDEX "todo_slots_plannedDate_idx" ON "todo_slots"("plannedDate");

ALTER TABLE "todo_slots" ADD CONSTRAINT "todo_slots_todoId_fkey"
  FOREIGN KEY ("todoId") REFERENCES "todos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 2. Bisherige Planungen übernehmen
INSERT INTO "todo_slots" ("id", "todoId", "plannedDate", "startMinute", "durationMinutes", "createdAt")
SELECT gen_random_uuid(), "id", "plannedDate", "startMinute", "durationMinutes", "updatedAt"
FROM "todos"
WHERE "plannedDate" IS NOT NULL;

-- 3. Erst danach die alten Spalten entfernen: die Daten stehen jetzt in "todo_slots"
ALTER TABLE "todos"
  DROP CONSTRAINT "todos_start_needs_date",
  DROP CONSTRAINT "todos_duration_needs_start",
  DROP CONSTRAINT "todos_start_range",
  DROP CONSTRAINT "todos_duration_range";
DROP INDEX "todos_householdId_plannedDate_idx";
ALTER TABLE "todos"
  DROP COLUMN "plannedDate",
  DROP COLUMN "startMinute",
  DROP COLUMN "durationMinutes";
