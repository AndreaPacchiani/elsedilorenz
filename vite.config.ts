import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const SFONDO = '#000000'

export default defineConfig({
  // Versione e data di build, mostrate in Impostazioni (per capire se hai l'ultima versione)
  define: {
    __VERSIONE_APP__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
    __DATA_BUILD__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    // Le librerie usate all'avvio (React, router, Supabase, dati, GSAP)
    // stanno in file a sé: cambiano di rado, quindi dopo un aggiornamento
    // dell'app il telefono riscarica solo il codice dell'app.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/, priority: 3 },
            { name: 'supabase', test: /node_modules[\\/](@supabase|iceberg-js|tslib)[\\/]/, priority: 2 },
            { name: 'librerie', test: /node_modules[\\/](@tanstack|gsap|@gsap|sonner|idb-keyval)[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // "prompt": quando c'è una nuova versione l'app chiede se aggiornare,
      // così non si ricarica da sola nel mezzo di un carico.
      registerType: 'prompt',
      injectRegister: false, // la registrazione è in src/components/layout/AggiornamentoApp.tsx
      includeAssets: ['favicon.ico', 'logo.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Magazzino Service',
        short_name: 'Magazzino',
        description: 'Gestione del magazzino audio, luci e video (uso interno)',
        lang: 'it',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        theme_color: SFONDO,
        background_color: SFONDO,
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Guscio dell'app salvato sul telefono: si apre anche senza rete.
        // "wasm" = il lettore di codici dello scanner (funziona offline)
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2,wasm}'],
        globIgnores: ['splash/**'], // le schermate di avvio iOS le gestisce iOS
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Foto degli articoli (Thomann e Supabase): salvate al primo
            // caricamento, poi visibili anche offline. I link firmati di
            // Supabase cambiano il "?token=..." ogni ora: si ignora nel confronto.
            urlPattern: ({ request, url }) =>
              request.destination === 'image' &&
              (url.hostname.endsWith('static-thomann.de') || url.hostname.endsWith('.supabase.co')),
            handler: 'CacheFirst',
            options: {
              cacheName: 'foto-articoli',
              matchOptions: { ignoreSearch: true },
              expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
})
