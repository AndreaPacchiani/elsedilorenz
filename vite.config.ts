import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const SFONDO = '#0b0f14'

export default defineConfig({
  // Versione e data di build, mostrate in Impostazioni (per capire se hai l'ultima versione)
  define: {
    __VERSIONE_APP__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
    __DATA_BUILD__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    // React + Supabase + router pesano ~600 KB (≈180 KB compressi): normale
    // per questa app, e dopo il primo avvio restano salvati sul telefono.
    chunkSizeWarningLimit: 1000,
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
        // Guscio dell'app salvato sul telefono: si apre anche senza rete
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}'],
        globIgnores: ['splash/**'], // le schermate di avvio iOS le gestisce iOS
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
