import { ChevronRight, ClipboardList, Pencil, Phone, Truck } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { contati, formatDataOra, formatEuro } from '../../lib/format'
import { leggiNumero, testoNumero } from '../../lib/numeri'
import { useOnline } from '../../lib/online'
import { PASSAGGI_SUBNOLEGGIO, STATI_LAVORO, STATI_SUBNOLEGGIO, type StatoSub } from '../../lib/stati'
import type { Subnoleggio } from '../../types/database'
import { messaggioErrore } from '../inventario/azioni'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { periodoLavoro } from '../lavori/dati'
import { inRitardo, useCambiaStatoSubnoleggio, useSalvaCosto, useSubnoleggio } from './dati'

const CONFERME: Partial<Record<StatoSub, string>> = {
  annullato: 'Annullare il sub-noleggio? Il materiale non conterà più per il lavoro né nella disponibilità.',
}

function Stato({ s }: { s: Subnoleggio }) {
  const online = useOnline()
  const cambia = useCambiaStatoSubnoleggio(s.id)
  const [scelta, setScelta] = useState<StatoSub | null>(null)
  const ritardo = inRitardo(s)
  const stato = STATI_SUBNOLEGGIO[s.stato]

  function esegui(a: StatoSub) {
    const domanda = CONFERME[a]
    if (domanda && !window.confirm(domanda)) return
    setScelta(a)
    cambia.mutate(a, {
      onSuccess: () => toast.success(`Sub-noleggio: ${STATI_SUBNOLEGGIO[a].etichetta.toLowerCase()}`),
      onError: (e) => toast.error(messaggioErrore(e)),
      onSettled: () => setScelta(null),
    })
  }

  const passaggi = PASSAGGI_SUBNOLEGGIO[s.stato]
  return (
    <Scheda>
      <div className="mb-3 flex items-center justify-between gap-3">
        {ritardo ? <BadgeStato colore="guasto" etichetta="Da riconsegnare: in ritardo" /> : <BadgeStato colore={stato.colore} etichetta={stato.etichetta} tratteggiato={stato.tratteggiato} />}
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-testo-tenue">Ritiro</dt>
          <dd className="font-medium">{formatDataOra(s.data_ritiro)}</dd>
          {s.ritirato_at && <dd className="text-xs text-testo-tenue">ritirato il {formatDataOra(s.ritirato_at)}</dd>}
        </div>
        <div>
          <dt className="text-testo-tenue">Riconsegna</dt>
          <dd className={`font-medium ${ritardo ? 'text-guasto' : ''}`}>{formatDataOra(s.data_riconsegna)}</dd>
          {s.riconsegnato_at && <dd className="text-xs text-testo-tenue">riconsegnato il {formatDataOra(s.riconsegnato_at)}</dd>}
        </div>
      </dl>
      {passaggi.length > 0 && (
        <div className="mt-4 flex flex-col gap-2">
          {passaggi.map((p) => (
            <Pulsante
              key={p.a}
              pieno
              grande={p.principale}
              variante={p.pericolo ? 'pericolo' : p.principale ? 'primario' : 'secondario'}
              caricamento={scelta === p.a}
              disabled={!online || cambia.isPending}
              onClick={() => esegui(p.a)}
            >
              {p.etichetta}
            </Pulsante>
          ))}
        </div>
      )}
    </Scheda>
  )
}

/** Costo modificabile sempre (anche a sub-noleggio concluso: la fattura arriva dopo) */
function Costo({ s }: { s: Subnoleggio }) {
  const online = useOnline()
  const salva = useSalvaCosto(s.id)
  const [testo, setTesto] = useState(testoNumero(s.costo_eur))
  const valore = leggiNumero(testo)
  const valido = valore === null || (Number.isFinite(valore) && valore >= 0)
  const cambiato = valido && (valore ?? null) !== s.costo_eur

  return (
    <Scheda titolo="Costo">
      <div className="flex items-end gap-2">
        <Campo
          className="flex-1"
          etichetta="IVA esclusa"
          inputMode="decimal"
          placeholder="Non ancora noto"
          value={testo}
          onChange={(e) => setTesto(e.target.value)}
          errore={valido ? undefined : 'Scrivi un importo, es. 250 o 180,50'}
          destra={<span className="pr-4 text-testo-tenue">€</span>}
        />
        {cambiato && (
          <Pulsante
            caricamento={salva.isPending}
            disabled={!online}
            onClick={() =>
              salva.mutate(valore, {
                onSuccess: () => toast.success(valore === null ? 'Costo tolto' : `Costo: ${formatEuro(valore)}`),
                onError: (e) => toast.error(messaggioErrore(e)),
              })
            }
          >
            Salva
          </Pulsante>
        )}
      </div>
      <p className="ml-1 mt-2 text-[13px] text-testo-tenue">Compare nelle statistiche come costo del lavoro, mai nel preventivo.</p>
    </Scheda>
  )
}

