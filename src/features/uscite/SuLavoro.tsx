import { useQuery } from '@tanstack/react-query'
import { ChevronRight, ClipboardCheck, ClipboardList, PackageX, Search, Share2, Truck, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { formatDataOra } from '../../lib/format'
import { useOnline } from '../../lib/online'
import type { ControlloRientro, Lavoro } from '../../types/database'
import { useAuth } from '../auth/useAuth'
import { messaggioErrore } from '../inventario/azioni'
import { chiama, descriviPezzi, doveEPezzo, useAggiornaUscite, useMancanti, type Mancante, type Materiale, type Voce } from './dati'

/** Pulsanti principali: prepara carico, controllo rientro, cerca mancanti */
export function AzioniUscita({ lavoro, materiale }: { lavoro: Lavoro; materiale?: Materiale }) {
  const naviga = useNavigate()
  const online = useOnline()
  const aggiorna = useAggiornaUscite(lavoro.id)
  const [occupato, setOccupato] = useState(false)
  const m = materiale

  async function annullaUscita() {
    const domanda =
      lavoro.stato === 'fuori'
        ? 'Annullare l\'uscita? Tutto il materiale torna in magazzino e il lavoro torna «confermato».'
        : 'Togliere tutto dal carico? Il materiale torna in magazzino.'
    if (!window.confirm(domanda)) return
    setOccupato(true)
    try {
      await chiama('annulla_uscita', { p_lavoro_id: lavoro.id })
      await aggiorna()
      toast.success(lavoro.stato === 'fuori' ? 'Uscita annullata' : 'Carico annullato')
    } catch (e) {
      toast.error('Non annullato', { description: messaggioErrore(e) })
    } finally {
      setOccupato(false)
    }
  }

  if (lavoro.stato === 'confermato') {
    const iniziato = !!m && m.usciti > 0
    return (
      <div className="space-y-2">
        <Pulsante grande pieno icona={<Truck className="size-5" />} disabled={!online || !m || m.richiesti === 0} onClick={() => naviga(`/lavori/${lavoro.id}/carico`)}>
          {iniziato ? `Continua il carico · ${m.usciti} / ${m.richiesti}` : 'Prepara carico'}
        </Pulsante>
        {iniziato && (
          <Pulsante variante="fantasma" pieno className="text-guasto" icona={<Undo2 className="size-5" />} caricamento={occupato} disabled={!online} onClick={() => void annullaUscita()}>
            Togli tutto dal carico
          </Pulsante>
        )}
      </div>
    )
  }
  if (lavoro.stato === 'fuori') {
    return (
      <div className="space-y-2">
        <Pulsante grande pieno icona={<ClipboardCheck className="size-5" />} disabled={!online} onClick={() => naviga(`/lavori/${lavoro.id}/rientro`)}>
          {m && m.rientrati > 0 ? `Continua il rientro · ${m.rientrati} / ${m.usciti}` : 'Controllo rientro'}
        </Pulsante>
        <div className="flex gap-2">
          <Pulsante variante="secondario" className="flex-1" icona={<Truck className="size-5" />} disabled={!online} onClick={() => naviga(`/lavori/${lavoro.id}/carico`)}>
            Carico
          </Pulsante>
          {m?.rientrati === 0 && (
            <Pulsante variante="fantasma" className="flex-1 text-guasto" icona={<Undo2 className="size-5" />} caricamento={occupato} disabled={!online} onClick={() => void annullaUscita()}>
              Annulla uscita
            </Pulsante>
          )}
        </div>
      </div>
    )
  }
  if (m && m.mancanti > 0) {
    return (
      <Pulsante variante="secondario" pieno icona={<Search className="size-5" />} disabled={!online} onClick={() => naviga(`/lavori/${lavoro.id}/rientro`)}>
        Cerca i mancanti (scansione)
      </Pulsante>
    )
  }
  return null
}

/** "caricati 3/4 · rientrati 2" sotto ogni riga del materiale */
export function AvanzamentoRiga({ voce: v, stato }: { voce?: Voce; stato: Lavoro['stato'] }) {
  if (!v || v.usciti === 0) return null
  const parti: { testo: string; classe?: string }[] = []
  if (stato === 'confermato') parti.push({ testo: `caricati ${v.usciti}/${v.richiesti}`, classe: v.usciti >= v.richiesti ? 'text-disponibile' : undefined })
  else {
    parti.push({ testo: `usciti ${v.usciti}` })
    parti.push({ testo: `rientrati ${v.rientrati}`, classe: v.rientrati >= v.usciti ? 'text-disponibile' : undefined })
  }
  if (v.danneggiati) parti.push({ testo: `${v.danneggiati} danneggiat${v.danneggiati === 1 ? 'o' : 'i'}`, classe: 'text-fuori' })
  if (v.mancanti) parti.push({ testo: `${v.mancanti} mancant${v.mancanti === 1 ? 'e' : 'i'}`, classe: 'font-semibold text-guasto' })
  if (v.persi) parti.push({ testo: `${v.persi} pers${v.persi === 1 ? 'o' : 'i'}`, classe: 'text-guasto' })
  return (
    <span className="mt-0.5 block text-sm text-testo-tenue">
      {parti.map((p, i) => (
        <span key={p.testo} className={p.classe}>
          {i > 0 && ' · '}
          {p.testo}
        </span>
      ))}
    </span>
  )
}

/** Mancanti da risolvere: in rosso finché non sono ritrovati o persi */
export function Mancanti({ lavoro, materiale }: { lavoro: Lavoro; materiale?: Materiale }) {
  const online = useOnline()
  // dare per perso (esce dall'inventario) lo decide un responsabile
  const { admin } = useAuth()
  const aggiorna = useAggiornaUscite(lavoro.id)
  const [occupato, setOccupato] = useState<string | null>(null)
  if (!materiale || materiale.mancanti === 0 || lavoro.stato === 'fuori') return null

  const voci = materiale.voci.filter((v) => v.mancanti > 0)

  async function risolvi(chiave: string, esito: 'ritrovato' | 'perso', args: { pezzo?: string; articolo?: string; quantita?: number }, cosa: string) {
    if (esito === 'perso' && !window.confirm(`Dare per perso: ${cosa}? Esce dall'inventario.`)) return
    setOccupato(chiave + esito)
    try {
      await chiama('risolvi_mancante', {
        p_lavoro_id: lavoro.id,
        p_esito: esito,
        p_pezzo_id: args.pezzo ?? null,
        p_articolo_id: args.articolo ?? null,
        p_quantita: args.quantita ?? 1,
      })
      await aggiorna()
      toast.success(esito === 'ritrovato' ? `Ritrovato: ${cosa}` : `Dato per perso: ${cosa}`)
    } catch (e) {
      toast.error('Non riuscito', { description: messaggioErrore(e) })
    } finally {
      setOccupato(null)
    }
  }

  function chiediQuanti(v: Voce): number | null {
    if (v.mancanti === 1) return 1
    const t = window.prompt(`Quanti? (mancano ${v.mancanti})`, String(v.mancanti))
    const n = Number(t?.trim())
    return t !== null && Number.isInteger(n) && n >= 1 && n <= v.mancanti ? n : null
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-guasto/45 bg-guasto/8" aria-label="Mancanti">
      <header className="flex items-center gap-2 px-4 pt-3 text-guasto">
        <PackageX className="size-5" />
        <h2 className="font-semibold">
          {materiale.mancanti === 1 ? 'Manca 1 pezzo' : `Mancano ${materiale.mancanti} pezzi`}
        </h2>
      </header>
      <p className="px-4 pb-2 text-sm text-testo-tenue">
        Se torna, scansionalo (anche dallo scanner): risulta ritrovato.{!admin && ' Se non si trova, avvisa il responsabile.'}
      </p>
      <ul className="divide-y divide-guasto/20 border-t border-guasto/20">
        {voci.flatMap((v) =>
          v.serializzato
            ? v.pezzi
                .filter((p) => p.stato === 'mancante')
                .map((p) => {
                  const cosa = `${p.pezzo.codice} (${v.riga.articolo.nome})`
                  return (
                    <li key={p.id} className="flex min-h-14 items-center gap-2 px-4 py-1.5">
                      <div className="min-w-0 flex-1">
                        <p className="font-mono font-semibold">{p.pezzo.codice}</p>
                        <p className="truncate text-sm text-testo-tenue">{v.riga.articolo.nome}</p>
                      </div>
                      <Pulsante variante="secondario" className="min-h-11 px-3 text-sm" caricamento={occupato === p.id + 'ritrovato'} disabled={!online || !!occupato} onClick={() => void risolvi(p.id, 'ritrovato', { pezzo: p.pezzo_id }, cosa)}>
                        Ritrovato
                      </Pulsante>
                      {admin && (
                        <Pulsante variante="pericolo" className="min-h-11 px-3 text-sm" caricamento={occupato === p.id + 'perso'} disabled={!online || !!occupato} onClick={() => void risolvi(p.id, 'perso', { pezzo: p.pezzo_id }, cosa)}>
                          Perso
                        </Pulsante>
                      )}
                    </li>
                  )
                })
            : [
                <li key={v.riga.id} className="flex min-h-14 items-center gap-2 px-4 py-1.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{v.mancanti}× {v.riga.articolo.nome}</p>
                    <p className="truncate font-mono text-sm text-testo-tenue">{v.riga.articolo.codice_interno}</p>
                  </div>
                  {(admin ? (['ritrovato', 'perso'] as const) : (['ritrovato'] as const)).map((esito) => (
                    <Pulsante
                      key={esito}
                      variante={esito === 'perso' ? 'pericolo' : 'secondario'}
                      className="min-h-11 px-3 text-sm"
                      caricamento={occupato === v.riga.id + esito}
                      disabled={!online || !!occupato}
                      onClick={() => {
                        const n = chiediQuanti(v)
                        if (n) void risolvi(v.riga.id, esito, { articolo: v.riga.articolo_id, quantita: n }, `${n}× ${v.riga.articolo.nome}`)
                      }}
                    >
                      {esito === 'ritrovato' ? 'Ritrovati' : 'Persi'}
                    </Pulsante>
                  ))}
                </li>,
              ],
        )}
      </ul>
    </section>
  )
}

const ESITI: Record<ControlloRientro['esito'], { testo: string; classe: string }> = {
  completo: { testo: 'Tutto rientrato', classe: 'text-disponibile' },
  mancanti: { testo: 'Con mancanti', classe: 'text-guasto' },
  persi: { testo: 'Mancanti dati per persi', classe: 'text-guasto' },
}

/** Testo del verbale, da condividere (WhatsApp, email…) */
function testoVerbale(lavoro: Lavoro, v: ControlloRientro): string {
  const righe = [
    `Controllo rientro #${lavoro.numero} ${lavoro.nome}`,
    `Chiuso il ${formatDataOra(v.chiuso_at)}${v.chiusore?.nome ? ` da ${v.chiusore.nome}` : ''}`,
    v.controllori.length ? `Controllato da: ${v.controllori.join(', ')}` : '',
    `Esito: ${ESITI[v.esito].testo} (${v.rientrati} rientrati su ${v.usciti} usciti)`,
    v.mancanti.length ? `Mancanti: ${descriviPezzi(v.mancanti)}` : '',
    v.danni.length ? `Danni: ${v.danni.map((d) => `${d.quantita}× ${d.articolo}${d.codice ? ` (${d.codice})` : ''}: ${d.problema}`).join('; ')}` : '',
  ]
  return righe.filter(Boolean).join('\n')
}

/** Verbali dei controlli di rientro: chi, quando, esito, mancanti e danni */
export function Verbali({ lavoro, verbali }: { lavoro: Lavoro; verbali?: ControlloRientro[] }) {
  if (!verbali?.length) return null

  async function condividi(v: ControlloRientro) {
    const testo = testoVerbale(lavoro, v)
    try {
      if (navigator.share) await navigator.share({ title: `Rientro #${lavoro.numero}`, text: testo })
      else {
        await navigator.clipboard.writeText(testo)
        toast.success('Verbale copiato', { description: 'Incollalo dove vuoi' })
      }
    } catch {
      // condivisione annullata
    }
  }

  return (
    <Scheda titolo="Verbale del rientro">
      <div className="space-y-4">
        {verbali.map((v) => (
          <div key={v.id} className="space-y-1.5 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className={`font-semibold ${ESITI[v.esito].classe}`}>{ESITI[v.esito].testo}</p>
                <p className="text-testo-tenue">
                  {formatDataOra(v.chiuso_at)}
                  {v.chiusore?.nome && ` · chiuso da ${v.chiusore.nome}`}
                </p>
              </div>
              <button type="button" onClick={() => void condividi(v)} aria-label="Condividi il verbale" className="flex size-11 shrink-0 items-center justify-center rounded-full text-primario active:bg-superficie-2">
                <Share2 className="size-5" />
              </button>
            </div>
            <p>
              Rientrati <b>{v.rientrati}</b> su {v.usciti} usciti
              {v.controllori.length > 0 && <> · controllato da {v.controllori.join(', ')}</>}
            </p>
            {v.mancanti.length > 0 && (
              <p>
                <span className="font-semibold text-guasto">Mancanti:</span> {descriviPezzi(v.mancanti)}
              </p>
            )}
            {v.danni.length > 0 && (
              <div>
                <span className="font-semibold text-fuori">Danni:</span>
                <ul className="mt-1 space-y-1">
                  {v.danni.map((d) => (
                    <li key={d.manutenzione_id ?? `${d.articolo}${d.codice}`}>
                      {d.manutenzione_id ? (
                        <Link to={`/riparazioni/${d.manutenzione_id}`} className="text-primario">
                          {d.quantita}× {d.articolo}
                          {d.codice && ` (${d.codice})`}
                        </Link>
                      ) : (
                        `${d.quantita}× ${d.articolo}`
                      )}
                      : {d.problema}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </Scheda>
  )
}

/** Scheda del pezzo: con quale lavoro è fuori (o da quale manca) */
export function DovePezzo({ pezzoId }: { pezzoId: string }) {
  const dove = useQuery({
    queryKey: ['lavori', 'dove', pezzoId],
    queryFn: () => doveEPezzo(pezzoId),
  })
  const d = dove.data
  if (!d) return null
  const mancante = d.stato === 'mancante'
  return (
    <Link
      to={`/lavori/${d.lavoro_id}`}
      className={`flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-2 ${mancante ? 'border-guasto/45 bg-guasto/8' : 'border-fuori/45 bg-fuori/8'}`}
    >
      <ClipboardList className={`size-5 shrink-0 ${mancante ? 'text-guasto' : 'text-fuori'}`} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-testo-tenue">{mancante ? 'Mancante al rientro di' : d.stato_lavoro === 'fuori' ? 'Fuori con' : 'Caricato su'}</span>
        <span className="block truncate font-semibold">
          #{d.numero} {d.nome}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
    </Link>
  )
}

/** Dashboard: tutti i mancanti ancora da risolvere, per lavoro */
export function MancantiDaRisolvere() {
  const mancanti = useMancanti()
  const elenco = mancanti.data ?? []
  if (elenco.length === 0) return null
  const perLavoro = new Map<string, Mancante[]>()
  for (const m of elenco) perLavoro.set(m.lavoro.id, [...(perLavoro.get(m.lavoro.id) ?? []), m])
  const totale = elenco.reduce((n, m) => n + m.quantita, 0)

  return (
    <section className="overflow-hidden rounded-2xl border border-guasto/45 bg-guasto/8" aria-label="Mancanti da risolvere">
      <header className="flex items-center gap-2 px-4 py-3 text-guasto">
        <PackageX className="size-5" />
        <h2 className="font-semibold">
          {totale === 1 ? '1 pezzo mancante' : `${totale} pezzi mancanti`} da risolvere
        </h2>
      </header>
      <ul className="divide-y divide-guasto/20 border-t border-guasto/20">
        {[...perLavoro.values()].map((righe) => {
          const l = righe[0].lavoro
          return (
            <li key={l.id}>
              <Link to={`/lavori/${l.id}`} className="flex items-center gap-3 px-4 py-2.5 active:bg-guasto/10">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    #{l.numero} {l.nome}
                  </span>
                  <span className="block text-sm text-testo-tenue">{descriviPezzi(righe)}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
