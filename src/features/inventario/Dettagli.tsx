import type { ReactNode } from 'react'

/** Elenco "etichetta: valore" per le schede. Le righe senza valore non compaiono. */
export function Dettagli({ righe }: { righe: [string, ReactNode][] }) {
  const visibili = righe.filter(([, valore]) => valore !== null && valore !== undefined && valore !== '' && valore !== '—')
  return (
    <dl className="lista-ios">
      {visibili.map(([etichetta, valore]) => (
        <div key={etichetta} className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
          <dt className="shrink-0 text-testo-tenue">{etichetta}</dt>
          <dd className="min-w-0 text-right font-medium break-words">{valore}</dd>
        </div>
      ))}
    </dl>
  )
}
