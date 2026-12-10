import { Settings, ShieldAlert } from 'lucide-react'
import { chiaveSegretaInserita, variabiliMancanti } from '../../lib/supabase'

/**
 * Mostrata quando il collegamento a Supabase non è configurato bene:
 * variabili mancanti (file .env in locale, variabili su Vercel o Netlify) oppure
 * chiave sbagliata.
 */
export function ConfigurazioneMancante() {
  if (chiaveSegretaInserita) {
    return (
      <div className="pt-safe flex min-h-dvh items-center justify-center px-6">
        <div className="max-w-md rounded-2xl border border-guasto/40 bg-superficie p-6">
          <div className="mb-4 flex items-center gap-3 text-guasto">
            <ShieldAlert className="size-6" />
            <h1 className="text-xl font-bold">Chiave sbagliata</h1>
          </div>
          <p className="text-testo-tenue">
            In <span className="font-mono text-testo">VITE_SUPABASE_PUBLISHABLE_KEY</span> è stata inserita la
            chiave <strong className="text-testo">segreta</strong> di Supabase. Quella chiave non deve mai stare
            nell'app.
          </p>
          <ol className="mt-4 list-decimal space-y-1 pl-5 text-testo-tenue">
            <li>Su Vercel o Netlify sostituiscila con la <strong className="text-testo">Publishable key</strong> (inizia con <span className="font-mono">sb_publishable_</span>) e rifai il deploy.</li>
            <li>Su Supabase, in Project Settings → API Keys, crea una nuova chiave segreta ed elimina quella vecchia.</li>
          </ol>
        </div>
      </div>
    )
  }

  return (
    <div className="pt-safe flex min-h-dvh items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border border-fuori/40 bg-superficie p-6">
        <div className="mb-4 flex items-center gap-3 text-fuori">
          <Settings className="size-6" />
          <h1 className="text-xl font-bold">Configurazione mancante</h1>
        </div>
        <p className="text-testo-tenue">
          L'app non sa a quale database collegarsi. Manca o non è valida:
        </p>
        <ul className="my-4 space-y-1 font-mono text-sm">
          {variabiliMancanti.map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
        <p className="text-testo-tenue">
          <strong className="text-testo">Su Vercel:</strong> Settings → Environment Variables, poi
          Deployments → Redeploy.
          <br />
          <strong className="text-testo">Su Netlify:</strong> Site configuration → Environment variables,
          poi Deploys → Trigger deploy.
          <br />
          Controlla che il nome sia scritto esattamente così.
          <br />
          <strong className="text-testo">In locale:</strong> copia <code>.env.example</code> in{' '}
          <code>.env</code> e inserisci i valori. Trovi tutto nel README.
        </p>
      </div>
    </div>
  )
}
