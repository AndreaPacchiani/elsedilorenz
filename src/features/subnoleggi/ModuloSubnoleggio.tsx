import { Minus, PackagePlus, Plus, Trash2, Truck, UserPlus } from 'lucide-react'
import { useDeferredValue, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { AreaTesto } from '../../components/ui/AreaTesto'
import { Campo } from '../../components/ui/Campo'
import { CampoRicerca } from '../../components/ui/CampoRicerca'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { Selezione } from '../../components/ui/Selezione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { aInputDataOra, daInputDataOra } from '../../lib/date'
import { leggiNumero, testoNumero } from '../../lib/numeri'
import { useOnline } from '../../lib/online'
import { useConfermaUscita } from '../../lib/useConfermaUscita'
import type { Subnoleggio } from '../../types/database'
import { useSalvaAnagrafica } from '../anagrafiche/dati'
import { messaggioErrore } from '../inventario/azioni'
import { normalizza, testoRicerca, useElencoInventario } from '../inventario/dati'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useElencoLavori } from '../lavori/dati'
import { useFornitori } from '../manutenzione/dati'
import { useSalvaSubnoleggio, useSubnoleggio, type RigaModulo } from './dati'

const NUOVO = '__nuovo__'

/** Scelta del fornitore, con la creazione veloce di uno nuovo */
function SceltaFornitore({ valore, cambia, errore }: { valore: string; cambia: (id: string) => void; errore?: string }) {
  const fornitori = useFornitori()
  const crea = useSalvaAnagrafica()
  const [nuovo, setNuovo] = useState(false)
  const [nome, setNome] = useState('')

  function creaFornitore() {
    if (!nome.trim()) return
    crea.mutate(
      {
        ragione_sociale: nome.trim(),
        is_cliente: false,
        is_fornitore: true,
        referente: null,
        telefono: null,
        email: null,
        partita_iva: null,
        codice_fiscale: null,
        indirizzo: null,
        note: null,
      },
      {
        onSuccess: (id) => {
          cambia(id)
          setNuovo(false)
          setNome('')
          toast.success('Fornitore aggiunto in rubrica: completa i dati quando vuoi')
        },
        onError: (e) => toast.error(`Fornitore non salvato: ${messaggioErrore(e)}`),
      },
    )
  }

  if (nuovo) {
    return (
      <div className="space-y-2">
        <Campo
          etichetta="Nuovo fornitore"
          placeholder="Nome del service o noleggiatore"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          autoFocus
          autoCapitalize="words"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              creaFornitore()
            }
          }}
        />
        <div className="flex gap-2">
          <Pulsante variante="secondario" className="flex-1" onClick={() => setNuovo(false)}>
            Annulla
          </Pulsante>
          <Pulsante className="flex-1" icona={<UserPlus className="size-5" />} caricamento={crea.isPending} disabled={!nome.trim()} onClick={creaFornitore}>
            Aggiungi
          </Pulsante>
        </div>
      </div>
    )
  }

  return (
    <div>
      <Selezione etichetta="Fornitore" value={valore} onChange={(e) => (e.target.value === NUOVO ? setNuovo(true) : cambia(e.target.value))}>
        <option value="">{fornitori.isPending ? 'Caricamento…' : 'Scegli…'}</option>
        <option value={NUOVO}>+ Nuovo fornitore…</option>
        {(fornitori.data ?? []).map((f) => (
          <option key={f.id} value={f.id}>
            {f.ragione_sociale}
          </option>
        ))}
      </Selezione>
      {errore && <p className="ml-1 mt-1.5 text-[13px] text-guasto">{errore}</p>}
    </div>
  )
}

