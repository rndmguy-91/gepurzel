-- Allgemeines Erinnerungssystem, Kalenderimport (Quelle und externe Identität), Terminfarben.
-- Nur neue Tabellen und Spalten; bestehende Daten bleiben unverändert.

-- CreateEnum
CREATE TYPE "ReminderKind" AS ENUM ('RELATIVE', 'ABSOLUTE');

-- AlterTable
ALTER TABLE "calendar_events" ADD COLUMN     "color" TEXT,
ADD COLUMN     "externalHash" TEXT,
ADD COLUMN     "externalKey" TEXT,
ADD COLUMN     "importSourceId" UUID;

-- AlterTable
ALTER TABLE "todos" ADD COLUMN     "externalHash" TEXT,
ADD COLUMN     "externalKey" TEXT,
ADD COLUMN     "importSourceId" UUID;

-- CreateTable
CREATE TABLE "reminders" (
    "id" UUID NOT NULL,
    "householdId" UUID NOT NULL,
    "eventId" UUID,
    "todoId" UUID,
    "slotId" UUID,
    "kind" "ReminderKind" NOT NULL,
    "offsetMinutes" INTEGER,
    "offsetDays" INTEGER,
    "date" DATE,
    "atMinute" INTEGER,
    "text" TEXT,
    "color" TEXT,
    "fireDate" DATE NOT NULL,
    "fireMinute" INTEGER,
    "fireAt" TIMESTAMP(3) NOT NULL,
    "acknowledgedAt" TIMESTAMP(3),
    "acknowledgedById" UUID,
    "notifiedAt" TIMESTAMP(3),
    "source" "TodoSource" NOT NULL DEFAULT 'MANUAL',
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_sources" (
    "id" UUID NOT NULL,
    "householdId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'ics',
    "fileName" TEXT,
    "lastImportedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_sources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reminders_householdId_fireAt_idx" ON "reminders"("householdId", "fireAt");

-- CreateIndex
CREATE INDEX "reminders_eventId_idx" ON "reminders"("eventId");

-- CreateIndex
CREATE INDEX "reminders_todoId_idx" ON "reminders"("todoId");

-- CreateIndex
CREATE INDEX "reminders_slotId_idx" ON "reminders"("slotId");

-- CreateIndex
CREATE INDEX "import_sources_householdId_idx" ON "import_sources"("householdId");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_events_householdId_externalKey_key" ON "calendar_events"("householdId", "externalKey");

-- CreateIndex
CREATE UNIQUE INDEX "todos_householdId_externalKey_key" ON "todos"("householdId", "externalKey");

-- AddForeignKey
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_importSourceId_fkey" FOREIGN KEY ("importSourceId") REFERENCES "import_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "todos" ADD CONSTRAINT "todos_importSourceId_fkey" FOREIGN KEY ("importSourceId") REFERENCES "import_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "calendar_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_todoId_fkey" FOREIGN KEY ("todoId") REFERENCES "todos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "todo_slots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_sources" ADD CONSTRAINT "import_sources_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Bisherige wichtige Erinnerungen (Aufgaben vom Typ REMINDER) bekommen je eine Erinnerung am
-- Tag ihrer Fälligkeit bzw. ihres ersten Termins, ganztägig. Wer sie abgehakt hatte, hat sie
-- damit auch zur Kenntnis genommen. Die Aufgaben selbst bleiben unverändert erhalten.
-- Der genaue Zeitpunkt (fireAt) wird beim Start der API noch einmal in APP_TIMEZONE berechnet.
INSERT INTO "reminders" (
  "id", "householdId", "todoId", "kind", "date", "fireDate", "fireAt",
  "acknowledgedAt", "acknowledgedById", "source", "createdById", "createdAt", "updatedAt"
)
SELECT
  gen_random_uuid(), t."householdId", t."id", 'ABSOLUTE', d.day, d.day,
  (d.day::timestamp AT TIME ZONE 'Europe/Berlin'),
  t."doneAt", t."doneById", t."source", t."createdById", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "todos" t
CROSS JOIN LATERAL (
  SELECT COALESCE(t."dueDate", (SELECT MIN(s."plannedDate") FROM "todo_slots" s WHERE s."todoId" = t."id")) AS day
) d
WHERE t."kind" = 'REMINDER' AND d.day IS NOT NULL;
