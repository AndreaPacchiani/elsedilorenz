import { CircleCheck, Phone, Plus, TriangleAlert, Truck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AreaTesto } from '../../components/ui/AreaTesto'
import { Foglio } from '../../components/ui/Foglio'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { Selezione } from '../../components/ui/Selezione'
import { formatData } from '../../lib/format'
import { useOnline } from '../../lib/online'
import type { Furgone, Lavoro } from '../../types/database'
import { useAuth } from '../auth/useAuth'
import { telefonoLink, useAssegnazioni, useProfili, type LavoroBreve } from '../dipendenti/dati'
import { messaggioErrore } from '../inventario/azioni'
import {
  furgoneOccupato,
  scadenzeFurgone,
  testoScadenza,
  TIPI_SCADENZA,
  useFurgoni,
  useRimuoviUsoFurgone,
  useSalvaUsoFurgone,
  useUsiFurgoni,
  type UsoFurgone,
} from './dati'

type LavoroFurgoni = Pick<Lavoro, 'id' | 'stato' | 'data_uscita' | 'data_rientro_prevista'>

function testoOccupato(lavori: LavoroBreve[]): string {
  return lavori.map((l) => `#${l.numero} ${l.nome} (${formatData(l.data_uscita)})`).join(', ')
}

/**
 * Scadenze già passate o che cadono prima del rientro del lavoro (solo per
 * i lavori ancora da fare: su quelli finiti non servono)
 */
function scadenzeNelLavoro(f: Furgone, lavoro: LavoroFurgoni): string[] {
  if (lavoro.stato === 'rientrato' || lavoro.stato === 'chiuso' || lavoro.stato === 'annullato') return []
  const rientro = new Date(lavoro.data_rientro_prevista)
  return scadenzeFurgone(f)
    .filter((s) => s.giorni < 0 || new Date(`${s.data}T00:00:00`) <= rientro)
    .map((s) => `${TIPI_SCADENZA[s.tipo]} ${testoScadenza(s)}`)
}

