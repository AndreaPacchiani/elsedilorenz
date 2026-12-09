import { useQueryClient } from '@tanstack/react-query'
import { CalendarX, PackageCheck, Plus, Truck, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { Chips } from '../../components/ui/Chips'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { useOnline } from '../../lib/online'
import type { Lavoro } from '../../types/database'
import { useAuth } from '../auth/useAuth'
import { messaggioErrore } from '../inventario/azioni'
import { risolviCodice, useElencoInventario, type ArticoloConPezzi } from '../inventario/dati'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useLavoro } from '../lavori/dati'
import { segnala, sbloccaAudio } from '../scanner/segnali'
import {
  chiama,
  chiaviUscite,
  codiceErrore,
  descriviPezzi,
  useAggiornaUscite,
  useMaterialeLavoro,
  useTempoReale,
  type Materiale,
  type Voce,
} from './dati'
import { Contatore, Sessione, type Esito } from './Sessione'

type Filtro = 'da_caricare' | 'caricati' | 'tutto'

/** Errori "di stato" (pezzo fuori con un altro lavoro…) = avviso; gli altri = errore */
function tipoErrore(e: unknown): 'avviso' | 'errore' {
  const c = codiceErrore(e)
  return c === 'P0001' || c?.startsWith('MS') ? 'avviso' : 'errore'
}

