import { ClipboardList, Mail, MapPin, Pencil, Phone, Plus, UserX } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { Scheda } from '../../components/ui/Scheda'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatEuro, formatNumero } from '../../lib/format'
import { Dettagli } from '../inventario/Dettagli'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useElencoLavori } from '../lavori/dati'
import { RigaLavoro } from '../lavori/RigaLavoro'
import { riepilogoCliente, useDatiStatistiche } from '../statistiche/dati'
import { SubnoleggiFornitore } from '../subnoleggi/SuLavoro'
import { Iniziale, Ruoli } from './Anagrafiche'
import { useAnagrafica } from './dati'

function Contatto({ href, icona, testo }: { href: string; icona: ReactNode; testo: string }) {
  return (
    <a
      href={href}
      target={href.startsWith('http') ? '_blank' : undefined}
      rel="noreferrer"
      className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-2xl bg-superficie text-sm font-semibold text-primario active:bg-superficie-2 [&>svg]:size-5"
    >
      {icona}
      {testo}
    </a>
  )
}

function Numero({ valore, etichetta }: { valore: string; etichetta: string }) {
  return (
    <div className="rounded-xl bg-superficie-2 p-3">
      <p className="text-xl font-bold tabular-nums">{valore}</p>
      <p className="text-sm text-testo-tenue">{etichetta}</p>
    </div>
  )
}

export function SchedaAnagrafica() {
  const { id = '' } = useParams()
  const anagrafica = useAnagrafica(id)
  const lavori = useElencoLavori()
  const statistiche = useDatiStatistiche()
  const a = anagrafica.data

  const modifica = (
    <Link to={`/clienti/${id}/modifica`} aria-label="Modifica" className="flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2">
      <Pencil className="size-6" />
    </Link>
  )

  if (anagrafica.isError && !a) {
    return (
      <>
        <Intestazione titolo="Cliente" indietro />
        <SchermataErrore errore={anagrafica.error} riprova={() => void anagrafica.refetch()} />
      </>
    )
  }
  if (a === null) {
    return (
      <>
        <Intestazione titolo="Cliente" indietro />
        <StatoVuoto icona={<UserX />} titolo="Non trovato" testo="Forse è stato archiviato." />
      </>
    )
  }
  if (!a) {
    return (
      <>
        <Intestazione titolo="Caricamento…" indietro />
        <div className="m-4 h-40 animate-pulse rounded-2xl bg-superficie" />
      </>
    )
  }

  const suoiLavori = (lavori.data ?? []).filter((l) => l.cliente?.id === id)
  const riepilogo = statistiche.data ? riepilogoCliente(statistiche.data, id) : null
  const telefono = a.telefono?.replace(/[^\d+]/g, '')

  return (
    <>
      <Intestazione titolo={a.ragione_sociale} sottotitolo={a.referente ?? undefined} indietro azioni={modifica} />
      <div className="space-y-4 p-4">
        <div className="flex items-center gap-3">
          <Iniziale nome={a.ragione_sociale} />
          <Ruoli a={a} />
        </div>

        {(telefono || a.email || a.indirizzo) && (
          <div className="flex gap-2">
            {telefono && <Contatto href={`tel:${telefono}`} icona={<Phone />} testo="Chiama" />}
            {a.email && <Contatto href={`mailto:${a.email}`} icona={<Mail />} testo="Email" />}
            {a.indirizzo && (
              <Contatto href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.indirizzo)}`} icona={<MapPin />} testo="Mappa" />
            )}
          </div>
        )}

        <Scheda titolo="Dati">
          <Dettagli
            righe={[
              ['Referente', a.referente],
              ['Telefono', a.telefono],
              ['Email', a.email],
              ['Indirizzo', a.indirizzo && <span className="whitespace-pre-line">{a.indirizzo}</span>],
              ['Partita IVA', a.partita_iva],
              ['Codice fiscale', a.codice_fiscale],
              ['Note', a.note && <span className="whitespace-pre-line">{a.note}</span>],
            ]}
          />
          {!a.referente && !a.telefono && !a.email && !a.indirizzo && !a.partita_iva && !a.codice_fiscale && !a.note && (
            <p className="text-testo-tenue">Nessun dato. Aggiungili con la matita «Modifica» in alto.</p>
          )}
        </Scheda>

        {a.is_fornitore && <SubnoleggiFornitore fornitoreId={a.id} />}

        {a.is_cliente && (
          <>
            {riepilogo && riepilogo.lavori > 0 && (
              <Scheda titolo="In numeri">
                <div className="grid grid-cols-2 gap-2">
                  <Numero valore={formatNumero(riepilogo.svolti)} etichetta="lavori fatti o confermati" />
                  <Numero valore={formatEuro(riepilogo.fatturato)} etichetta="preventivi accettati (IVA escl.)" />
                  <Numero
                    valore={riepilogo.accettati + riepilogo.rifiutati > 0 ? `${Math.round((riepilogo.accettati / (riepilogo.accettati + riepilogo.rifiutati)) * 100)}%` : '—'}
                    etichetta={`preventivi accettati (${riepilogo.accettati} su ${riepilogo.accettati + riepilogo.rifiutati})`}
                  />
                  <Numero valore={riepilogo.scontoMedio === null ? '—' : `${formatNumero(Math.round(riepilogo.scontoMedio))}%`} etichetta="sconto medio sul listino" />
                  {riepilogo.costoSub > 0 && (
                    <>
                      <Numero valore={formatEuro(riepilogo.costoSub)} etichetta="spesa in sub-noleggi per i suoi lavori" />
                      <Numero valore={formatEuro(riepilogo.margine)} etichetta="margine (accettato − sub-noleggi)" />
                    </>
                  )}
                </div>
              </Scheda>
            )}

            <section>
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="titolo-gruppo mb-0! px-0!">Lavori · {suoiLavori.length}</h2>
                <Link to={`/lavori/nuovo?cliente=${id}`} className="-my-2 flex min-h-10 items-center gap-1 rounded-full px-2 text-sm font-semibold text-primario">
                  <Plus className="size-4" /> Nuovo lavoro
                </Link>
              </div>
              {suoiLavori.length ? (
                <div className="lista-ios overflow-hidden rounded-2xl bg-superficie">
                  {suoiLavori.slice(0, 30).map((l) => (
                    <RigaLavoro key={l.id} lavoro={l} senzaCliente />
                  ))}
                </div>
              ) : (
                <Scheda>
                  <p className="text-testo-tenue">{lavori.isPending ? 'Caricamento…' : 'Ancora nessun lavoro.'}</p>
                </Scheda>
              )}
              {suoiLavori.length > 30 && (
                <Link
                  to={`/lavori?q=${encodeURIComponent(a.ragione_sociale)}&vista=tutti`}
                  className="mt-2 flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-transparent bg-superficie-2 font-semibold active:brightness-110"
                >
                  <ClipboardList className="size-5" /> Vedi tutti i {suoiLavori.length} lavori
                </Link>
              )}
            </section>
          </>
        )}
      </div>
    </>
  )
}
