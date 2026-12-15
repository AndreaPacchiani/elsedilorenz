import { FileDown, FileX, Minus, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { AreaTesto } from '../../components/ui/AreaTesto'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { Selezione } from '../../components/ui/Selezione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatData, formatEuro, formatNumero } from '../../lib/format'
import { conMouse } from '../../lib/mouse'
import { centesimi, leggiNumero, testoNumero } from '../../lib/numeri'
import { useOnline } from '../../lib/online'
import { STATI_PREVENTIVO, type StatoPreventivo } from '../../lib/stati'
import { useConfermaUscita } from '../../lib/useConfermaUscita'
import { useAnagrafiche } from '../anagrafiche/dati'
import { messaggioErrore } from '../inventario/azioni'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useCambiaStatoLavoro, useLavoro } from '../lavori/dati'
import { descriviConflitti, useConflittiLavoro } from '../lavori/disponibilita'
import { riepilogoCliente, scontoMedio, useDatiStatistiche } from '../statistiche/dati'
import { calcolaTotali, coefficientePer, importoRiga, numeroPreventivo } from './calcolo'
import {
  righeDaLavoro,
  useEliminaPreventivo,
  useImpostazioni,
  usePreventivo,
  useSalvaPreventivo,
  type PreventivoCompleto,
} from './dati'

/** Riga nell'editor: i numeri restano testo finché si scrive (virgola italiana) */
type RigaEditor = {
  chiave: string
  id?: string
  articolo_id: string | null
  descrizione: string
  quantita: number
  prezzo: string
}

const STATI: StatoPreventivo[] = ['bozza', 'inviato', 'accettato', 'rifiutato']

function aRigheEditor(p: PreventivoCompleto): RigaEditor[] {
  return p.righe.map((r) => ({
    chiave: r.id,
    id: r.id,
    articolo_id: r.articolo_id,
    descrizione: r.descrizione,
    quantita: r.quantita,
    prezzo: testoNumero(r.prezzo_giorno),
  }))
}

/** Numero valido e non negativo, altrimenti 0 */
function n0(testo: string): number {
  const v = leggiNumero(testo)
  return v === null || Number.isNaN(v) || v < 0 ? 0 : v
}

