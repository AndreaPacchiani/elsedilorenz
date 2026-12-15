import { Map as IconaMappa, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { formatData } from '../../lib/format'
import { useOnline } from '../../lib/online'
import { useUrlFoto } from '../inventario/foto'
import { usePlanimetrieLavoro, type Planimetria } from './dati'
import { Disegno } from './Disegno'
import { ORIGINI, riquadroDocumento } from './modello'

/** Anteprima del disegno (senza misure), con l'immagine di riferimento se c'è */
export function Anteprima({ p, larghezza = 180 }: { p: Planimetria; larghezza?: number }) {
  const url = useUrlFoto(p.sfondo_path)
  const r = riquadroDocumento(p.documento, !!p.sfondo_path)
  if (!r) {
    return (
      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-lg bg-white text-slate-300">
        <IconaMappa className="size-10" />
      </div>
    )
  }
  const m = Math.max(0.5, Math.max(r.maxX - r.minX, r.maxY - r.minY) * 0.05)
  const L = r.maxX - r.minX + 2 * m
  const H = r.maxY - r.minY + 2 * m
  // pixel per metro nella miniatura (4:3, il disegno è centrato)
  const pxPerM = Math.min(larghezza / L, (larghezza * 0.75) / H)
  return (
    <svg viewBox={`${r.minX - m} ${r.minY - m} ${L} ${H}`} className="aspect-[4/3] w-full rounded-lg bg-white" preserveAspectRatio="xMidYMid meet" aria-hidden>
      <Disegno doc={p.documento} pxPerM={pxPerM} ui={0.7} sfondoUrl={url.data} misure={false} miniatura />
    </svg>
  )
}

/** Sezione «Planimetrie» nella scheda del lavoro */
export function PlanimetrieLavoro({ lavoroId, admin }: { lavoroId: string; admin: boolean }) {
  const naviga = useNavigate()
  const online = useOnline()
  const q = usePlanimetrieLavoro(lavoroId)

  // tabella non ancora creata nel database (migrazione 0012)
  if (q.data === null) {
    return admin ? (
      <Scheda titolo="Planimetrie">
        <p className="text-[14px] text-testo-tenue">Per usare le planimetrie va eseguita nel database la migrazione 0012_planimetrie.sql (istruzioni nel README).</p>
      </Scheda>
    ) : null
  }
  const elenco = q.data ?? []
  // il dipendente vede la sezione solo se c'è qualcosa da guardare
  if (!admin && !elenco.length) return null

  return (
    <Scheda titolo="Planimetrie">
      {q.isPending ? (
        <div className="grid grid-cols-2 gap-2">
          <div className="aspect-[4/3] animate-pulse rounded-xl bg-superficie-2" />
        </div>
      ) : q.isError && !elenco.length ? (
        <p className="text-[14px] text-testo-tenue">Planimetrie non caricate. Riprova più tardi.</p>
      ) : elenco.length ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {elenco.map((p) => (
            <li key={p.id}>
              <Link to={`/lavori/${lavoroId}/planimetrie/${p.id}`} className="block rounded-xl bg-superficie-2 p-2 active:opacity-80">
                <Anteprima p={p} />
                <span className="mt-1.5 block truncate text-[15px] font-semibold">{p.nome}</span>
                <span className="block truncate text-nota text-testo-tenue">
                  {ORIGINI[p.origine]} · {formatData(p.updated_at)}
                  {!p.documento.scalaVerificata && ' · scala da verificare'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-testo-tenue">Disegna la sala o lo spazio dell’evento: muri, porte, colonne, uscite e ostacoli. Puoi partire da una foto, dalla mappa o dalla planimetria della location.</p>
      )}
      {admin && (
        <Pulsante
          variante={elenco.length ? 'secondario' : 'primario'}
          pieno
          className="mt-3"
          icona={<Plus className="size-5" />}
          disabled={!online}
          onClick={() => naviga(`/lavori/${lavoroId}/planimetrie/nuova`)}
        >
          Nuova planimetria
        </Pulsante>
      )}
    </Scheda>
  )
}
