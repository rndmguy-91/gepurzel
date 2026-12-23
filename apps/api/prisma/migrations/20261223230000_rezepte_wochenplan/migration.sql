-- Rezepte, Bilder und Wochenplan. Nur neue Tabellen und neue, leere Spalten; nichts Bestehendes
-- wird geändert oder gelöscht.

-- AlterTable
ALTER TABLE "shopping_items" ADD COLUMN     "fromPlan" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "ownQuantity" TEXT,
ADD COLUMN     "planQuantity" TEXT;

-- CreateTable
CREATE TABLE "recipes" (
    "id" UUID NOT NULL,
    "householdId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recipes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_images" (
    "id" UUID NOT NULL,
    "recipeId" UUID NOT NULL,
    "mimeType" TEXT NOT NULL,
    "full" BYTEA NOT NULL,
    "thumb" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recipe_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meal_plans" (
    "id" UUID NOT NULL,
    "householdId" UUID NOT NULL,
    "skipped" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "included" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meal_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meal_entries" (
    "id" UUID NOT NULL,
    "householdId" UUID NOT NULL,
    "planId" UUID,
    "date" DATE NOT NULL,
    "servings" INTEGER NOT NULL,
    "recipeId" UUID,
    "recipeRevision" INTEGER NOT NULL,
    "recipe" JSONB NOT NULL,
    "shoppingListId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meal_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meal_needs" (
    "id" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "amount" DOUBLE PRECISION,
    "unit" TEXT,

    CONSTRAINT "meal_needs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meal_settings" (
    "householdId" UUID NOT NULL,
    "data" JSONB NOT NULL,
    "shoppingListId" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "meal_settings_pkey" PRIMARY KEY ("householdId")
);

-- CreateIndex
CREATE INDEX "recipes_householdId_title_idx" ON "recipes"("householdId", "title");

-- CreateIndex
CREATE UNIQUE INDEX "recipe_images_recipeId_key" ON "recipe_images"("recipeId");

-- CreateIndex
CREATE INDEX "meal_plans_householdId_idx" ON "meal_plans"("householdId");

-- CreateIndex
CREATE INDEX "meal_entries_planId_idx" ON "meal_entries"("planId");

-- CreateIndex
CREATE INDEX "meal_entries_recipeId_idx" ON "meal_entries"("recipeId");

-- CreateIndex
CREATE UNIQUE INDEX "meal_entries_householdId_date_key" ON "meal_entries"("householdId", "date");

-- CreateIndex
CREATE INDEX "meal_needs_entryId_idx" ON "meal_needs"("entryId");

-- CreateIndex
CREATE INDEX "meal_needs_itemId_idx" ON "meal_needs"("itemId");

-- AddForeignKey
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_images" ADD CONSTRAINT "recipe_images_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "recipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_plans" ADD CONSTRAINT "meal_plans_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_entries" ADD CONSTRAINT "meal_entries_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_entries" ADD CONSTRAINT "meal_entries_planId_fkey" FOREIGN KEY ("planId") REFERENCES "meal_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_entries" ADD CONSTRAINT "meal_entries_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "recipes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_entries" ADD CONSTRAINT "meal_entries_shoppingListId_fkey" FOREIGN KEY ("shoppingListId") REFERENCES "shopping_lists"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_needs" ADD CONSTRAINT "meal_needs_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "meal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_needs" ADD CONSTRAINT "meal_needs_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "shopping_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_settings" ADD CONSTRAINT "meal_settings_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_settings" ADD CONSTRAINT "meal_settings_shoppingListId_fkey" FOREIGN KEY ("shoppingListId") REFERENCES "shopping_lists"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Startvorgaben für den ersten Haushalt der App (ältester). Sie sind Daten, keine Programmlogik,
-- und jederzeit unter Haushalt → Wochenplan → Vorgaben änderbar. Neue Haushalte beginnen neutral.
INSERT INTO "meal_settings" ("householdId", "data")
SELECT "id", $json${"days": [{"servings": 4, "note": "gut aufwärmbar"}, {"servings": 4, "note": "gut aufwärmbar"}, {"servings": 4, "note": "gut aufwärmbar, darf etwas aufwendiger sein"}, {"servings": 2, "note": ""}, {"servings": 2, "note": "einfach und schnell"}, {"servings": null, "note": ""}, {"servings": null, "note": ""}], "restrictions": ["Soja vermeiden"], "preferences": ["Bevorzugt herzhafte, cremige und soßige Gerichte", "Laktosefreie Kochsahne statt Skyr in Soßen"], "kcalPerServing": 600, "maxMeatDishes": 3, "minutes": 30, "instructions": "", "shoppingListId": null, "pantry": ["Salz", "Pfeffer", "Wasser", "Öl", "Olivenöl", "Rapsöl", "Sonnenblumenöl", "Paprikapulver", "Muskatnuss", "Zucker"]}$json$::jsonb
FROM "households"
ORDER BY "createdAt" ASC
LIMIT 1
ON CONFLICT ("householdId") DO NOTHING;
