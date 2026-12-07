import { Settings } from 'lucide-react'

/**
 * Mostrata quando mancano le variabili di collegamento a Supabase.
 * Succede se il file .env (in locale) o le variabili su Netlify non sono impostate.
 */
export function ConfigurazioneMancante() {
  return (
    <div className="pt-safe flex min-h-dvh items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border border-fuori/40 bg-superficie p-6">
        <div className="mb-4 flex items-center gap-3 text-fuori">
          <Settings className="size-6" />
          <h1 className="text-xl font-bold">Configurazione mancante</h1>
        </div>
        <p className="text-testo-tenue">
          L'app non sa a quale database collegarsi. Mancano queste due variabili:
        </p>
        <ul className="my-4 space-y-1 font-mono text-sm">
          <li>VITE_SUPABASE_URL</li>
          <li>VITE_SUPABASE_PUBLISHABLE_KEY</li>
        </ul>
        <p className="text-testo-tenue">
          <strong className="text-testo">Su Netlify:</strong> Site configuration → Environment variables,
          poi rifai il deploy.
          <br />
          <strong className="text-testo">In locale:</strong> copia <code>.env.example</code> in{' '}
          <code>.env</code> e inserisci i valori. Trovi tutto nel README.
        </p>
      </div>
    </div>
  )
}