export function SchedaSubnoleggio() {
  const { id = '' } = useParams()
  const sub = useSubnoleggio(id)
  const s = sub.data

  if (sub.isError && !s) {
    return (
      <>
        <Intestazione titolo="Sub-noleggio" indietro />
        <SchermataErrore errore={sub.error} riprova={() => void sub.refetch()} />
      </>
    )
  }
  if (s === null) {
    return (
      <>
        <Intestazione titolo="Sub-noleggio" indietro />
        <StatoVuoto icona={<Truck />} titolo="Sub-noleggio non trovato" />
      </>
    )
  }
  if (!s) {
    return (
      <>
        <Intestazione titolo="Sub-noleggio" indietro />
        <div className="space-y-3 p-4" role="status" aria-label="Caricamento">
          <div className="h-40 animate-pulse rounded-2xl bg-superficie" />
          <div className="h-32 animate-pulse rounded-2xl bg-superficie" />
        </div>
      </>
    )
  }

  const modificabile = s.stato === 'prenotato' || s.stato === 'ritirato'
  const modifica = modificabile ? (
    <Link to={`/subnoleggi/${s.id}/modifica`} aria-label="Modifica" className="flex size-12 items-center justify-center rounded-full text-primario">
      <Pencil className="size-5" />
    </Link>
  ) : undefined
  const nCatalogo = s.righe.filter((r) => r.articolo_id).reduce((t, r) => t + r.quantita, 0)

  return (
    <>
      <Intestazione
        titolo={s.fornitore.ragione_sociale}
        sottotitolo={`Sub-noleggio · ${periodoLavoro({ data_uscita: s.data_ritiro, data_rientro_prevista: s.data_riconsegna })}`}
        indietro
        azioni={modifica}
      />
      <div className="space-y-4 p-4">
        <Stato s={s} />

        <section>
          <h2 className="titolo-gruppo">Materiale · {contati(s.righe.reduce((t, r) => t + r.quantita, 0), 'pezzo', 'pezzi')}</h2>
          <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie">
            {s.righe.map((r) => {
              const contenuto = (
                <>
                  <span className="w-10 shrink-0 text-right font-semibold tabular-nums">{r.quantita}×</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.articolo?.nome ?? r.descrizione}</span>
                    <span className="block truncate text-xs text-testo-tenue">
                      {r.articolo ? <span className="font-mono">{r.articolo.codice_interno}</span> : 'Non a catalogo'}
                    </span>
                  </span>
                  {r.articolo && <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />}
                </>
              )
              return (
                <li key={r.id}>
                  {r.articolo ? (
                    <Link to={`/inventario/${r.articolo.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2 active:bg-superficie-2">
                      {contenuto}
                    </Link>
                  ) : (
                    <div className="flex min-h-14 items-center gap-3 px-4 py-2">{contenuto}</div>
                  )}
                </li>
              )
            })}
          </ul>
          {nCatalogo > 0 && (
            <p className="mt-2 px-4 text-[13px] text-testo-tenue">
              {s.lavoro
                ? 'Gli articoli a catalogo sono riservati al lavoro: non si caricano dal magazzino.'
                : 'Gli articoli a catalogo aggiungono pezzi liberi tra ritiro e riconsegna.'}
            </p>
          )}
        </section>

        <section>
          <h2 className="titolo-gruppo">Da chi e per cosa</h2>
          <div className="lista-ios overflow-hidden rounded-2xl bg-superficie">
            <Link to={`/clienti/${s.fornitore.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2 active:bg-superficie-2">
              <Truck className="size-5 shrink-0 text-testo-tenue" />
              <span className="min-w-0 flex-1 truncate font-medium">{s.fornitore.ragione_sociale}</span>
              <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
            </Link>
            {s.fornitore.telefono && (
              <a href={`tel:${s.fornitore.telefono}`} className="flex min-h-14 items-center gap-3 px-4 py-2 text-primario active:bg-superficie-2">
                <Phone className="size-5 shrink-0" />
                <span className="font-medium">{s.fornitore.telefono}</span>
              </a>
            )}
            {s.lavoro ? (
              <Link to={`/lavori/${s.lavoro.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2 active:bg-superficie-2">
                <ClipboardList className="size-5 shrink-0 text-testo-tenue" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    #{s.lavoro.numero} {s.lavoro.nome}
                  </span>
                  <span className="block truncate text-xs text-testo-tenue">
                    {STATI_LAVORO[s.lavoro.stato].etichetta} · {periodoLavoro(s.lavoro)}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
              </Link>
            ) : (
              <p className="flex min-h-14 items-center gap-3 px-4 py-2 text-testo-tenue">
                <ClipboardList className="size-5 shrink-0" />
                Non collegato a un lavoro
              </p>
            )}
          </div>
        </section>

        <Costo key={`${s.id}-${s.costo_eur}`} s={s} />

        {s.note && (
          <Scheda titolo="Note">
            <p className="whitespace-pre-wrap">{s.note}</p>
          </Scheda>
        )}
      </div>
    </>
  )
}
