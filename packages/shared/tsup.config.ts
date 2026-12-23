import { defineConfig } from 'tsup';

export default defineConfig((options) => ({
  // Der Artikelkatalog ist ein eigener Einstiegspunkt, damit er nicht in der Web-App landet
  entry: ['src/index.ts', 'src/catalog/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  // Beim Beobachten nicht leeren: Die API übersetzt gleichzeitig und fände sonst keine Typen
  clean: !options.watch,
  sourcemap: true,
}));