/** Righe del sub-noleggio: dal catalogo (contano nella disponibilità) o libere */
function Materiale({ righe, cambia }: { righe: RigaModulo[]; cambia: (r: RigaModulo[]) => void }) {
  const inventario = useElencoInventario()
  const [ricerca, setRicerca] = useState('')
  const [libera, setLibera] = useState('')
  const cerca = useDeferredValue(ricerca)

  const trovati = useMemo(() => {
    const parole = normalizza(cerca).split(/\s+/).filter(Boolean)
    if (!parole.length) return []
    const presi = new Set(righe.map((r) => r.articolo_id))
    return (inventario.data ?? [])
      .filter((a) => !presi.has(a.id))
      .filter((a) => {
        const t = testoRicerca(a)
        return parole.every((p) => t.includes(p))
      })
      .slice(0, 8)
  }, [cerca, inventario.data, righe])

  const quantita = (i: number, q: number) => cambia(righe.map((r, j) => (j === i ? { ...r, quantita: Math.max(1, q) } : r)))

  return (
    <div className="space-y-3">
      {righe.length > 0 && (
        <ul className="lista-ios -mx-4 border-y border-bordo">
          {righe.map((r, i) => (
            <li key={r.id ?? `${r.articolo_id ?? 'libera'}-${i}`} className="flex items-center gap-2 px-4 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.descrizione}</p>
                <p className="text-xs text-testo-tenue">{r.articolo_id ? 'A catalogo: conta nella disponibilità' : 'Non a catalogo'}</p>
              </div>
              <button type="button" aria-label="Uno in meno" onClick={() => quantita(i, r.quantita - 1)} disabled={r.quantita <= 1} className="flex size-10 items-center justify-center rounded-full bg-testo/[0.08] disabled:opacity-35">
                <Minus className="size-4" />
              </button>
              <input
                aria-label={`Quantità di ${r.descrizione}`}
                inputMode="numeric"
                value={r.quantita}
                onChange={(e) => quantita(i, Number(e.target.value.replace(/\D/g, '')) || 1)}
                className="h-10 w-12 rounded-lg bg-transparent text-center font-semibold tabular-nums outline-none focus:bg-superficie-2"
              />
              <button type="button" aria-label="Uno in più" onClick={() => quantita(i, r.quantita + 1)} className="flex size-10 items-center justify-center rounded-full bg-testo/[0.08]">
                <Plus className="size-4" />
              </button>
              <button type="button" aria-label={`Togli ${r.descrizione}`} onClick={() => cambia(righe.filter((_, j) => j !== i))} className="flex size-10 items-center justify-center rounded-full text-guasto">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <CampoRicerca valore={ricerca} cambia={setRicerca} segnaposto="Aggiungi dal catalogo: cerca…" etichetta="Cerca un articolo del catalogo" />
      {trovati.length > 0 && (
        <ul className="lista-ios overflow-hidden rounded-xl bg-superficie-2">
          {trovati.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  cambia([...righe, { articolo_id: a.id, descrizione: a.nome, quantita: 1 }])
                  setRicerca('')
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left active:bg-testo/[0.06]"
              >
                <Plus className="size-4 shrink-0 text-primario" />
                <span className="min-w-0 flex-1 truncate">{a.nome}</span>
                <span className="font-mono text-xs text-testo-tenue">{a.codice_interno}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-end gap-2">
        <Campo
          className="flex-1"
          etichetta="Oppure materiale che non abbiamo"
          placeholder="es. Ledwall 4×3, generatore 60 kVA"
          value={libera}
          onChange={(e) => setLibera(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              if (libera.trim()) {
                cambia([...righe, { articolo_id: null, descrizione: libera.trim(), quantita: 1 }])
                setLibera('')
              }
            }
          }}
        />
        <Pulsante
          variante="secondario"
          aria-label="Aggiungi materiale non a catalogo"
          disabled={!libera.trim()}
          onClick={() => {
            cambia([...righe, { articolo_id: null, descrizione: libera.trim(), quantita: 1 }])
            setLibera('')
          }}
        >
          <PackagePlus className="size-5" />
          <span className="hidden lg:inline">Aggiungi</span>
        </Pulsante>
      </div>
    </div>
  )
}

type Iniziali = {
  fornitore_id: string
  lavoro_id: string
  ritiro: string
  riconsegna: string
  costo: string
  note: string
  righe: RigaModulo[]
}

function Modulo({ iniziali, salvataggio, salva, sub }: { iniziali: Iniziali; salvataggio: boolean; sub?: Subnoleggio; salva: (v: Iniziali) => void }) {
  const online = useOnline()
  const lavori = useElencoLavori()
  const [v, setV] = useState(iniziali)
  const [errori, setErrori] = useState<Record<string, string>>({})
  const imposta = <K extends keyof Iniziali>(k: K, valore: Iniziali[K]) => setV((x) => ({ ...x, [k]: valore }))
  const modificato = JSON.stringify(v) !== JSON.stringify(iniziali)
  const { consenti } = useConfermaUscita(modificato && !salvataggio, 'Uscire senza salvare il sub-noleggio?')

  // Lavori a cui collegarlo: quelli non ancora conclusi, più quello già scelto
  const scegliLavori = useMemo(
    () =>
      (lavori.data ?? [])
        .filter((l) => l.stato === 'opzione' || l.stato === 'confermato' || l.stato === 'fuori' || l.id === v.lavoro_id)
        .sort((a, b) => a.data_uscita.localeCompare(b.data_uscita)),
    [lavori.data, v.lavoro_id],
  )

  /** Collegando un lavoro, le date diventano le sue (si possono cambiare) */
  function cambiaLavoro(id: string) {
    const l = scegliLavori.find((x) => x.id === id)
    setV((x) => ({
      ...x,
      lavoro_id: id,
      ...(l && !sub ? { ritiro: aInputDataOra(l.data_uscita), riconsegna: aInputDataOra(l.data_rientro_prevista) } : {}),
    }))
  }

  function invia(ev: FormEvent) {
    ev.preventDefault()
    const e: Record<string, string> = {}
    const ritiro = daInputDataOra(v.ritiro)
    const riconsegna = daInputDataOra(v.riconsegna)
    if (!v.fornitore_id) e.fornitore = 'Scegli da chi lo prendi'
    if (!ritiro) e.ritiro = 'Data di ritiro mancante'
    if (!riconsegna) e.riconsegna = 'Data di riconsegna mancante'
    else if (ritiro && riconsegna <= ritiro) e.riconsegna = 'La riconsegna deve essere dopo il ritiro'
    const costo = leggiNumero(v.costo)
    if (costo !== null && (!Number.isFinite(costo) || costo < 0)) e.costo = 'Scrivi un importo, es. 250 o 180,50'
    if (!v.righe.length) e.righe = 'Aggiungi almeno una cosa'
    setErrori(e)
    if (Object.keys(e).length) {
      toast.error('Controlla i campi evidenziati')
      return
    }
    consenti()
    salva(v)
  }

  return (
    <form onSubmit={invia} className="space-y-4 p-4" noValidate>
      <Scheda titolo="Da chi e per cosa" className="space-y-4">
        <SceltaFornitore valore={v.fornitore_id} cambia={(id) => imposta('fornitore_id', id)} errore={errori.fornitore} />
        <Selezione
          etichetta="Per il lavoro (facoltativo)"
          aiuto={v.lavoro_id ? 'Riservato a questo lavoro: non si carica dal magazzino.' : 'Senza lavoro: aggiunge pezzi liberi per tutti nelle sue date.'}
          value={v.lavoro_id}
          onChange={(e) => cambiaLavoro(e.target.value)}
        >
          <option value="">Nessun lavoro</option>
          {scegliLavori.map((l) => (
            <option key={l.id} value={l.id}>
              #{l.numero} {l.nome}
            </option>
          ))}
        </Selezione>
      </Scheda>

      <Scheda titolo="Materiale" className="space-y-1">
        <Materiale righe={v.righe} cambia={(r) => imposta('righe', r)} />
        {errori.righe && <p className="ml-1 text-[13px] text-guasto">{errori.righe}</p>}
      </Scheda>

      <Scheda titolo="Date e costo" className="space-y-4">
        <Campo etichetta="Ritiro dal fornitore" type="datetime-local" value={v.ritiro} onChange={(e) => imposta('ritiro', e.target.value)} errore={errori.ritiro} />
        <Campo etichetta="Riconsegna" type="datetime-local" value={v.riconsegna} onChange={(e) => imposta('riconsegna', e.target.value)} errore={errori.riconsegna} min={v.ritiro} />
        <Campo
          etichetta="Costo (IVA esclusa, facoltativo)"
          inputMode="decimal"
          placeholder="es. 250"
          value={v.costo}
          onChange={(e) => imposta('costo', e.target.value)}
          errore={errori.costo}
          aiuto="Solo per te: compare nelle statistiche come costo del lavoro, mai nel preventivo."
          destra={<span className="pr-4 text-testo-tenue">€</span>}
        />
        <AreaTesto etichetta="Note" placeholder="Chi ritira, orari, cauzione…" value={v.note} onChange={(e) => imposta('note', e.target.value)} />
      </Scheda>

      <Pulsante type="submit" grande pieno caricamento={salvataggio} disabled={!online}>
        {!online ? 'Serve la connessione per salvare' : sub ? 'Salva modifiche' : 'Crea sub-noleggio'}
      </Pulsante>
    </form>
  )
}

/** Dati per il database */
function datiDa(v: Iniziali) {
  const t = v.note.trim()
  return {
    fornitore_id: v.fornitore_id,
    lavoro_id: v.lavoro_id || null,
    data_ritiro: daInputDataOra(v.ritiro)!,
    data_riconsegna: daInputDataOra(v.riconsegna)!,
    costo_eur: v.costo.trim() ? leggiNumero(v.costo) : null,
    note: t || null,
  }
}

/**
 * Nuovo sub-noleggio. Dalla scheda del lavoro arriva già compilato:
 * /subnoleggi/nuovo?lavoro=ID&righe=articolo:quantità,articolo:quantità
 * Dalla scheda del fornitore: /subnoleggi/nuovo?fornitore=ID
 */
export function NuovoSubnoleggio() {
  const naviga = useNavigate()
  const [parametri] = useSearchParams()
  const lavori = useElencoLavori()
  const inventario = useElencoInventario()
  const salva = useSalvaSubnoleggio()
  const lavoroId = parametri.get('lavoro') ?? ''
  const lavoro = lavori.data?.find((l) => l.id === lavoroId)
  const pronti = (!lavoroId || !!lavori.data) && (!parametri.get('righe') || !!inventario.data)
  const [adesso] = useState(() => Date.now())

  const iniziali = useMemo((): Iniziali | null => {
    if (!pronti) return null
    const nomi = new Map((inventario.data ?? []).map((a) => [a.id, a.nome]))
    const righe: RigaModulo[] = (parametri.get('righe') ?? '')
      .split(',')
      .map((p) => p.split(':'))
      .filter(([id, q]) => id && nomi.has(id) && Number(q) > 0)
      .map(([id, q]) => ({ articolo_id: id, descrizione: nomi.get(id)!, quantita: Number(q) }))
    const domani = new Date(adesso)
    domani.setDate(domani.getDate() + 1)
    domani.setHours(9, 0, 0, 0)
    const dopo = new Date(domani.getTime() + 2 * 86_400_000)
    return {
      fornitore_id: parametri.get('fornitore') ?? '',
      lavoro_id: lavoro?.id ?? '',
      ritiro: aInputDataOra(lavoro?.data_uscita ?? domani),
      riconsegna: aInputDataOra(lavoro?.data_rientro_prevista ?? dopo),
      costo: '',
      note: '',
      righe,
    }
  }, [pronti, inventario.data, lavoro, parametri, adesso])

  return (
    <>
      <Intestazione titolo="Nuovo sub-noleggio" sottotitolo={lavoro ? `per #${lavoro.numero} ${lavoro.nome}` : undefined} indietro />
      {iniziali ? (
        <Modulo
          iniziali={iniziali}
          salvataggio={salva.isPending}
          salva={(v) =>
            salva.mutate(
              { dati: datiDa(v), righe: v.righe },
              {
                onSuccess: (id) => {
                  toast.success('Sub-noleggio creato')
                  naviga(`/subnoleggi/${id}`, { replace: true })
                },
                onError: (e) => toast.error(`Non salvato: ${messaggioErrore(e)}`),
              },
            )
          }
        />
      ) : (
        <div className="space-y-3 p-4" role="status" aria-label="Caricamento">
          <div className="h-40 animate-pulse rounded-2xl bg-superficie" />
          <div className="h-56 animate-pulse rounded-2xl bg-superficie" />
        </div>
      )}
    </>
  )
}

export function ModificaSubnoleggio() {
  const { id = '' } = useParams()
  const naviga = useNavigate()
  const sub = useSubnoleggio(id)
  const salva = useSalvaSubnoleggio(id)
  const s = sub.data

  if (sub.isError && !s) {
    return (
      <>
        <Intestazione titolo="Modifica sub-noleggio" indietro />
        <SchermataErrore errore={sub.error} riprova={() => void sub.refetch()} />
      </>
    )
  }
  if (s === null) {
    return (
      <>
        <Intestazione titolo="Modifica sub-noleggio" indietro />
        <StatoVuoto icona={<Truck />} titolo="Sub-noleggio non trovato" />
      </>
    )
  }
  if (s && (s.stato === 'riconsegnato' || s.stato === 'annullato')) {
    return (
      <>
        <Intestazione titolo="Modifica sub-noleggio" indietro />
        <StatoVuoto icona={<Truck />} titolo="Non si modifica più" testo="È riconsegnato o annullato: dalla scheda puoi ancora cambiare il costo." />
      </>
    )
  }

  return (
    <>
      <Intestazione titolo="Modifica sub-noleggio" sottotitolo={s?.fornitore.ragione_sociale} indietro />
      {s ? (
        <Modulo
          key={s.id}
          sub={s}
          iniziali={{
            fornitore_id: s.fornitore_id,
            lavoro_id: s.lavoro_id ?? '',
            ritiro: aInputDataOra(s.data_ritiro),
            riconsegna: aInputDataOra(s.data_riconsegna),
            costo: s.costo_eur === null ? '' : testoNumero(s.costo_eur),
            note: s.note ?? '',
            righe: s.righe.map((r) => ({ id: r.id, articolo_id: r.articolo_id, descrizione: r.articolo?.nome ?? r.descrizione ?? '', quantita: r.quantita })),
          }}
          salvataggio={salva.isPending}
          salva={(v) =>
            salva.mutate(
              { dati: datiDa(v), righe: v.righe, prima: s.righe },
              {
                onSuccess: () => {
                  toast.success('Modifiche salvate')
                  naviga(-1)
                },
                onError: (e) => toast.error(`Non salvato: ${messaggioErrore(e)}`),
              },
            )
          }
        />
      ) : (
        <div className="h-64 animate-pulse rounded-2xl bg-superficie p-4" />
      )}
    </>
  )
}
