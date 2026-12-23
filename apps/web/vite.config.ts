import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { foodIconBase, foodIcons } from './vite.food-icons';

export default defineConfig({
  define: { __FOOD_ICON_BASE__: JSON.stringify(foodIconBase) },
  plugins: [
    react(),
    foodIcons(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icons/bla.svg', 'ki-hai.svg', 'ki-hai-spricht.svg'],
      manifest: {
        name: 'gepurzel',
        short_name: 'gepurzel',
        description: 'Unser gemeinsamer Lebensorganizer',
        lang: 'de',
        start_url: '/',
        display: 'standalone',
        background_color: '#edece8',
        theme_color: '#edece8',
        icons: [
          { src: '/icons/bla-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/bla-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/icons/bla-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/bla-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // API-Antworten nie aus dem Cache liefern: Daten sollen immer aktuell sein
        navigateFallbackDenylist: [/^\/api\//, /^\/food-icons\//],
        runtimeCaching: [
          { urlPattern: /^\/api\//, handler: 'NetworkOnly' },
          {
            // Einmal gezeigte Lebensmittel-Icons bleiben auf dem Gerät
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && url.pathname.startsWith('/food-icons/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'food-icons',
              expiration: { maxEntries: 800 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  // theme.test.ts vergleicht die Tokens mit der Farbableitung und braucht ihren Inhalt
  test: { css: { include: [/tokens\.css/] } },
  server: {
    port: 5173,
    // Lokal leitet Vite /api an NestJS weiter, in Produktion übernimmt das nginx
    proxy: { '/api': process.env['API_PROXY_TARGET'] ?? 'http://localhost:3000' },
  },
});
