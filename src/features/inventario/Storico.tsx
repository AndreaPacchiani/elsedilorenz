import { LoaderCircle } from 'lucide-react'
import { Link } from 'react-router'
import { Scheda } from '../../components/ui/Scheda'
import { formatDataOra } from '../../lib/format'
import type { TipoMovimento } from '../../types/database'
import { useStorico } from './dati'

const ETICHETTE: Record<TipoMovimento, { testo: string; colore: string }> = {
  carico: { testo: 'Entrato in inventario', colore: 'bg-disponibile' },
  uscita: { testo: 'Uscito per un lavoro', colore: 'bg-fuori' },
  annullo_uscita: { testo: 'Uscita annullata', colore: 'bg-dismesso' },
  rientro_ok: { testo: 'Rientrato', colore: 'bg-disponibile' },
  rientro_danneggiato: { testo: 'Rientrato danneggiato', colore: 'bg-guasto' },
  mancante: { testo: 'Mancante al rientro', colore: 'bg-guasto' },
  ritrovato: { testo: 'Ritrovato', colore: 'bg-disponibile' },
  perso: { testo: 'Dato per perso', colore: 'bg-guasto' },
  guasto: { testo: 'Segnalato guasto', colore: 'bg-guasto' },
  riparato: { testo: 'Riparato', colore: 'bg-disponibile' },
  dismesso: { testo: 'Dismesso', colore: 'bg-dismesso' },
  rettifica: { testo: 'Correzione manuale', colore: 'bg-impegnato' },
}

type Props = {
  tipo: 'articolo' | 'pezzo'
  id: string
  /** Mostra il codice del pezzo accanto a ogni voce (utile nello storico di un articolo) */
  mostraPezzo?: boolean
}

/** Storico dei movimenti: chi, quando, cosa */
export function Storico({ tipo, id, mostraPezzo = false }: Props) {
  const storico = useStorico(tipo, id)

  return (
    <Scheda titolo="Storico">
      {storico.isPending ? (
        <LoaderCircle className="mx-auto size-6 animate-spin text-testo-tenue" aria-label="Caricamento" />
      ) : storico.isError ? (
        <p className="text-testo-tenue">Storico non disponibile al momento.</p>
      ) : storico.data.length === 0 ? (
        <p className="text-testo-tenue">Nessun movimento registrato.</p>
      ) : (
        <ol className="space-y-3">
          {storico.data.map((m) => {
            const etichetta = ETICHETTE[m.tipo] ?? { testo: m.tipo, colore: 'bg-dismesso' }
            return (
              <li key={m.id} className="flex gap-3">
                <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${etichetta.colore}`} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {etichetta.testo}
                    {m.quantita > 1 && <span className="text-testo-tenue"> · {m.quantita} pz</span>}
                    {mostraPezzo && m.pezzo && (
                      <Link to={`/inventario/pezzo/${m.pezzo.id}`} className="ml-1 font-mono text-sm text-primario">
                        {m.pezzo.codice}
                      </Link>
                    )}
                  </p>
                  {m.note && <p className="text-sm text-testo-tenue">{m.note}</p>}
                  <p className="text-xs text-testo-tenue">
                    {formatDataOra(m.created_at)}
                    {m.utente?.nome ? ` · ${m.utente.nome}` : ''}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </Scheda>
  )
}
