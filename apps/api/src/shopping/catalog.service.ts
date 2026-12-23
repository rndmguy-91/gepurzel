import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { catalogSeed } from '@gepurzel/shared/catalog';
import {
  createCatalogIndex,
  type CatalogArticleDto,
  type CatalogIndex,
  type QuantityProfile,
  type QuantityUnit,
  type ShoppingCategory,
} from '@gepurzel/shared';
import { PrismaService } from '../prisma/prisma.service';

/** Gleichzeitig startende Instanzen nacheinander abgleichen lassen */
const SYNC_LOCK = 743_001;

/** Nur die Spalten der Tabelle, in fester Reihenfolge (auch zum Vergleichen) */
const toColumns = (article: CatalogArticleDto) => ({
  id: article.id,
  name: article.name,
  nameEn: article.nameEn,
  synonyms: article.synonyms,
  category: article.category,
  icon: article.icon,
  iconVariants: article.iconVariants,
  quantityProfile: article.quantityProfile,
  unit: article.unit,
  amounts: article.amounts,
  popular: article.popular,
});

/**
 * Haushaltsübergreifender Artikelkatalog. Beim Start wird die Tabelle mit den Katalogdateien
 * abgeglichen: Neues kommt dazu, Geändertes wird aktualisiert, Unverändertes nicht angefasst.
 * Der Abgleich berührt nur `catalog_articles`, nie Artikel, Listen oder Kategorien der Haushalte.
 */
@Injectable()
export class CatalogService implements OnModuleInit {
  private readonly logger = new Logger(CatalogService.name);
  private articles: CatalogArticleDto[] = [];
  private catalog: CatalogIndex = createCatalogIndex([]);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    const changed = await this.sync();
    if (changed) this.logger.log(`Artikelkatalog abgeglichen: ${changed} Einträge geändert`);
    await this.load();
  }

  /** Gleicht die Tabelle ab und liefert die Zahl geänderter Zeilen (0 = war schon aktuell). */
  async sync(): Promise<number> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SYNC_LOCK})`;
        const rows = new Map(
          (await tx.catalogArticle.findMany()).map((row) => [
            row.id,
            JSON.stringify(toColumns(row as CatalogArticleDto)),
          ]),
        );
        const wanted = catalogSeed.map(toColumns);
        const missing = wanted.filter((a) => !rows.has(a.id));
        const outdated = wanted.filter(
          (a) => rows.has(a.id) && rows.get(a.id) !== JSON.stringify(a),
        );
        if (missing.length) await tx.catalogArticle.createMany({ data: missing });
        for (const { id, ...data } of outdated) {
          await tx.catalogArticle.update({ where: { id }, data });
        }
        // Aus dem Katalog genommene Artikel; Haushalte behalten ihre eigenen Einträge
        const removed = await tx.catalogArticle.deleteMany({
          where: { id: { notIn: wanted.map((a) => a.id) } },
        });
        return missing.length + outdated.length + removed.count;
      },
      { timeout: 30_000 },
    );
  }

  private async load(): Promise<void> {
    const rows = await this.prisma.catalogArticle.findMany({ orderBy: { id: 'asc' } });
    this.articles = rows.map((row) => ({
      ...toColumns(row as CatalogArticleDto),
      category: row.category as ShoppingCategory,
      quantityProfile: row.quantityProfile as QuantityProfile,
      unit: row.unit as QuantityUnit,
    }));
    this.catalog = createCatalogIndex(this.articles);
  }

  all(): CatalogArticleDto[] {
    return this.articles;
  }

  get index(): CatalogIndex {
    return this.catalog;
  }
}
