import { Archive, ArchiveRestore, ChevronRight, Pencil, TriangleAlert, Van } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatData } from '../../lib/format'
import { useOnline } from '../../lib/online'
import { STATI_LAVORO } from '../../lib/stati'
import { messaggioErrore } from '../inventario/azioni'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { scadenzeFurgone, testoScadenza, TIPI_SCADENZA, useArchiviaFurgone, useFurgoni, useUsiFurgoni, type TipoScadenza } from './dati'

export function SchedaFurgone() {
  const { id = '' } = useParams()
  const online = useOnline()
  const furgoni = useFurgoni()
  const usi = useUsiFurgoni()
  const archivia = useArchiviaFurgone(id)
  const [ora] = useState(() => new Date())
  const f = furgoni.data?.find((x) => x.id === id)

  if (furgoni.isError && !furgoni.data) {
    return (
      <>
        <Intestazione titolo="Furgone" indietro />
        <SchermataErrore errore={furgoni.error} riprova={() => void furgoni.refetch()} />
      </>
    )
  }
  if (furgoni.isPending) {
    return (
      <>
        <Intestazione titolo="Caricamento…" indietro />
        <div className="p-4">
          <div className="h-40 animate-pulse rounded-2xl bg-superficie" />
        </div>
      </>
    )
  }
  if (!f) {
    return (
      <>
        <Intestazione titolo="Furgone" indietro />
        <StatoVuoto icona={<Van />} titolo="Furgone non trovato" />
      </>
    )
  }

  const scadenze = new Map(scadenzeFurgone(f, ora).map((s) => [s.tipo, s]))
  const lavori = (usi.data ?? [])
    .filter((u) => u.furgone_id === f.id && u.lavoro.stato !== 'annullato')
    .sort((a, b) => b.lavoro.data_uscita.localeCompare(a.lavoro.data_uscita))
  const prossimi = lavori.filter((u) => new Date(u.lavoro.data_rientro_prevista) >= ora && u.lavoro.stato !== 'chiuso').reverse()
  const passati = lavori.filter((u) => !prossimi.includes(u)).slice(0, 20)

  function cambiaArchivio() {
    const domanda = f!.archiviato_at
      ? `Rimettere in uso ${f!.nome}?`
      : `Togliere ${f!.nome} dai furgoni in uso? Resta nei lavori passati, ma non si può più assegnare.`
    if (!window.confirm(domanda)) return
    archivia.mutate(!f!.archiviato_at, {
      onSuccess: () => toast.success(f!.archiviato_at ? 'Di nuovo in uso' : 'Furgone tolto dall\'uso'),
      onError: (e) => toast.error(messaggioErrore(e)),
    })
  }

  const elencoLavori = (voci: typeof lavori) => (
    <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie">
      {voci.map((u) => {
        const s = STATI_LAVORO[u.lavoro.stato]
        return (
          <li key={u.id}>
            <Link to={`/lavori/${u.lavoro.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2 active:bg-superficie-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{u.lavoro.nome}</span>
                <span className="block truncate text-sm text-testo-tenue">
                  {formatData(u.lavoro.data_uscita)} → {formatData(u.lavoro.data_rientro_prevista)}
                  {u.autista ? ` · guida ${u.autista.nome}` : ' · autista da decidere'}
                </span>
              </span>
              <BadgeStato colore={s.colore} etichetta={s.etichetta} tratteggiato={s.tratteggiato} />
              <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
            </Link>
          </li>
        )
      })}
    </ul>
  )

  return (
    <>
      <Intestazione
        titolo={f.nome}
        sottotitolo={f.targa ?? undefined}
        indietro
        azioni={
          <Link to={`/furgoni/${f.id}/modifica`} aria-label="Modifica furgone" className="flex items-center justify-center rounded-full">
            <Pencil className="size-6" />
          </Link>
        }
      />
      <div className="space-y-4 p-4">
        {f.archiviato_at && <p className="rounded-2xl bg-dismesso/12 px-4 py-3 text-sm">Non più in uso dal {formatData(f.archiviato_at)}.</p>}

        <Scheda titolo="Scadenze">
          <dl className="lista-ios">
            {(Object.keys(TIPI_SCADENZA) as TipoScadenza[]).map((tipo) => {
              const s = scadenze.get(tipo)
              return (
                <div key={tipo} className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                  <dt className="text-testo-tenue">{TIPI_SCADENZA[tipo]}</dt>
                  <dd className="text-right font-medium">
                    {s ? (
                      <>
                        {formatData(s.data)}
                        <span
                          className={`flex items-center justify-end gap-1 text-sm font-normal ${s.livello === 'scaduta' ? 'font-semibold text-guasto' : s.livello === 'vicina' ? 'text-fuori' : 'text-testo-tenue'}`}
                        >
                          {s.livello !== 'ok' && <TriangleAlert className="size-3.5" />}
                          {testoScadenza(s)}
                        </span>
                      </>
                    ) : (
                      <Link to={`/furgoni/${f.id}/modifica`} className="text-primario">
                        Inserisci
                      </Link>
                    )}
                  </dd>
                </div>
              )
            })}
          </dl>
          {f.note && <p className="mt-3 rounded-xl bg-superficie-2 p-3 text-sm whitespace-pre-line">{f.note}</p>}
        </Scheda>

        <section>
          <h2 className="titolo-gruppo">Prossimi lavori</h2>
          {prossimi.length ? (
            elencoLavori(prossimi)
          ) : (
            <p className="rounded-2xl bg-superficie px-4 py-3.5 text-testo-tenue">Libero. Lo assegni dalla scheda di un lavoro.</p>
          )}
        </section>
        {passati.length > 0 && (
          <section>
            <h2 className="titolo-gruppo">Lavori passati</h2>
            {elencoLavori(passati)}
          </section>
        )}

        <Pulsante
          variante="fantasma"
          pieno
          className={f.archiviato_at ? '' : 'text-guasto'}
          icona={f.archiviato_at ? <ArchiveRestore className="size-5" /> : <Archive className="size-5" />}
          caricamento={archivia.isPending}
          disabled={!online}
          onClick={cambiaArchivio}
        >
          {f.archiviato_at ? 'Rimetti in uso' : 'Non più in uso'}
        </Pulsante>
      </div>
    </>
  )
}
