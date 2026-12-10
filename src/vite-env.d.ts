/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

// Variabili d'ambiente (file .env in locale, impostazioni su Vercel o Netlify)
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// Impostate da vite.config.ts al momento della build
declare const __VERSIONE_APP__: string
declare const __DATA_BUILD__: string
