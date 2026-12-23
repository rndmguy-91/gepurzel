import type { ShoppingCategory } from './shopping';
import type { QuantityProfile, QuantityUnit } from './shopping-quantities';

/** Artikel des haushaltsübergreifenden Basiskatalogs (Tabelle `catalog_articles`) */
export type CatalogArticleDto = {
  /** Stabile ID, z. B. `carrot` */
  id: string;
  name: string;
  nameEn: string;
  synonyms: string[];
  category: ShoppingCategory;
  /** Icon samt Paket, z. B. `ingredients/carrot`; null = kein Food-Icon */
  icon: string | null;
  /** Weitere Icons für denselben Artikel aus anderen Paketen */
  iconVariants: string[];
  quantityProfile: QuantityProfile;
  unit: QuantityUnit;
  amounts: number[];
  /** Häufig gekauft: steht bei Vorschlägen vorn */
  popular: boolean;
};

/** Vergleichsschlüssel für Artikelnamen: klein, Umlaute ausgeschrieben, nur Buchstaben/Ziffern. */
export function articleKey(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('ä', 'ae')
    .replaceAll('ö', 'oe')
    .replaceAll('ü', 'ue')
    .replaceAll('ß', 'ss')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Wie `articleKey`, aber „é“ zählt als „e“. Getrennt, weil `articleKey` in der Datenbank steht
 * (`shopping_articles.key`) und sich deshalb nicht ändern darf.
 */
const catalogKey = (text: string) => articleKey(stripAccents(text.toLowerCase()));

/** „ä“, „ö“, „ü“ bleiben stehen, andere Akzente fallen weg. */
const stripAccents = (text: string) =>
  text
    .normalize('NFD')
    .replace(/([aou])\u0308/g, (_, c: string) => ({ a: 'ä', o: 'ö', u: 'ü' })[c]!)
    .replace(/[\u0300-\u036f]/g, '');

/** Für die Suche: auch „mohre“ findet „Möhren“. */
const plainKey = (text: string) =>
  text
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');

/** Wortstamm für Einzahl/Mehrzahl, die nicht als Synonym eingetragen ist */
const stem = (key: string) => (key.length >= 5 ? key.replace(/(en|er|n|e|s)$/, '') : key);

/** Kurze Grundwörter, die am Wortende trotzdem gelten („Früchtetee“, „Distelöl“) */
const SHORT_ENDINGS = new Set(['tee', 'oel']);

export type CatalogMatch = {
  article: CatalogArticleDto;
  /**
   * exact: Name oder Synonym; word: ein Wort oder das Grundwort passt („Bio-Milch“,
   * „Kinderschokolade“); part: der Begriff steckt nur irgendwo darin (reicht für die
   * Kategorie, nicht für das Icon)
   */
  kind: 'exact' | 'word' | 'part';
};

type Term = { text: string; key: string; plain: string; isName: boolean };

export type CatalogIndex = {
  /** Artikel mit ihren Begriffen (Name zuerst) */
  entries: { article: CatalogArticleDto; terms: Term[] }[];
  find: (name: string) => CatalogMatch | undefined;
  /** Schreibweise des Katalogs für einen Namen oder ein Synonym („karotten“ → „Karotten“) */
  spelling: (name: string) => string | undefined;
};

/** Bereitet den Katalog für Suche und Zuordnung auf. API und Web-App nutzen dieselbe Logik. */
export function createCatalogIndex(articles: readonly CatalogArticleDto[]): CatalogIndex {
  const entries = articles.map((article) => ({
    article,
    terms: [article.name, ...article.synonyms].map((text, index) => ({
      text,
      key: catalogKey(text),
      plain: plainKey(text),
      isName: index === 0,
    })),
  }));

  type Hit = { article: CatalogArticleDto; text: string };
  const exact = new Map<string, Hit>();
  const stems = new Map<string, Hit>();
  // Namen vor Synonymen, damit ein Name nie von einem Synonym verdeckt wird
  for (const names of [true, false]) {
    for (const { article, terms } of entries) {
      for (const term of terms) {
        if (term.isName !== names || !term.key) continue;
        if (!exact.has(term.key)) exact.set(term.key, { article, text: term.text });
        if (!stems.has(stem(term.key))) stems.set(stem(term.key), { article, text: term.text });
      }
    }
  }
  const longKeys = [...exact.keys()]
    .filter((key) => key.length >= 5)
    .sort((a, b) => b.length - a.length);

  function find(name: string): CatalogMatch | undefined {
    const key = catalogKey(name);
    if (!key) return undefined;
    const direct = exact.get(key) ?? stems.get(stem(key));
    if (direct) return { article: direct.article, kind: 'exact' };

    // Ganze Wörter, längste Folge zuerst: „Bio Kidneybohnen groß“
    const words = name.split(/[\s\-/(),.&+]+/).filter(Boolean);
    for (let length = words.length - 1; length >= 1; length--) {
      for (let start = 0; start + length <= words.length; start++) {
        const part = catalogKey(words.slice(start, start + length).join(''));
        const hit = part.length >= 3 ? (exact.get(part) ?? stems.get(stem(part))) : undefined;
        if (hit) return { article: hit.article, kind: 'word' };
      }
    }
    // Im Deutschen steht das Grundwort hinten: „Zitronenreiniger“ ist ein Reiniger
    for (const word of words.map(catalogKey)) {
      for (let cut = 3; cut <= word.length - 3; cut++) {
        // Davor muss ein Wort stehen können: „P-reis“ und „Sch-lauch“ zählen nicht
        if (!/[aeiouy]/.test(word.slice(0, cut))) continue;
        const ending = word.slice(cut);
        if (ending.length < 4 && !SHORT_ENDINGS.has(ending)) break;
        const hit = exact.get(ending);
        if (hit) return { article: hit.article, kind: 'word' };
      }
    }
    const inside = longKeys.find((k) => key.includes(k));
    return inside ? { article: exact.get(inside)!.article, kind: 'part' } : undefined;
  }

  return { entries, find, spelling: (name) => exact.get(catalogKey(name))?.text };
}

export function categorize(name: string, catalog: CatalogIndex): ShoppingCategory {
  return catalog.find(name)?.article.category ?? 'other';
}

/** Food-Icon für einen Artikel, z. B. `ingredients/carrot`; null = kein passendes. */
export function catalogIcon(name: string, catalog: CatalogIndex): string | null {
  const match = catalog.find(name);
  return match && match.kind !== 'part' ? match.article.icon : null;
}

/** Mengenprofil für einen Artikel; unbekannte bekommen ein allgemeines. */
export function profileFor(name: string, catalog: CatalogIndex): QuantityProfile {
  return catalog.find(name)?.article.quantityProfile ?? 'unknown';
}

export type ArticleSuggestion = {
  name: string;
  category: ShoppingCategory;
  icon: string | null;
  /**
   * Enter bei einem halben Wort darf dieses hier daraus machen („Gurk“ → „Gurke“). Bei seltenen
   * Artikeln erst, wenn das meiste getippt ist: „Holz“ soll nicht zu „Holzkohle“ werden.
   */
  completes: boolean;
};

type OwnArticle = { name: string; category: ShoppingCategory; icon?: string | null };

/**
 * Vorschläge beim Tippen, höchstens `limit`. Treffer am Wortanfang stehen vor Treffern mitten im
 * Wort. `own` sind die Artikel des Haushalts (meistgenutzte zuerst); sie gehen dem Katalog vor,
 * mit ihrer eigenen Kategorie. Jeder Katalogartikel erscheint nur einmal, mit dem Begriff, der
 * zur Eingabe passt („karo“ → „Karotten“, „möh“ → „Möhren“).
 */
export function searchCatalog(
  text: string,
  catalog: CatalogIndex,
  limit = 8,
  own: readonly OwnArticle[] = [],
): ArticleSuggestion[] {
  const key = catalogKey(text);
  const plain = plainKey(text);
  if (!key) return [];
  const position = (term: { key: string; plain: string }) => {
    if (term.key.startsWith(key) || term.plain.startsWith(plain)) return 0;
    return term.key.includes(key) || term.plain.includes(plain) ? 1 : -1;
  };

  const results: { rank: number[]; suggestion: ArticleSuggestion }[] = [];
  const seenKeys = new Set<string>();
  const seenArticles = new Set<string>();

  own.forEach((article, index) => {
    const at = position({ key: catalogKey(article.name), plain: plainKey(article.name) });
    if (at < 0 || seenKeys.has(catalogKey(article.name))) return;
    seenKeys.add(catalogKey(article.name));
    const match = catalog.find(article.name);
    // „Apfel“ des Haushalts ersetzt „Äpfel“ aus dem Katalog
    if (match?.kind === 'exact' && at === 0) seenArticles.add(match.article.id);
    results.push({
      rank: [at, 0, index],
      suggestion: {
        name: article.name,
        category: article.category,
        icon: article.icon ?? catalogIcon(article.name, catalog),
        completes: at === 0,
      },
    });
  });

  for (const { article, terms } of catalog.entries) {
    if (seenArticles.has(article.id)) continue;
    let best: { at: number; term: Term } | undefined;
    for (const term of terms) {
      const at = position(term);
      if (at >= 0 && (!best || at < best.at)) best = { at, term };
    }
    if (!best || seenKeys.has(best.term.key)) continue;
    const { at, term } = best;
    const whole = term.key === key || term.plain === plain;
    results.push({
      // Häufige Artikel unter ihrem Namen, dann häufige Synonyme und seltenere Namen
      rank: [
        at,
        1,
        whole ? 0 : 1,
        (article.popular ? 0 : 1) + (term.isName ? 0 : 1),
        term.isName ? 0 : 1,
        term.key.length,
      ],
      suggestion: {
        name: term.text,
        category: article.category,
        icon: article.icon,
        completes: at === 0 && (article.popular || key.length >= 0.6 * term.key.length),
      },
    });
  }

  return results
    .sort((a, b) => {
      for (let i = 0; i < Math.max(a.rank.length, b.rank.length); i++) {
        const difference = (a.rank[i] ?? 0) - (b.rank[i] ?? 0);
        if (difference) return difference;
      }
      return a.suggestion.name.localeCompare(b.suggestion.name, 'de');
    })
    .slice(0, limit)
    .map((r) => r.suggestion);
}

/** Schreibweise aus eigenen Artikeln oder dem Katalog übernehmen, wenn der Name genau so vorkommt. */
export function canonicalName(
  name: string,
  catalog: CatalogIndex,
  own: readonly { name: string }[] = [],
): string {
  const key = catalogKey(name);
  return own.find((a) => catalogKey(a.name) === key)?.name ?? catalog.spelling(name) ?? name;
}

/** Ist der Name (bis auf Schreibweise) bekannt, eigener Artikel oder Katalog? */
export function isKnownArticle(
  name: string,
  catalog: CatalogIndex,
  own: readonly { name: string }[] = [],
): boolean {
  const key = catalogKey(name);
  return own.some((a) => catalogKey(a.name) === key) || catalog.spelling(name) !== undefined;
}
