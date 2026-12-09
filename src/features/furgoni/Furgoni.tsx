import { ChevronRight, Plus, TriangleAlert, Van } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatData } from '../../lib/format'
import type { Furgone } from '../../types/database'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { scadenzeFurgone, testoScadenza, TIPI_SCADENZA, useFurgoni, useUsiFurgoni } from './dati'

/** Elenco dei furgoni: scadenze in evidenza e prossimo lavoro */
export function Furgoni() {
  const naviga = useNavigate()
  const furgoni = useFurgoni()
  const usi = useUsiFurgoni()
  const [ora] = useState(() => new Date())

  const nuovo = (
    <Link to="/furgoni/nuovo" aria-label="Nuovo furgone" className="flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2">
      <Plus className="size-7" />
    </Link>
  )

  if (furgoni.isError && !furgoni.data) {
    return (
      <>
        <Intestazione titolo="Furgoni" indietro azioni={nuovo} />
        <SchermataErrore errore={furgoni.error} riprova={() => void furgoni.refetch()} />
      </>
    )
  }

  const attivi = (furgoni.data ?? []).filter((f) => !f.archiviato_at)
  const archiviati = (furgoni.data ?? []).filter((f) => f.archiviato_at)

  const riga = (f: Furgone) => {
    const scadenze = scadenzeFurgone(f, ora).filter((s) => s.livello !== 'ok').sort((a, b) => a.giorni - b.giorni)
    const prossimo = (usi.data ?? [])
      .filter((u) => u.furgone_id === f.id && u.lavoro.stato !== 'annullato' && u.lavoro.stato !== 'chiuso' && new Date(u.lavoro.data_rientro_prevista) >= ora)
      .sort((a, b) => a.lavoro.data_uscita.localeCompare(b.lavoro.data_uscita))[0]
    return (
      <li key={f.id}>
        <Link to={`/furgoni/${f.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2 active:bg-superficie-2">
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${f.archiviato_at ? 'bg-dismesso/15 text-dismesso' : 'bg-fuori/12 text-fuori'}`}>
            <Van className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">
              {f.nome}
              {f.targa && <span className="font-mono text-sm font-normal text-testo-tenue"> · {f.targa}</span>}
            </span>
            {scadenze.map((s) => (
              <span key={s.tipo} className={`flex items-center gap-1 text-sm ${s.livello === 'scaduta' ? 'font-semibold text-guasto' : 'text-fuori'}`}>
                <TriangleAlert className="size-3.5 shrink-0" /> {TIPI_SCADENZA[s.tipo]} {testoScadenza(s)}
              </span>
            ))}
            {prossimo && (
              <span className="block truncate text-sm text-testo-tenue">
                {prossimo.lavoro.stato === 'fuori' ? 'Fuori ora' : formatData(prossimo.lavoro.data_uscita)}: {prossimo.lavoro.nome}
              </span>
            )}
          </span>
          <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
        </Link>
      </li>
    )
  }

  return (
    <>
      <Intestazione titolo="Furgoni" sottotitolo={furgoni.isPending ? 'Caricamento…' : `${attivi.length} in uso`} indietro azioni={nuovo} />
      <div className="space-y-6 p-4">
        {furgoni.isPending ? (
          <div className="h-32 animate-pulse rounded-2xl bg-superficie" />
        ) : attivi.length === 0 && archiviati.length === 0 ? (
          <StatoVuoto
            icona={<Van />}
            titolo="Nessun furgone"
            testo="Aggiungi i tuoi mezzi con targa e scadenze: li assegni ai lavori con l'autista e la dashboard ti avvisa prima di assicurazione, revisione e bollo."
            azione={
              <Pulsante icona={<Plus className="size-5" />} onClick={() => naviga('/furgoni/nuovo')}>
                Nuovo furgone
              </Pulsante>
            }
          />
        ) : (
          <>
            {attivi.length > 0 && <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie [--rientro:4.25rem]">{attivi.map(riga)}</ul>}
            {archiviati.length > 0 && (
              <section>
                <h2 className="titolo-gruppo">Non più in uso</h2>
                <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie [--rientro:4.25rem]">{archiviati.map(riga)}</ul>
              </section>
            )}
          </>
        )}
      </div>
    </>
  )
}
