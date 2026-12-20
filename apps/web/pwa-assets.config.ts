import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Erzeugt alle PWA-Icons aus public/icon.svg: `npm run icons -w @gepurzel/web`
// Der Rand bei maskierbaren und Apple-Icons bekommt die Hintergrundfarbe des Icons.
const background = '#111111';

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background } },
  },
  images: ['public/icon.svg'],
});
