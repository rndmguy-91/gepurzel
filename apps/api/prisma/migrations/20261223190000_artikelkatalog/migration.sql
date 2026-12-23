-- Haushaltsübergreifender Artikelkatalog. Nur eine neue Tabelle, bestehende Daten bleiben unberührt.
-- Den Inhalt trägt die API beim Start ein (CatalogService), beliebig oft wiederholbar.
CREATE TABLE "catalog_articles" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "synonyms" TEXT[],
    "category" TEXT NOT NULL,
    "icon" TEXT,
    "iconVariants" TEXT[],
    "quantityProfile" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "amounts" DOUBLE PRECISION[],
    "popular" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalog_articles_pkey" PRIMARY KEY ("id")
);
