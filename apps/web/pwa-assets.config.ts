import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Erzeugt alle PWA-Icons aus public/icon.svg: `npm run icons -w @gepurzel/web`
export default defineConfig({
  preset: minimal2023Preset,
  images: ['public/icon.svg'],
});