function RigaTotale({ etichetta, valore, forte = false, tenue = false }: { etichetta: ReactNode; valore: string; forte?: boolean; tenue?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1 ${forte ? 'text-lg font-bold' : ''} ${tenue ? 'text-testo-tenue' : ''}`}>
      <span>{etichetta}</span>
      <span className="tabular-nums">{valore}</span>
    </div>
  )
}

function Pillola({ children, onClick, attiva = false }: { children: ReactNode; onClick: () => void; attiva?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'h-9 shrink-0 rounded-full border px-3 text-sm font-semibold transition',
        attiva ? 'border-primario-pieno bg-primario-pieno text-su-primario' : 'border-bordo bg-superficie-2 text-testo active:brightness-110',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

function Editor({ preventivo: p }: { preventivo: PreventivoCompleto }) {
  const naviga = useNavigate()
  const online = useOnline()
  const impostazioni = useImpostazioni()
  const anagrafiche = useAnagrafiche()
  const statistiche = useDatiStatistiche()
  const lavoro = useLavoro(p.lavoro_id)
  const { rossi } = useConflittiLavoro(lavoro.data)
  const salva = useSalvaPreventivo(p.id)
  const elimina = useEliminaPreventivo(p.id)
  const cambiaStatoLavoro = useCambiaStatoLavoro(p.lavoro_id)

  const [stato, setStato] = useState(p.stato)
  const [clienteId, setClienteId] = useState(p.cliente_id ?? '')
  const [validoFino, setValidoFino] = useState(p.valido_fino ?? '')
  const [giorni, setGiorni] = useState(p.giorni)
  const [coeff, setCoeff] = useState(testoNumero(p.coefficiente))
  const [righe, setRighe] = useState(() => aRigheEditor(p))
  const [sconto, setSconto] = useState(p.sconto_percentuale ? testoNumero(p.sconto_percentuale) : '')
  const [prezzoFinale, setPrezzoFinale] = useState(testoNumero(p.prezzo_finale))
  const [iva, setIva] = useState(testoNumero(p.iva_percentuale))
  const [note, setNote] = useState(p.note ?? '')
  const [condizioni, setCondizioni] = useState(p.condizioni ?? '')

  const regole = impostazioni.data ?? undefined
  const coeffTabella = coefficientePer(giorni, regole)
  const coefficiente = n0(coeff) || 1
  const valorePrezzoFinale = leggiNumero(prezzoFinale)
  const prezzoFinaleValido = valorePrezzoFinale !== null && !Number.isNaN(valorePrezzoFinale) && valorePrezzoFinale >= 0

  const dati = {
    cliente_id: clienteId || null,
    valido_fino: validoFino || null,
    giorni,
    coefficiente,
    sconto_percentuale: Math.min(100, n0(sconto)),
    prezzo_finale: prezzoFinaleValido ? centesimi(valorePrezzoFinale) : null,
    iva_percentuale: Math.min(100, n0(iva)),
    stato,
    note: note.trim() || null,
    condizioni: condizioni.trim() || null,
  }
  const righeDaSalvare = righe.map((r, ordine) => ({
    id: r.id,
    articolo_id: r.articolo_id,
    descrizione: r.descrizione.trim() || 'Materiale',
    quantita: Math.max(1, r.quantita),
    prezzo_giorno: centesimi(n0(r.prezzo)),
    ordine,
  }))
  const totali = calcolaTotali({ ...dati, righe: righeDaSalvare })

  const iniziale = useMemo(
    () =>
      JSON.stringify({
        d: [p.cliente_id, p.valido_fino, p.giorni, p.coefficiente, p.sconto_percentuale, p.prezzo_finale, p.iva_percentuale, p.stato, p.note, p.condizioni],
        r: p.righe.map((r) => [r.id, r.descrizione, r.quantita, r.prezzo_giorno]),
      }),
    [p],
  )
  const attuale = JSON.stringify({
    d: [dati.cliente_id, dati.valido_fino, dati.giorni, dati.coefficiente, dati.sconto_percentuale, dati.prezzo_finale, dati.iva_percentuale, dati.stato, dati.note, dati.condizioni],
    r: righeDaSalvare.map((r) => [r.id, r.descrizione, r.quantita, r.prezzo_giorno]),
  })
  const modificato = attuale !== iniziale
  const { consenti } = useConfermaUscita(modificato)

  // Suggerimenti dallo storico: quanto sconto accetta di solito questo cliente
  const storico = useMemo(() => {
    if (!statistiche.data) return null
    const accettati = statistiche.data.preventivi.filter((x) => x.stato === 'accettato' && x.id !== p.id)
    return {
      tutti: scontoMedio(accettati),
      nTutti: accettati.length,
      cliente: clienteId ? riepilogoCliente({ ...statistiche.data, preventivi: statistiche.data.preventivi.filter((x) => x.id !== p.id) }, clienteId) : null,
    }
  }, [statistiche.data, clienteId, p.id])
  const nomeCliente = anagrafiche.data?.find((a) => a.id === clienteId)?.ragione_sociale

  function cambiaGiorni(g: number) {
    const nuovi = Math.max(1, Math.min(365, g))
    // se il coefficiente era quello della tabella, segue i giorni
    if (Math.abs(coefficiente - coeffTabella) < 0.001) setCoeff(testoNumero(coefficientePer(nuovi, regole)))
    setGiorni(nuovi)
  }

  function cambiaRiga(chiave: string, modifiche: Partial<RigaEditor>) {
    setRighe((rr) => rr.map((r) => (r.chiave === chiave ? { ...r, ...modifiche } : r)))
  }

  /** Rimette le righe in linea con il materiale attuale del lavoro, tenendo i prezzi già sistemati */
  function riallinea() {
    if (!lavoro.data || lavoro.data.parziale) return
    const dalLavoro = righeDaLavoro(lavoro.data.righe)
    const perArticolo = new Map(righe.filter((r) => r.articolo_id).map((r) => [r.articolo_id!, r]))
    let nuove = 0
    let cambiate = 0
    const risultato: RigaEditor[] = dalLavoro.map((d) => {
      const esistente = perArticolo.get(d.articolo_id!)
      if (esistente) {
        if (esistente.quantita !== d.quantita) cambiate++
        return { ...esistente, quantita: d.quantita }
      }
      nuove++
      return { chiave: crypto.randomUUID(), articolo_id: d.articolo_id, descrizione: d.descrizione, quantita: d.quantita, prezzo: testoNumero(d.prezzo_giorno) }
    })
    const tolte = righe.length - (risultato.length - nuove)
    setRighe(risultato)
    toast.success(
      nuove || cambiate || tolte ? `Righe aggiornate: ${nuove} nuove, ${cambiate} quantità cambiate, ${tolte} tolte` : 'Già allineato al materiale del lavoro',
    )
  }

  async function confermaLavoroSeServe() {
    if (stato !== 'accettato' || p.stato === 'accettato' || p.lavoro.stato !== 'opzione') return
    const avviso = rossi.length ? `\n\nAttenzione, nelle date questo materiale non basta:\n${descriviConflitti(rossi)}` : ''
    if (!window.confirm(`Preventivo accettato: confermo anche il lavoro (ora è un'opzione)?${avviso}`)) return
    try {
      await cambiaStatoLavoro.mutateAsync('confermato')
      toast.success('Lavoro confermato')
    } catch (e) {
      toast.error(`Lavoro non confermato: ${messaggioErrore(e)}`)
    }
  }

  // mutateAsync: dopo il salvataggio l'editor riparte dai dati nuovi (si rimonta),
  // e le promesse arrivano comunque in fondo
  async function salvaTutto(poi?: () => void) {
    if (prezzoFinale.trim() && !prezzoFinaleValido) {
      toast.error('Il prezzo finale non è un numero valido')
      return
    }
    try {
      await salva.mutateAsync({ dati, righe: righeDaSalvare, righeIniziali: p.righe })
    } catch (e) {
      toast.error(`Non salvato: ${messaggioErrore(e)}`)
      return
    }
    consenti()
    toast.success('Preventivo salvato')
    await confermaLavoroSeServe()
    poi?.()
  }

  function apriPdf() {
    if (modificato) void salvaTutto(() => naviga(`/preventivi/${p.id}/stampa`))
    else naviga(`/preventivi/${p.id}/stampa`)
  }

  async function confermaEliminazione() {
    if (!window.confirm(`Eliminare il preventivo N. ${numeroPreventivo(p)}? Non si può annullare.`)) return
    consenti()
    try {
      await elimina.mutateAsync()
    } catch (e) {
      toast.error(`Non eliminato: ${messaggioErrore(e)}`)
      return
    }
    toast.success('Preventivo eliminato')
    naviga(`/lavori/${p.lavoro_id}`, { replace: true })
  }

  /** Il TUO prezzo: arrotondamenti veloci dello scontato */
  const arrotondamenti = [...new Set([50, 100].map((passo) => Math.floor(totali.scontato / passo) * passo))].filter(
    (v) => v > 0 && v < totali.scontato,
  )
  const clienteSconto = storico?.cliente?.scontoMedio ?? null

  return (
    <div className="space-y-4 p-4 pb-8">
      <Scheda titolo="Stato">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Stato del preventivo">
          {STATI.map((s) => {
            const info = STATI_PREVENTIVO[s]
            const attivo = stato === s
            return (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={attivo}
                onClick={() => setStato(s)}
                className={[
                  'flex min-h-12 items-center justify-center gap-2 rounded-xl border font-semibold transition',
                  attivo ? 'border-current bg-current/10' : 'border-bordo bg-superficie-2 text-testo-tenue',
                ].join(' ')}
                style={attivo ? { color: `var(--c-${info.colore})` } : undefined}
              >
                <span className="size-2 rounded-full bg-current" aria-hidden />
                {info.etichetta}
              </button>
            )
          })}
        </div>
      </Scheda>

      <Scheda titolo="Per chi" className="space-y-4">
        <Selezione etichetta="Cliente (intestatario)" value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
          <option value="">Nessuno</option>
          {(anagrafiche.data ?? [])
            .filter((a) => a.is_cliente || a.id === clienteId)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.ragione_sociale}
              </option>
            ))}
        </Selezione>
        <div className="grid grid-cols-2 gap-3">
          <Campo etichetta="Data" value={formatData(p.data)} readOnly disabled />
          <Campo etichetta="Valido fino al" type="date" value={validoFino} onChange={(e) => setValidoFino(e.target.value)} />
        </div>
        <p className="text-sm text-testo-tenue">
          Lavoro:{' '}
          <Link to={`/lavori/${p.lavoro_id}`} className="font-semibold text-primario">
            #{p.lavoro.numero} {p.lavoro.nome}
          </Link>
        </p>
      </Scheda>

      <Scheda titolo="Durata">
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <p className="mb-1.5 text-sm font-medium text-testo-tenue">Giorni</p>
            <div className="flex h-13 items-center justify-between rounded-xl border border-transparent bg-superficie-2">
              <button type="button" onClick={() => cambiaGiorni(giorni - 1)} aria-label="Un giorno in meno" className="flex size-12 items-center justify-center text-primario">
                <Minus className="size-5" />
              </button>
              <span className="text-lg font-bold tabular-nums">{giorni}</span>
              <button type="button" onClick={() => cambiaGiorni(giorni + 1)} aria-label="Un giorno in più" className="flex size-12 items-center justify-center text-primario">
                <Plus className="size-5" />
              </button>
            </div>
          </div>
          <Campo etichetta="Coefficiente" inputMode="decimal" className="flex-1" value={coeff} onChange={(e) => setCoeff(e.target.value)} />
        </div>
        <p className="mt-2 text-sm text-testo-tenue">
          {giorni} {giorni === 1 ? 'giorno' : 'giorni'} si pagano come {formatNumero(coefficiente)} {coefficiente === 1 ? 'giorno' : 'giorni'}.
          {Math.abs(coefficiente - coeffTabella) >= 0.001 && (
            <>
              {' '}
              Da tabella: {formatNumero(coeffTabella)} ·{' '}
              <button type="button" className="font-semibold text-primario" onClick={() => setCoeff(testoNumero(coeffTabella))}>
                usa questo
              </button>
            </>
          )}
        </p>
      </Scheda>

      <Scheda
        titolo={`Materiale · ${righe.length} righe`}
        azione={
          <button type="button" onClick={riallinea} disabled={!lavoro.data || lavoro.data.parziale} className="-my-2 flex min-h-10 items-center gap-1 rounded-full px-2 text-sm font-semibold text-primario disabled:opacity-40">
            <RefreshCw className="size-4" /> Dal lavoro
          </button>
        }
      >
        {righe.length === 0 ? (
          <p className="text-testo-tenue">{conMouse('Nessuna riga. Tocca “Dal lavoro” per riprendere il materiale.')}</p>
        ) : (
          <ul className="-mx-4 lista-ios border-y border-bordo">
            {righe.map((r) => {
              const importo = importoRiga({ quantita: r.quantita, prezzo_giorno: n0(r.prezzo) }, coefficiente)
              return (
                <li key={r.chiave} className="space-y-2 px-4 py-3">
                  <div className="flex items-start gap-2">
                    <textarea
                      aria-label="Descrizione"
                      rows={1}
                      value={r.descrizione}
                      onChange={(e) => cambiaRiga(r.chiave, { descrizione: e.target.value })}
                      className="field-sizing-content min-h-10 flex-1 resize-none rounded-lg border border-transparent bg-transparent px-2 py-1.5 font-medium outline-none focus:border-primario focus:bg-superficie-2"
                    />
                    <button
                      type="button"
                      aria-label="Togli riga"
                      onClick={() => setRighe((rr) => rr.filter((x) => x.chiave !== r.chiave))}
                      className="flex size-10 shrink-0 items-center justify-center rounded-full text-testo-tenue active:bg-superficie-2"
                    >
                      <X className="size-5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 pl-2">
                    <div className="flex h-11 items-center rounded-lg border border-transparent bg-superficie-2">
                      <button type="button" aria-label="Uno in meno" onClick={() => cambiaRiga(r.chiave, { quantita: Math.max(1, r.quantita - 1) })} className="flex size-10 items-center justify-center text-primario">
                        <Minus className="size-4" />
                      </button>
                      <input
                        inputMode="numeric"
                        aria-label="Quantità"
                        value={r.quantita}
                        onChange={(e) => cambiaRiga(r.chiave, { quantita: Math.max(1, Number(e.target.value.replace(/\D/g, '').slice(0, 4)) || 1) })}
                        onFocus={(e) => e.target.select()}
                        className="w-10 bg-transparent text-center font-bold tabular-nums outline-none"
                      />
                      <button type="button" aria-label="Uno in più" onClick={() => cambiaRiga(r.chiave, { quantita: r.quantita + 1 })} className="flex size-10 items-center justify-center text-primario">
                        <Plus className="size-4" />
                      </button>
                    </div>
                    <span className="text-testo-tenue">×</span>
                    <label className="flex h-11 w-28 items-center rounded-lg border border-transparent bg-superficie-2 px-2 focus-within:border-primario">
                      <input
                        inputMode="decimal"
                        aria-label="Prezzo al giorno"
                        value={r.prezzo}
                        onChange={(e) => cambiaRiga(r.chiave, { prezzo: e.target.value })}
                        onFocus={(e) => e.target.select()}
                        className="w-full min-w-0 bg-transparent text-right tabular-nums outline-none"
                      />
                      <span className="pl-1 text-sm text-testo-tenue">€/g</span>
                    </label>
                    <span className="ml-auto text-right font-semibold tabular-nums">{formatEuro(importo)}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Scheda>

      <Scheda titolo="Prezzo">
        <RigaTotale etichetta={`Listino (${formatNumero(coefficiente)} × prezzo al giorno)`} valore={formatEuro(totali.listino)} />

        <div className="mt-3 grid grid-cols-2 gap-3">
          <Campo
            etichetta="Sconto %"
            inputMode="decimal"
            placeholder="0"
            value={sconto}
            onChange={(e) => setSconto(e.target.value)}
            disabled={totali.prezzoManuale}
            aiuto={totali.prezzoManuale ? 'Vale il tuo prezzo' : undefined}
          />
          <Campo
            etichetta="Il mio prezzo finale €"
            inputMode="decimal"
            placeholder={formatNumero(totali.scontato)}
            value={prezzoFinale}
            onChange={(e) => setPrezzoFinale(e.target.value)}
            errore={prezzoFinale.trim() && !prezzoFinaleValido ? 'Numero non valido' : undefined}
            aiuto="IVA esclusa. Vuoto = calcolato"
          />
        </div>

        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {arrotondamenti.map((v) => (
            <Pillola key={v} onClick={() => setPrezzoFinale(testoNumero(v))} attiva={dati.prezzo_finale === v}>
              {formatEuro(v)}
            </Pillola>
          ))}
          {totali.prezzoManuale && <Pillola onClick={() => setPrezzoFinale('')}>Togli il mio prezzo</Pillola>}
        </div>

        {storico && (clienteSconto !== null || storico.tutti !== null) && (
          <div className="mt-3 rounded-xl bg-primario/10 p-3 text-sm">
            <p className="font-semibold">Dallo storico dei preventivi accettati</p>
            {clienteSconto !== null && (
              <p className="mt-1 flex items-center justify-between gap-2">
                <span>
                  {nomeCliente ?? 'Questo cliente'}: sconto medio <b>{formatNumero(Math.round(clienteSconto))}%</b>
                  <span className="text-testo-tenue"> ({storico.cliente?.accettati} accettati)</span>
                </span>
                <Pillola onClick={() => { setPrezzoFinale(''); setSconto(testoNumero(Math.round(clienteSconto))) }}>Usa</Pillola>
              </p>
            )}
            {storico.tutti !== null && (
              <p className="mt-1 flex items-center justify-between gap-2">
                <span>
                  Tutti i clienti: <b>{formatNumero(Math.round(storico.tutti))}%</b>
                  <span className="text-testo-tenue"> ({storico.nTutti} accettati)</span>
                </span>
                <Pillola onClick={() => { setPrezzoFinale(''); setSconto(testoNumero(Math.round(storico.tutti!))) }}>Usa</Pillola>
              </p>
            )}
          </div>
        )}

        <div className="mt-4 border-t border-bordo pt-3">
          {totali.sconto !== 0 && (
            <RigaTotale
              tenue
              etichetta={totali.prezzoManuale ? 'Sconto (il tuo prezzo)' : `Sconto ${formatNumero(dati.sconto_percentuale)}%`}
              valore={`${totali.sconto > 0 ? '−' : '+'}${formatEuro(Math.abs(totali.sconto))}`}
            />
          )}
          <RigaTotale etichetta="Imponibile" valore={formatEuro(totali.imponibile)} />
          <div className="flex items-center justify-between gap-3 py-1">
            <label className="flex items-center gap-2">
              IVA
              <input
                inputMode="decimal"
                aria-label="IVA %"
                value={iva}
                onChange={(e) => setIva(e.target.value)}
                className="h-9 w-14 rounded-lg border border-transparent bg-superficie-2 text-center tabular-nums outline-none focus:border-primario"
              />
              %
            </label>
            <span className="tabular-nums">{formatEuro(totali.iva)}</span>
          </div>
          <RigaTotale forte etichetta="Totale" valore={formatEuro(totali.totale)} />
          {totali.listino > 0 && totali.sconto !== 0 && (
            <p className="text-right text-sm text-testo-tenue">
              {totali.sconto > 0 ? 'Sconto' : 'Ricarico'} effettivo sul listino: {formatNumero(Math.abs(Math.round(totali.scontoEffettivo * 10) / 10))}%
            </p>
          )}
        </div>
      </Scheda>

      <Scheda titolo="Testi nel documento" className="space-y-4">
        <AreaTesto etichetta="Note per il cliente" placeholder="es. Montaggio il giorno prima dalle 15" value={note} onChange={(e) => setNote(e.target.value)} />
        <AreaTesto etichetta="Condizioni" rows={4} value={condizioni} onChange={(e) => setCondizioni(e.target.value)} aiuto="Quelle predefinite si cambiano in Altro → Dati azienda" />
      </Scheda>

      <div className="space-y-3">
        <Pulsante grande pieno caricamento={salva.isPending} disabled={!online || !modificato} onClick={() => void salvaTutto()}>
          {!online ? 'Serve la connessione per salvare' : modificato ? 'Salva preventivo' : 'Salvato'}
        </Pulsante>
        <Pulsante variante="secondario" grande pieno icona={<FileDown className="size-5" />} disabled={salva.isPending || (modificato && !online)} onClick={apriPdf}>
          {modificato ? 'Salva e apri il PDF' : 'Apri il PDF'}
        </Pulsante>
        <Pulsante variante="pericolo" pieno icona={<Trash2 className="size-5" />} caricamento={elimina.isPending} disabled={!online} onClick={() => void confermaEliminazione()}>
          Elimina preventivo
        </Pulsante>
      </div>
    </div>
  )
}

export function EditorPreventivo() {
  const { id = '' } = useParams()
  const preventivo = usePreventivo(id)
  const p = preventivo.data
  // Firma dei dati salvati: quando cambiano (dopo un salvataggio) l'editor riparte da quelli
  const firma = useMemo(() => (p ? JSON.stringify(p) : ''), [p])

  if (preventivo.isError && !p) {
    return (
      <>
        <Intestazione titolo="Preventivo" indietro />
        <SchermataErrore errore={preventivo.error} riprova={() => void preventivo.refetch()} />
      </>
    )
  }
  if (p === null) {
    return (
      <>
        <Intestazione titolo="Preventivo" indietro />
        <StatoVuoto icona={<FileX />} titolo="Preventivo non trovato" testo="Forse è stato eliminato." />
      </>
    )
  }
  return (
    <>
      <Intestazione
        titolo={p ? `Preventivo ${numeroPreventivo(p)}` : 'Preventivo'}
        sottotitolo={p ? `#${p.lavoro.numero} · ${p.lavoro.nome}` : 'Caricamento…'}
        indietro
      />
      {p ? (
        <Editor key={firma} preventivo={p} />
      ) : (
        <div className="space-y-4 p-4">
          <div className="h-24 animate-pulse rounded-2xl bg-superficie" />
          <div className="h-64 animate-pulse rounded-2xl bg-superficie" />
        </div>
      )}
    </>
  )
}