/** Furgoni del lavoro, con l'autista. Il dipendente li vede soltanto */
export function FurgoniLavoro({ lavoro }: { lavoro: LavoroFurgoni }) {
  const { admin } = useAuth()
  const online = useOnline()
  const usi = useUsiFurgoni()
  const furgoni = useFurgoni()
  const [foglio, setFoglio] = useState<{ uso?: UsoFurgone } | null>(null)

  const sulLavoro = (usi.data ?? []).filter((u) => u.lavoro_id === lavoro.id)
  const perId = new Map((furgoni.data ?? []).map((f) => [f.id, f]))
  if (!admin && !usi.isPending && sulLavoro.length === 0) return null

  return (
    <Scheda titolo={`Furgoni${sulLavoro.length ? ` · ${sulLavoro.length}` : ''}`}>
      {usi.isPending ? (
        <div className="h-12 animate-pulse rounded-xl bg-superficie-2" />
      ) : sulLavoro.length === 0 ? (
        <p className="mb-3 text-testo-tenue">Nessun furgone assegnato.</p>
      ) : (
        <ul className={`-mx-4 lista-ios border-y border-bordo ${admin ? 'mb-3' : ''}`}>
          {sulLavoro.map((u) => {
            const f = perId.get(u.furgone_id)
            const occupato = admin ? furgoneOccupato(usi.data ?? [], u.furgone_id, lavoro) : []
            const scadenze = admin && f ? scadenzeNelLavoro(f, lavoro) : []
            const tel = telefonoLink(u.autista?.telefono)
            const contenuto = (
              <>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-fuori/12 text-fuori">
                  <Truck className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {u.furgone.nome}
                    {u.furgone.targa && <span className="font-mono text-sm font-normal text-testo-tenue"> · {u.furgone.targa}</span>}
                  </span>
                  <span className="block truncate text-sm text-testo-tenue">
                    {u.autista ? `Guida ${u.autista.nome}` : 'Autista da decidere'}
                    {u.note && ` · ${u.note}`}
                  </span>
                  {occupato.length > 0 && (
                    <span className="mt-0.5 flex items-start gap-1 text-sm text-fuori">
                      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> Anche su {testoOccupato(occupato)}
                    </span>
                  )}
                  {scadenze.map((s) => (
                    <span key={s} className="mt-0.5 flex items-start gap-1 text-sm text-guasto">
                      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> {s}
                    </span>
                  ))}
                </span>
              </>
            )
            return (
              <li key={u.id} className="flex items-center">
                {admin ? (
                  <button type="button" onClick={() => setFoglio({ uso: u })} className="flex min-h-14 flex-1 items-center gap-3 px-4 py-2 text-left active:bg-superficie-2">
                    {contenuto}
                  </button>
                ) : (
                  <div className="flex min-h-14 flex-1 items-center gap-3 px-4 py-2">{contenuto}</div>
                )}
                {!admin && tel && (
                  <a href={tel} aria-label={`Chiama ${u.autista?.nome}`} className="mr-2 flex size-11 items-center justify-center rounded-full text-primario active:bg-superficie-2">
                    <Phone className="size-5" />
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {admin && (
        <Pulsante variante="secondario" pieno icona={<Plus className="size-5" />} disabled={!online || usi.isPending || furgoni.isPending} onClick={() => setFoglio({})}>
          Aggiungi furgone
        </Pulsante>
      )}
      {foglio && <FoglioFurgone lavoro={lavoro} uso={foglio.uso} usi={usi.data ?? []} furgoni={furgoni.data ?? []} chiudi={() => setFoglio(null)} />}
    </Scheda>
  )
}

function FoglioFurgone({
  lavoro,
  uso,
  usi,
  furgoni,
  chiudi,
}: {
  lavoro: LavoroFurgoni
  uso?: UsoFurgone
  usi: UsoFurgone[]
  furgoni: Furgone[]
  chiudi: () => void
}) {
  const online = useOnline()
  const salva = useSalvaUsoFurgone()
  const rimuovi = useRimuoviUsoFurgone()
  const profili = useProfili()
  const assegnazioni = useAssegnazioni()
  const [furgone, setFurgone] = useState(uso?.furgone_id ?? '')
  const [autista, setAutista] = useState(uso?.autista_id ?? '')
  const [note, setNote] = useState(uso?.note ?? '')

  const giaSul = new Set(usi.filter((u) => u.lavoro_id === lavoro.id).map((u) => u.furgone_id))
  const scegliibili = furgoni.filter((f) => !f.archiviato_at && !giaSul.has(f.id))
  // In cima chi è nella squadra del lavoro
  const inSquadra = new Set((assegnazioni.data ?? []).filter((a) => a.lavoro_id === lavoro.id).map((a) => a.profilo_id))
  const persone = (profili.data ?? []).filter((p) => p.attivo || p.id === uso?.autista_id)
  const squadra = persone.filter((p) => inSquadra.has(p.id))
  const altri = persone.filter((p) => !inSquadra.has(p.id))

  function conferma(esci: () => void) {
    if (!furgone) return
    salva.mutate(
      { id: uso?.id, lavoro_id: lavoro.id, furgone_id: furgone, autista_id: autista || null, note: note.trim() || null },
      {
        onSuccess: () => {
          toast.success(uso ? 'Furgone aggiornato' : 'Furgone aggiunto al lavoro')
          esci()
        },
        onError: (e) => toast.error(messaggioErrore(e)),
      },
    )
  }

  function togli(esci: () => void) {
    if (!uso || !window.confirm(`Togliere ${uso.furgone.nome} dal lavoro?`)) return
    rimuovi.mutate(uso.id, {
      onSuccess: () => {
        toast.success('Furgone tolto')
        esci()
      },
      onError: (e) => toast.error(messaggioErrore(e)),
    })
  }

  return (
    <Foglio etichetta={uso ? 'Furgone del lavoro' : 'Aggiungi furgone'} chiudi={chiudi}>
      {(esci) => (
        <form
          className="space-y-4 px-5 pb-5"
          onSubmit={(e) => {
            e.preventDefault()
            conferma(esci)
          }}
        >
          <h2 className="text-xl font-bold">{uso ? uso.furgone.nome : 'Quale furgone?'}</h2>

          {!uso &&
            (scegliibili.length === 0 ? (
              <p className="text-testo-tenue">
                {furgoni.length === 0 ? 'Non hai ancora inserito furgoni.' : 'Sono già tutti sul lavoro.'}{' '}
                <Link to="/furgoni/nuovo" className="font-semibold text-primario">
                  Aggiungi un furgone
                </Link>
              </p>
            ) : (
              <ul className="-mx-5 max-h-[34dvh] overflow-y-auto lista-ios border-y border-bordo" role="radiogroup" aria-label="Furgone">
                {scegliibili.map((f) => {
                  const occupato = furgoneOccupato(usi, f.id, lavoro)
                  const scadenze = scadenzeNelLavoro(f, lavoro)
                  const scelto = furgone === f.id
                  return (
                    <li key={f.id}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={scelto}
                        onClick={() => setFurgone(f.id)}
                        className={`flex min-h-14 w-full items-center gap-3 px-5 py-2 text-left ${scelto ? 'bg-primario/10' : 'active:bg-superficie-2'}`}
                      >
                        <Truck className="size-6 shrink-0 text-testo-tenue" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">
                            {f.nome}
                            {f.targa && <span className="font-mono text-sm font-normal text-testo-tenue"> · {f.targa}</span>}
                          </span>
                          {occupato.length > 0 ? (
                            <span className="block text-sm text-fuori">Occupato: {testoOccupato(occupato)}</span>
                          ) : (
                            <span className="block text-sm text-testo-tenue">Libero in queste date</span>
                          )}
                          {scadenze.map((s) => (
                            <span key={s} className="block text-sm text-guasto">
                              {s}
                            </span>
                          ))}
                        </span>
                        {scelto && <CircleCheck className="size-6 shrink-0 text-primario" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            ))}

          {(furgone || uso) && (
            <>
              <Selezione etichetta="Autista" value={autista} onChange={(e) => setAutista(e.target.value)}>
                <option value="">Da decidere</option>
                {squadra.length > 0 && (
                  <optgroup label="Nella squadra">
                    {squadra.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                  </optgroup>
                )}
                {altri.length > 0 && (
                  <optgroup label={squadra.length ? 'Altri' : 'Persone'}>
                    {altri.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                  </optgroup>
                )}
              </Selezione>
              {autista && !inSquadra.has(autista) && (
                <p className="-mt-2 ml-1 text-sm text-fuori">Non è nella squadra: aggiungilo, così vede il lavoro.</p>
              )}
              <AreaTesto etichetta="Note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="es. carica le americane per prime" />
            </>
          )}

          <Pulsante type="submit" pieno grande caricamento={salva.isPending} disabled={!online || !furgone}>
            {uso ? 'Salva' : 'Aggiungi al lavoro'}
          </Pulsante>
          {uso && (
            <Pulsante variante="pericolo" pieno caricamento={rimuovi.isPending} disabled={!online} onClick={() => togli(esci)}>
              Togli dal lavoro
            </Pulsante>
          )}
        </form>
      )}
    </Foglio>
  )
}
