import { articleKey, type CatalogIndex } from './shopping-catalog';

/**
 * Allgemeine Symbole für Artikel, zu denen es kein Food-Icon gibt: Bezeichnung und Suchbegriffe.
 * Gespeichert als `symbol/<Schlüssel>`; das Bild (Phosphor) steht in der Web-App unter
 * `shopping/articleIcons.ts`. Schlüssel nie ändern, sie stehen in `shopping_articles.icon`.
 */
export const articleSymbols = {
  package: ['Paket', 'Karton', 'Post'],
  gift: ['Geschenk', 'Geburtstag'],
  game: ['Spielekonsole', 'Controller', 'Videospiel', 'Gaming'],
  puzzle: ['Spielzeug', 'Puzzle', 'Spiel'],
  ball: ['Ball', 'Fußball', 'Sport'],
  dumbbell: ['Sportgerät', 'Hantel', 'Fitness'],
  bicycle: ['Fahrrad', 'Rad'],
  car: ['Auto', 'Kfz'],
  book: ['Buch', 'Lesen'],
  newspaper: ['Zeitung', 'Zeitschrift', 'Magazin'],
  pencil: ['Stift', 'Schreibwaren', 'Schule'],
  notebook: ['Heft', 'Notizbuch', 'Block'],
  envelope: ['Briefumschlag', 'Brief', 'Karte', 'Briefmarke'],
  printer: ['Drucker', 'Druckerpatrone', 'Papier'],
  scissors: ['Schere', 'Basteln'],
  hammer: ['Hammer', 'Werkzeug', 'Nägel', 'Baumarkt'],
  wrench: ['Schraubenschlüssel', 'Werkzeug', 'Schrauben', 'Reparatur'],
  paint: ['Farbe', 'Pinsel', 'Streichen', 'Malen'],
  key: ['Schlüssel', 'Schloss'],
  couch: ['Möbel', 'Sofa', 'Kissen'],
  bed: ['Bettwäsche', 'Bett', 'Decke'],
  lamp: ['Lampe', 'Leuchte'],
  bulb: ['Glühbirne', 'Leuchtmittel', 'Licht'],
  battery: ['Batterie', 'Akku'],
  plug: ['Stecker', 'Kabel', 'Ladegerät', 'Strom'],
  laptop: ['Computer', 'Laptop', 'Technik'],
  phone: ['Handy', 'Handyhülle', 'Smartphone'],
  headphones: ['Kopfhörer', 'Musik'],
  camera: ['Kamera', 'Foto'],
  television: ['Fernseher', 'TV'],
  watch: ['Uhr', 'Armbanduhr'],
  shirt: ['Kleidung', 'T-Shirt', 'Hemd'],
  sock: ['Socken', 'Strümpfe'],
  shoe: ['Schuhe', 'Sneaker'],
  bag: ['Tasche', 'Handtasche', 'Tüte'],
  backpack: ['Rucksack', 'Schulranzen'],
  umbrella: ['Regenschirm', 'Schirm'],
  glasses: ['Brille', 'Sonnenbrille'],
  baby: ['Baby', 'Windeln', 'Kind'],
  dog: ['Hund', 'Hundefutter'],
  cat: ['Katze', 'Katzenfutter', 'Katzenstreu'],
  paw: ['Haustier', 'Tierfutter', 'Leckerli'],
  flower: ['Blumen', 'Blumenstrauß', 'Tulpen'],
  plant: ['Pflanze', 'Blumenerde', 'Garten'],
  tree: ['Baum', 'Weihnachtsbaum', 'Garten'],
  fire: ['Grillanzünder', 'Feuer', 'Kaminholz', 'Holz', 'Kohle', 'Kerze'],
  confetti: ['Party', 'Deko', 'Feier'],
  pill: ['Medikament', 'Tabletten', 'Apotheke'],
  bandage: ['Pflaster', 'Verband'],
  tooth: ['Zahnpflege', 'Zahnpasta', 'Zahnbürste'],
  soap: ['Seife', 'Creme', 'Kosmetik'],
  shower: ['Duschgel', 'Shampoo', 'Dusche'],
  toiletpaper: ['Toilettenpapier', 'Küchenrolle', 'Taschentücher'],
  spray: ['Putzmittel', 'Reiniger', 'Spray'],
  broom: ['Besen', 'Putzen'],
  laundry: ['Waschmittel', 'Weichspüler', 'Wäsche'],
  trash: ['Müllbeutel', 'Mülleimer'],
  snowflake: ['Tiefkühl', 'Eiswürfel'],
  drop: ['Flüssigkeit', 'Wasser', 'Öl'],
  heart: ['Herz', 'Liebling'],
  star: ['Stern', 'Besonderes'],
} as const satisfies Record<string, readonly string[]>;
export type ArticleSymbol = keyof typeof articleSymbols;

/** Gruppen der Icon-Auswahl in dieser Reihenfolge, nach dem ersten Teil der Icon-Referenz */
export const iconGroups = {
  symbol: 'Allgemein',
  ingredients: 'Zutaten',
  beverages: 'Getränke',
  dishes: 'Gerichte',
  utensils: 'Küchenutensilien',
} as const;
export type IconGroup = keyof typeof iconGroups;

export type IconChoice = { icon: string; name: string; group: IconGroup };

type Candidate = IconChoice & { keys: string[] };

function candidates(catalog: CatalogIndex): Candidate[] {
  const list: Candidate[] = Object.entries(articleSymbols).map(([key, terms]) => ({
    icon: `symbol/${key}`,
    name: terms[0],
    group: 'symbol',
    keys: terms.map(articleKey),
  }));
  const seen = new Map<string, Candidate>();
  for (const { article, terms } of catalog.entries) {
    for (const icon of [article.icon, ...article.iconVariants]) {
      if (!icon) continue;
      const known = seen.get(icon);
      // Mehrere Artikel mit demselben Icon: eine Kachel, über alle Namen zu finden
      if (known) known.keys.push(...terms.map((t) => t.key));
      else {
        seen.set(icon, {
          icon,
          name: article.name,
          group: icon.split('/')[0] as IconGroup,
          keys: terms.map((t) => t.key),
        });
      }
    }
  }
  const order = Object.keys(iconGroups);
  return [...list, ...seen.values()].sort(
    (a, b) => order.indexOf(a.group) - order.indexOf(b.group),
  );
}

/** Alle wählbaren Icons nach Gruppen; mit Suchtext nur passende, Treffer am Wortanfang zuerst. */
export function searchIcons(text: string, catalog: CatalogIndex): IconChoice[] {
  const key = articleKey(text);
  return candidates(catalog)
    .map(({ keys, ...choice }) => ({
      choice,
      rank: keys.some((k) => k.startsWith(key)) ? 0 : keys.some((k) => k.includes(key)) ? 1 : 2,
    }))
    .filter((r) => r.rank < 2)
    .sort((a, b) => a.rank - b.rank)
    .map((r) => r.choice);
}

/** Gibt es dieses Icon? Schützt vor erfundenen Referenzen in der Datenbank. */
export function isKnownIcon(icon: string, catalog: CatalogIndex): boolean {
  const symbol = icon.startsWith('symbol/') ? icon.slice('symbol/'.length) : null;
  if (symbol !== null) return Object.hasOwn(articleSymbols, symbol);
  return catalog.entries.some(
    ({ article }) => article.icon === icon || article.iconVariants.includes(icon),
  );
}
