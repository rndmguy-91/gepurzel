-- Klammer um mehrere Termine eines Eintrags. Bestehende Termine bleiben einzelne Termine.
ALTER TABLE "calendar_events" ADD COLUMN "groupId" UUID;

CREATE INDEX "calendar_events_groupId_idx" ON "calendar_events"("groupId");
