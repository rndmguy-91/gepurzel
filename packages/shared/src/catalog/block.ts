import type { ShoppingCategory } from '../shopping';
import type { CatalogArticleDto } from '../shopping-catalog';
import { quantityProfiles, type QuantityProfile } from '../shopping-quantities';

/** Die vier kostenlosen Classic-Pakete des Food Icon Pack */
export const foodIconPacks = ['ingredients', 'utensils', 'dishes', 'beverages'] as const;
export type FoodIconPack = (typeof foodIconPacks)[number];

/** Katalogeintrag, wie er in der Tabelle `catalog_articles` steht */
export type CatalogSeed = CatalogArticleDto & {
  /** true = benutzt absichtlich das Icon eines anderen Artikels mit */
  sharesIcon: boolean;
};

/**
 * Liest einen Block Katalogzeilen. Kategorie, Mengenprofil und Icon-Paket gelten für den Block.
 *
 *     icon, weiteres/icon | *Anzeigename | Synonym, Synonym | profil
 *
 * - Der erste Icon-Name ist zugleich die stabile ID und der englische Name. Weitere Icons sind
 *   Varianten desselben Artikels (kommen in mehreren Paketen vor). `paket/icon` nimmt ein
 *   anderes Paket als das des Blocks.
 * - `id~icon`: eigener Artikel, der das Icon eines anderen mitbenutzt
 * - `-id`: Artikel ohne Food-Icon (die App zeigt ein Phosphor-Icon oder den Anfangsbuchstaben)
 * - `*`: häufiger Artikel, steht bei Vorschlägen vorn
 * - Profil nur angeben, wenn es vom Block abweicht
 *
 * IDs nie ändern oder für etwas anderes wiederverwenden.
 */
export function block(
  category: ShoppingCategory,
  profile: QuantityProfile,
  pack: FoodIconPack,
  lines: string,
): CatalogSeed[] {
  const withPack = (icon: string) => (icon.includes('/') ? icon : `${pack}/${icon}`);
  return lines
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [ref = '', label = '', synonyms = '', ownProfile = ''] = line
        .split('|')
        .map((part) => part.trim());
      const quantityProfile = (ownProfile || profile) as QuantityProfile;
      const definition = quantityProfiles[quantityProfile];
      if (!definition) throw new Error(`Unbekanntes Mengenprofil in „${line}“`);

      let icons: string[];
      let id: string;
      const [sharedId, sharedIcon] = ref.split('~');
      if (sharedIcon) {
        id = sharedId!;
        icons = [withPack(sharedIcon)];
      } else if (ref.startsWith('-')) {
        id = ref.slice(1);
        icons = [];
      } else {
        icons = ref.split(',').map((icon) => withPack(icon.trim()));
        id = icons[0]!.split('/')[1]!;
      }
      const english = id.replaceAll('_', ' ');
      return {
        id,
        name: label.replace(/^\*/, ''),
        nameEn: english.charAt(0).toUpperCase() + english.slice(1),
        synonyms: synonyms
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        category,
        icon: icons[0] ?? null,
        iconVariants: icons.slice(1),
        quantityProfile,
        unit: definition.units[0]!,
        amounts: [...definition.amounts],
        popular: label.startsWith('*'),
        sharesIcon: Boolean(sharedIcon),
      };
    });
}
