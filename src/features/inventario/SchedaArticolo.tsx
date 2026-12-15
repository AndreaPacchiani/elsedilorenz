import { ChevronRight, PackageX, Pencil, Plus, SlidersHorizontal } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatEuro, formatNumero } from '../../lib/format'
import { inVista } from '../../lib/inVista'
import { useOnline } from '../../lib/online'
import { STATI_PEZZO } from '../../lib/stati'
import type { StatoPezzoDb } from '../../types/database'
import { GuastiArticolo } from '../manutenzione/SuMateriale'
import { CodiceQR } from './CodiceQR'
import { Dettagli } from './Dettagli'
import { FotoArticolo } from './FotoArticolo'
import { Noleggi } from './Noleggi'
import { SchermataErrore } from './SchermataErrore'
import { Storico } from './Storico'
import { useAuth } from '../auth/useAuth'
import { messaggioErrore, useAggiungiPezzi, useRettificaQuantita } from './azioni'
import { conteggio, descrizioneArticolo, pezziGuasti, useArticolo, type ArticoloConPezzi } from './dati'

const ORDINE_STATI: StatoPezzoDb[] = ['disponibile', 'fuori', 'manutenzione', 'perso', 'dismesso']

/** Articoli a quantità: correzione dopo un conteggio (resta nello storico) */
function CorreggiQuantita({ articolo, chiudi }: { articolo: ArticoloConPezzi; chiudi: () => void }) {
  const rettifica = useRettificaQuantita(articolo.id)
  const [quantita, setQuantita] = useState(String(articolo.quantita_totale))
  const [nota, setNota] = useState('')

  async function invia(e: FormEvent) {
    e.preventDefault()
    const n = Number(quantita)
    if (!quantita || !Number.isInteger(n) || n < 0) return
    try {
      await rettifica.mutateAsync({ quantita: n, nota: nota.trim() })
      toast.success('Quantità aggiornata')
      chiudi()
    } catch (err) {
      toast.error('Quantità non salvata', { description: messaggioErrore(err) })
    }
  }

  return (
    <form ref={inVista} onSubmit={invia} className="mt-4 space-y-3 rounded-xl bg-superficie-2 p-3">
      <Campo
        etichetta="Quantità corretta"
        inputMode="numeric"
        value={quantita}
        onChange={(e) => setQuantita(e.target.value.replace(/\D/g, ''))}
      />
      <Campo
        etichetta="Motivo (facoltativo)"
        placeholder="es. conteggio di fine anno, 2 cavi buttati"
        value={nota}
        onChange={(e) => setNota(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-2">
        <Pulsante variante="fantasma" onClick={chiudi}>
          Annulla
        </Pulsante>
        <Pulsante type="submit" caricamento={rettifica.isPending} disabled={!quantita}>
          Salva
        </Pulsante>
      </div>
    </form>
  )
}

/** Articoli serializzati: nuovi pezzi con codice automatico */
function AggiungiPezzi({ articolo, chiudi }: { articolo: ArticoloConPezzi; chiudi: () => void }) {
  const aggiungi = useAggiungiPezzi(articolo.id)
  const [quanti, setQuanti] = useState('1')

  async function invia(e: FormEvent) {
    e.preventDefault()
    const n = Number(quanti)
    if (!Number.isInteger(n) || n < 1 || n > 200) return
    try {
      await aggiungi.mutateAsync(n)
      toast.success(n === 1 ? 'Pezzo aggiunto' : `${n} pezzi aggiunti`)
      chiudi()
    } catch (err) {
      toast.error('Pezzi non aggiunti', { description: messaggioErrore(err) })
    }
  }

  const n = Number(quanti)
  return (
    <form ref={inVista} onSubmit={invia} className="mt-4 space-y-3 rounded-xl bg-superficie-2 p-3">
      <Campo
        etichetta="Quanti pezzi aggiungere"
        aiuto="Ogni pezzo riceve il suo codice. Numero di serie e note si aggiungono dalla scheda del pezzo."
        inputMode="numeric"
        value={quanti}
        onChange={(e) => setQuanti(e.target.value.replace(/\D/g, ''))}
        errore={n > 200 ? 'Massimo 200 alla volta' : undefined}
      />
      <div className="grid grid-cols-2 gap-2">
        <Pulsante variante="fantasma" onClick={chiudi}>
          Annulla
        </Pulsante>
        <Pulsante type="submit" caricamento={aggiungi.isPending} disabled={!n || n > 200}>
          Aggiungi
        </Pulsante>
      </div>
    </form>
  )
}

/** Riepilogo in alto: quanti pezzi ci sono in ogni stato, più l'azione per cambiarli */
function Riepilogo({ articolo, admin }: { articolo: ArticoloConPezzi; admin: boolean }) {
  const online = useOnline()
  const [aperto, setAperto] = useState(false)
  const { disponibili, totale } = conteggio(articolo)

  if (articolo.tipo === 'quantita') {
    return (
      <Scheda>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-4xl font-bold tabular-nums">{totale}</p>
            <p className="text-testo-tenue">
              pezzi in inventario
              {pezziGuasti(articolo) > 0 && <span className="text-guasto"> · {pezziGuasti(articolo)} in manutenzione</span>}
            </p>
          </div>
          {!aperto && admin && (
            <Pulsante variante="secondario" className="text-sm" icona={<SlidersHorizontal className="size-4" />} disabled={!online} onClick={() => setAperto(true)}>
              Correggi
            </Pulsante>
          )}
        </div>
        {aperto && <CorreggiQuantita articolo={articolo} chiudi={() => setAperto(false)} />}
      </Scheda>
    )
  }

  const perStato = ORDINE_STATI.map((s) => ({ stato: s, n: articolo.pezzi.filter((p) => p.stato === s).length })).filter(
    (x) => x.n > 0,
  )

  return (
    <Scheda>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-4xl font-bold tabular-nums">
            {disponibili}
            <span className="text-2xl text-testo-tenue">/{totale}</span>
          </p>
          <p className="text-testo-tenue">pezzi disponibili in magazzino</p>
        </div>
        {!aperto && admin && (
          <Pulsante variante="secondario" className="text-sm" icona={<Plus className="size-4" />} disabled={!online} onClick={() => setAperto(true)}>
            Pezzi
          </Pulsante>
        )}
      </div>
      {perStato.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {perStato.map(({ stato, n }) => (
            <BadgeStato key={stato} colore={STATI_PEZZO[stato].colore} etichetta={`${n} ${STATI_PEZZO[stato].etichetta.toLowerCase()}`} />
          ))}
        </div>
      )}
      {aperto && <AggiungiPezzi articolo={articolo} chiudi={() => setAperto(false)} />}
    </Scheda>
  )
}

/** Pulsante "Modifica" in alto a destra */
function LinkModifica({ id }: { id: string }) {
  return (
    <Link
      to={`/inventario/${id}/modifica`}
      aria-label="Modifica articolo"
      className="flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2"
    >
      <Pencil className="size-6" />
    </Link>
  )
}


export function SchedaArticolo() {
  const { id = '' } = useParams()
  const { admin } = useAuth()
  const articolo = useArticolo(id)

  if (articolo.isPending) {
    return (
      <>
        <Intestazione titolo="Articolo" indietro />
        <div className="space-y-4 p-4" role="status" aria-label="Caricamento">
          <div className="h-28 animate-pulse rounded-2xl bg-superficie" />
          <div className="h-56 animate-pulse rounded-2xl bg-superficie" />
        </div>
      </>
    )
  }

  if (articolo.isError && !articolo.data) {
    return (
      <>
        <Intestazione titolo="Articolo" indietro />
        <SchermataErrore errore={articolo.error} riprova={() => void articolo.refetch()} />
      </>
    )
  }

  const a = articolo.data
  if (!a) {
    return (
      <>
        <Intestazione titolo="Articolo" indietro />
        <StatoVuoto icona={<PackageX />} titolo="Articolo non trovato" testo="Potrebbe essere stato eliminato." />
      </>
    )
  }

  return (
    <>
      <Intestazione titolo={a.nome} sottotitolo={a.codice_interno} indietro azioni={admin ? <LinkModifica id={a.id} /> : undefined} />
      <div className="space-y-4 p-4">
        <FotoArticolo articolo={a} modificabile={admin} />
        <Riepilogo articolo={a} admin={admin} />

        <GuastiArticolo articolo={a} />

        <Scheda titolo="Dettagli">
          <Dettagli
            righe={[
              ['Categoria', a.categoria.nome],
              ['Marca e modello', descrizioneArticolo(a)],
              ['Codice', <span key="codice" className="font-mono">{a.codice_interno}</span>],
              ['Ubicazione', a.ubicazione?.nome],
              ['Peso', a.peso_kg !== null ? `${formatNumero(a.peso_kg)} kg` : null],
              ['Valore unitario', a.valore_eur !== null ? formatEuro(a.valore_eur) : null],
              ['Noleggio al giorno', a.prezzo_giorno_eur !== null ? formatEuro(a.prezzo_giorno_eur) : null],
              ['Gestione', a.tipo === 'serializzato' ? 'Pezzo per pezzo' : 'A quantità'],
            ]}
          />
          {a.note && <p className="mt-3 rounded-xl bg-superficie-2 p-3 text-sm">{a.note}</p>}
        </Scheda>

        {a.tipo === 'serializzato' && (
          <section>
            <h2 className="titolo-gruppo">
              Pezzi · {a.pezzi.length}
            </h2>
            {a.pezzi.length === 0 ? (
              <Scheda>
                <p className="text-testo-tenue">Nessun pezzo inserito.</p>
              </Scheda>
            ) : (
              <div className="lista-ios overflow-hidden rounded-2xl bg-superficie">
                {a.pezzi.map((p) => (
                  <Link
                    key={p.id}
                    to={`/inventario/pezzo/${p.id}`}
                    className="flex min-h-16 items-center gap-3 px-4 py-2 active:bg-superficie-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono font-semibold">{p.codice}</p>
                      <p className="truncate text-sm text-testo-tenue">
                        {p.numero_serie ? `S/N ${p.numero_serie}` : 'Senza numero di serie'}
                        {p.note ? ` · ${p.note}` : ''}
                      </p>
                    </div>
                    <BadgeStato colore={STATI_PEZZO[p.stato].colore} etichetta={STATI_PEZZO[p.stato].etichetta} />
                    <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {a.tipo === 'quantita' && <CodiceQR codice={a.codice_interno} descrizione={a.nome} />}

        <Noleggi articoloId={a.id} />

        <Storico tipo="articolo" id={a.id} mostraPezzo={a.tipo === 'serializzato'} />
      </div>
    </>
  )
}
