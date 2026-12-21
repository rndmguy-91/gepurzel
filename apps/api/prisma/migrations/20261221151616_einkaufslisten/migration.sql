-- Mehrere Einkaufslisten pro Haushalt.
-- Bestehende Artikel bleiben erhalten: Jeder Haushalt bekommt eine Liste „Einkaufsliste“,
-- in die alle vorhandenen Artikel übernommen werden. Erst danach wird listId Pflicht.

-- CreateTable
CREATE TABLE "shopping_lists" (
    "id" UUID NOT NULL,
    "householdId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shopping_lists_pkey" PRIMARY KEY ("id")
);

-- Startliste für jeden vorhandenen Haushalt
INSERT INTO "shopping_lists" ("id", "householdId", "name", "position", "updatedAt")
SELECT gen_random_uuid(), "id", 'Einkaufsliste', 0, CURRENT_TIMESTAMP
FROM "households";

-- Spalte zuerst optional anlegen, vorhandene Artikel zuordnen, dann Pflicht machen
ALTER TABLE "shopping_items" ADD COLUMN "listId" UUID;

UPDATE "shopping_items" AS i
SET "listId" = l."id"
FROM "shopping_lists" AS l
WHERE l."householdId" = i."householdId";

ALTER TABLE "shopping_items" ALTER COLUMN "listId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "shopping_lists_householdId_position_idx" ON "shopping_lists"("householdId", "position");

-- CreateIndex
CREATE INDEX "shopping_items_listId_doneAt_idx" ON "shopping_items"("listId", "doneAt");

-- AddForeignKey
ALTER TABLE "shopping_items" ADD CONSTRAINT "shopping_items_listId_fkey" FOREIGN KEY ("listId") REFERENCES "shopping_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shopping_lists" ADD CONSTRAINT "shopping_lists_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;