/** Scelta manuale di un pezzo da caricare, tra quelli in magazzino */
function ScegliPezzo({ voce, articolo, carica }: { voce: Voce; articolo?: ArticoloConPezzi; carica: (pezzoId: string) => Promise<void> }) {
  const [aperto, setAperto] = useState(false)
  const giaNelLavoro = new Set(voce.pezzi.map((p) => p.pezzo_id))
  const liberi = (articolo?.pezzi ?? []).filter((p) => p.stato === 'disponibile' && !giaNelLavoro.has(p.id))

  if (!aperto) {
    return (
      <button type="button" onClick={() => setAperto(true)} className="flex min-h-10 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-primario active:bg-superficie-2">
        <Plus className="size-4" /> Scegli pezzo
      </button>
    )
  }
  return (
    <div className="mt-2 rounded-xl bg-superficie-2 p-2">
      {liberi.length === 0 ? (
        <p className="p-2 text-sm text-testo-tenue">Nessun pezzo disponibile in magazzino.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {liberi.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => void carica(p.id)}
              className="min-h-10 rounded-lg border border-bordo bg-superficie px-3 font-mono text-sm active:bg-primario/15"
            >
              {p.codice}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={() => setAperto(false)} className="mt-2 min-h-10 w-full rounded-lg text-sm text-testo-tenue">
        Chiudi
      </button>
    </div>
  )
}

function SessioneCarico({ lavoro, materiale, inventario }: { lavoro: Lavoro; materiale: Materiale; inventario?: ArticoloConPezzi[] }) {
  // Aggiungere al lavoro materiale non in lista lo decide un responsabile
  const { admin } = useAuth()
  const naviga = useNavigate()
  const online = useOnline()
  const queryClient = useQueryClient()
  const aggiorna = useAggiornaUscite(lavoro.id)
  const [esito, setEsito] = useState<Esito | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('da_caricare')
  const [occupato, setOccupato] = useState<'tutto' | 'uscita' | null>(null)
  const uscito = lavoro.stato === 'fuori'

  const perArticolo = useMemo(() => new Map((inventario ?? []).map((a) => [a.id, a])), [inventario])

  const mostra = useCallback((e: Omit<Esito, 'n'>, suono = true) => {
    setEsito({ ...e, n: Date.now() })
    if (suono) segnala(e.tipo)
  }, [])

  /** I dati appena ricaricati (dopo una modifica) */
  const fresco = useCallback(
    () => queryClient.getQueryData<Materiale>(chiaviUscite.materiale(lavoro.id)),
    [queryClient, lavoro.id],
  )

  function nomePezzo(pezzoId: string): { codice: string; articolo: string; articoloId?: string } {
    for (const a of inventario ?? []) {
      const p = a.pezzi.find((x) => x.id === pezzoId)
      if (p) return { codice: p.codice, articolo: a.nome, articoloId: a.id }
    }
    return { codice: 'Pezzo', articolo: '' }
  }

  async function scarica(pezzoId: string) {
    const { codice } = nomePezzo(pezzoId)
    try {
      await chiama('scarica_pezzo', { p_lavoro_id: lavoro.id, p_pezzo_id: pezzoId })
      await aggiorna()
      mostra({ tipo: 'gia', titolo: `${codice} tolto dal carico`, testo: 'È di nuovo in magazzino' }, false)
    } catch (e) {
      mostra({ tipo: tipoErrore(e), titolo: 'Non tolto', testo: messaggioErrore(e) })
    }
  }

  async function caricaPezzo(pezzoId: string, aggiungi = false, suono = true) {
    const { codice, articolo, articoloId } = nomePezzo(pezzoId)
    try {
      const r = await chiama<string>('carica_pezzo', { p_lavoro_id: lavoro.id, p_pezzo_id: pezzoId, p_aggiungi: aggiungi })
      await aggiorna()
      if (r === 'gia') {
        mostra({ tipo: 'gia', titolo: `${codice} già caricato`, testo: articolo }, suono)
        return
      }
      const v = fresco()?.voci.find((x) => x.riga.articolo_id === articoloId)
      mostra(
        {
          tipo: 'ok',
          titolo: `${codice} caricato`,
          testo: v ? `${articolo} · ${v.usciti} / ${v.richiesti}` : articolo,
          azioni: [{ etichetta: 'Annulla', fai: () => scarica(pezzoId) }],
        },
        suono,
      )
    } catch (e) {
      const c = codiceErrore(e)
      if (c === 'MS001' || c === 'MS002') {
        mostra({
          tipo: 'avviso',
          titolo: c === 'MS001' ? `${codice}: non è nel materiale del lavoro` : `${articolo}: già caricati tutti`,
          testo: admin ? (c === 'MS001' ? articolo : messaggioErrore(e)) : `${c === 'MS001' ? articolo : messaggioErrore(e)} · Se serve, chiedi al responsabile di aggiungerlo`,
          azioni: admin ? [{ etichetta: c === 'MS001' ? 'Aggiungi al lavoro' : 'Aggiungine uno', fai: () => caricaPezzo(pezzoId, true, false) }] : undefined,
        })
      } else mostra({ tipo: tipoErrore(e), titolo: `${codice}: non caricato`, testo: messaggioErrore(e) })
    }
  }

  async function caricaQuantita(articoloId: string, delta: number, aggiungi = false, suono = true) {
    const nome = perArticolo.get(articoloId)?.nome ?? materiale.voci.find((v) => v.riga.articolo_id === articoloId)?.riga.articolo.nome ?? 'Articolo'
    try {
      const n = await chiama<number>('carica_quantita', { p_lavoro_id: lavoro.id, p_articolo_id: articoloId, p_delta: delta, p_aggiungi: aggiungi })
      await aggiorna()
      const v = fresco()?.voci.find((x) => x.riga.articolo_id === articoloId)
      mostra(
        {
          tipo: delta > 0 ? 'ok' : 'gia',
          titolo: `${nome}: ${n} / ${v?.richiesti ?? n}`,
          testo: delta > 0 ? `+${delta} caricat${delta === 1 ? 'o' : 'i'}` : `${-delta} tolt${delta === -1 ? 'o' : 'i'} dal carico`,
          azioni: delta > 0 ? [{ etichetta: 'Annulla', fai: () => caricaQuantita(articoloId, -delta, false, false) }] : undefined,
        },
        suono,
      )
    } catch (e) {
      const c = codiceErrore(e)
      if ((c === 'MS001' || c === 'MS002') && delta > 0) {
        if (!admin) {
          mostra(
            {
              tipo: 'avviso',
              titolo: c === 'MS001' ? `${nome}: non è nel materiale del lavoro` : `${nome}: già caricati tutti`,
              testo: 'Se serve, chiedi al responsabile di aggiungerlo al lavoro',
            },
            suono,
          )
          return
        }
        if (!suono) {
          // dal contatore: si chiede subito
          const domanda = c === 'MS001' ? `${nome} non è nel lavoro: aggiungerlo?` : `Il lavoro ne chiede meno: aggiungerne ${delta}?`
          if (window.confirm(domanda)) await caricaQuantita(articoloId, delta, true, false)
          return
        }
        mostra({
          tipo: 'avviso',
          titolo: c === 'MS001' ? `${nome}: non è nel materiale del lavoro` : `${nome}: già caricati tutti`,
          testo: messaggioErrore(e),
          azioni: [{ etichetta: c === 'MS001' ? 'Aggiungi al lavoro' : 'Aggiungine uno', fai: () => caricaQuantita(articoloId, delta, true, false) }],
        })
      } else mostra({ tipo: tipoErrore(e), titolo: `${nome}: non caricato`, testo: messaggioErrore(e) }, suono)
    }
  }

  async function onCodice(codice: string) {
    sbloccaAudio()
    const r = await risolviCodice(queryClient, codice)
    if (!r) {
      mostra({ tipo: 'errore', titolo: 'Codice sconosciuto', testo: codice })
      return
    }
    if (r.tipo === 'pezzo') await caricaPezzo(r.id)
    else if (perArticolo.get(r.id)?.tipo === 'serializzato') {
      mostra({ tipo: 'avviso', titolo: 'Questo è il codice dell\'articolo', testo: 'Scansiona il QR del singolo pezzo' })
    } else await caricaQuantita(r.id, 1)
  }

  async function caricaTutto() {
    sbloccaAudio()
    if (!window.confirm('Caricare tutto senza scansionare? Per ogni articolo vengono scelti i primi pezzi disponibili in magazzino.')) return
    setOccupato('tutto')
    try {
      const mancano = await chiama<number>('carica_tutto', { p_lavoro_id: lavoro.id })
      await aggiorna()
      mostra(
        mancano
          ? { tipo: 'avviso', titolo: 'Caricato quello che c\'era', testo: `${mancano} ${mancano === 1 ? 'pezzo non era disponibile' : 'pezzi non erano disponibili'} in magazzino` }
          : { tipo: 'ok', titolo: 'Caricato tutto' },
      )
    } catch (e) {
      mostra({ tipo: 'errore', titolo: 'Carico non riuscito', testo: messaggioErrore(e) })
    } finally {
      setOccupato(null)
    }
  }

  async function confermaUscita() {
    const daCaricare = materiale.voci.flatMap((v) =>
      v.usciti < v.richiesti ? [{ articolo: v.riga.articolo.nome, codice: null, quantita: v.richiesti - v.usciti }] : [],
    )
    if (daCaricare.length && !window.confirm(`Mancano da caricare: ${descriviPezzi(daCaricare)}.\n\nConfermare l'uscita lo stesso?`)) return
    setOccupato('uscita')
    try {
      await chiama('conferma_uscita', { p_lavoro_id: lavoro.id })
      await aggiorna()
      toast.success('Materiale uscito', { description: `#${lavoro.numero} ${lavoro.nome}` })
      naviga(`/lavori/${lavoro.id}`, { replace: true })
    } catch (e) {
      toast.error('Uscita non confermata', { description: messaggioErrore(e) })
    } finally {
      setOccupato(null)
    }
  }

  const voci = materiale.voci.filter((v) =>
    filtro === 'da_caricare' ? v.usciti < v.richiesti : filtro === 'caricati' ? v.usciti > 0 : true,
  )
  const nDaCaricare = materiale.voci.filter((v) => v.usciti < v.richiesti).length

  return (
    <Sessione
      titolo={uscito ? `Carico (già uscito) #${lavoro.numero}` : `Carico #${lavoro.numero}`}
      sottotitolo={lavoro.nome}
      fatti={materiale.usciti}
      totale={materiale.richiesti}
      etichetta="caricati"
      esito={esito}
      chiudiEsito={() => setEsito(null)}
      onCodice={onCodice}
      filtri={
        <Chips<Filtro>
          etichetta="Cosa mostrare"
          valore={filtro}
          cambia={setFiltro}
          opzioni={[
            { valore: 'da_caricare', etichetta: 'Da caricare', n: nDaCaricare },
            { valore: 'caricati', etichetta: 'Caricati' },
            { valore: 'tutto', etichetta: 'Tutto', n: materiale.voci.length },
          ]}
        />
      }
      barra={
        <div className="flex items-center gap-2">
          <Pulsante variante="secondario" className="flex-1" icona={<PackageCheck className="size-5" />} caricamento={occupato === 'tutto'} disabled={!online || !!occupato || materiale.daCaricare === 0} onClick={() => void caricaTutto()}>
            Carica tutto
          </Pulsante>
          {uscito ? (
            <Pulsante className="flex-1" onClick={() => naviga(`/lavori/${lavoro.id}`, { replace: true })}>
              Fatto
            </Pulsante>
          ) : (
            <Pulsante className="flex-1" icona={<Truck className="size-5" />} caricamento={occupato === 'uscita'} disabled={!online || !!occupato || materiale.usciti === 0} onClick={() => void confermaUscita()}>
              Conferma uscita
            </Pulsante>
          )}
        </div>
      }
    >
      {voci.length === 0 ? (
        <StatoVuoto
          icona={<PackageCheck />}
          titolo={filtro === 'da_caricare' ? 'Caricato tutto' : 'Niente qui'}
          testo={filtro === 'da_caricare' ? (uscito ? 'Puoi ancora aggiungere materiale scansionandolo.' : 'Conferma l\'uscita quando il camion parte.') : undefined}
        />
      ) : (
        <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie">
          {voci.map((v) => {
            const completo = v.usciti >= v.richiesti
            return (
              <li key={v.riga.id} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{v.riga.articolo.nome}</p>
                    <p className="truncate font-mono text-sm text-testo-tenue">{v.riga.articolo.codice_interno}</p>
                    {v.subnoleggiati > 0 && (
                      <p className="text-sm text-impegnato">+ {v.subnoleggiati} sub-noleggiati: arrivano dal fornitore, non si scansionano</p>
                    )}
                  </div>
                  {v.serializzato ? (
                    <span className={`text-lg font-bold tabular-nums ${completo ? 'text-disponibile' : ''}`}>
                      {v.usciti} <span className="font-normal text-testo-tenue">/ {v.richiesti}</span>
                    </span>
                  ) : (
                    <Contatore
                      valore={v.usciti}
                      totale={v.richiesti}
                      etichetta={v.riga.articolo.nome}
                      disabilitato={!online}
                      cambia={(d) => caricaQuantita(v.riga.articolo_id, d, false, false)}
                    />
                  )}
                </div>
                {v.serializzato && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {v.pezzi
                      .filter((p) => p.stato !== 'da_caricare')
                      .map((p) => (
                        <span key={p.id} className="inline-flex items-center gap-1 rounded-lg bg-disponibile/12 py-1 pl-3 pr-1 font-mono text-sm">
                          {p.pezzo.codice}
                          {p.stato === 'caricato' && (
                            <button
                              type="button"
                              aria-label={`Togli ${p.pezzo.codice} dal carico`}
                              onClick={() => void scarica(p.pezzo_id)}
                              disabled={!online}
                              className="flex size-8 items-center justify-center rounded-md text-testo-tenue active:bg-superficie-2"
                            >
                              <X className="size-4" />
                            </button>
                          )}
                        </span>
                      ))}
                    {!completo && online && (
                      <ScegliPezzo voce={v} articolo={perArticolo.get(v.riga.articolo_id)} carica={(id) => caricaPezzo(id, false, false)} />
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Sessione>
  )
}

export function Carico() {
  const { id = '' } = useParams()
  const lavoro = useLavoro(id)
  const materiale = useMaterialeLavoro(id)
  const inventario = useElencoInventario()
  useTempoReale(id)
  const l = lavoro.data
  const titolo = <Intestazione titolo="Carico" sottotitolo={l ? `#${l.numero} · ${l.nome}` : undefined} indietro />

  if ((lavoro.isError && !l) || (materiale.isError && !materiale.data)) {
    return (
      <>
        {titolo}
        <SchermataErrore errore={lavoro.error ?? materiale.error} riprova={() => void Promise.all([lavoro.refetch(), materiale.refetch()])} />
      </>
    )
  }
  if (l === null) {
    return (
      <>
        {titolo}
        <StatoVuoto icona={<CalendarX />} titolo="Lavoro non trovato" />
      </>
    )
  }
  if (l && l.stato !== 'confermato' && l.stato !== 'fuori') {
    return (
      <>
        {titolo}
        <StatoVuoto
          icona={<CalendarX />}
          titolo="Carico non disponibile"
          testo={l.stato === 'opzione' ? 'Conferma prima il lavoro: si carica solo un lavoro confermato.' : 'Il materiale di questo lavoro è già rientrato.'}
        />
      </>
    )
  }
  if (!l || !materiale.data) {
    return (
      <>
        {titolo}
        <div className="space-y-2 p-4" role="status" aria-label="Caricamento">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-superficie" />
          ))}
        </div>
      </>
    )
  }
  return <SessioneCarico lavoro={l} materiale={materiale.data} inventario={inventario.data} />
}
