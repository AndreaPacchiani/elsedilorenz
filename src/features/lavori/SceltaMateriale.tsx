import { CalendarX, Minus, Plus, SearchX } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { CampoRicerca } from '../../components/ui/CampoRicerca'
import { Chips } from '../../components/ui/Chips'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { contati, formatEuro } from '../../lib/format'
import { conMouse } from '../../lib/mouse'
import { useOnline } from '../../lib/online'
import { useConfermaUscita } from '../../lib/useConfermaUscita'
import { messaggioErrore } from '../inventario/azioni'
import { conteggio, descrizioneArticolo, normalizza, testoRicerca, useElencoInventario, type ArticoloConPezzi } from '../inventario/dati'
import { useUrlFotoElenco } from '../inventario/foto'
import { Miniatura } from '../inventario/Miniatura'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { materialeModificabile, useLavoro, useSalvaMateriale, type LavoroCompleto } from './dati'
import { livello, useDisponibilita } from './disponibilita'
import { subnoleggiatiPerArticolo } from '../subnoleggi/dati'

const SCELTI = '__scelti__'

function Contatore({ valore, cambia, colore = '' }: { valore: number; cambia: (n: number) => void; colore?: string }) {
  const [testo, setTesto] = useState(String(valore))
  const [prima, setPrima] = useState(valore)
  if (valore !== prima) {
    setPrima(valore)
    setTesto(String(valore))
  }

  if (valore === 0) {
    return (
      <button
        type="button"
        onClick={() => cambia(1)}
        aria-label="Aggiungi"
        className="flex size-12 shrink-0 items-center justify-center rounded-full border border-primario/50 text-primario active:bg-primario/15"
      >
        <Plus className="size-6" />
      </button>
    )
  }
  return (
    <div className="flex shrink-0 items-center rounded-full bg-primario/12 ring-1 ring-primario/40">
      <button type="button" onClick={() => cambia(valore - 1)} aria-label="Uno in meno" className="flex size-11 items-center justify-center rounded-full text-primario active:bg-primario/20">
        <Minus className="size-5" />
      </button>
      <input
        inputMode="numeric"
        aria-label="Quantità"
        value={testo}
        onChange={(e) => {
          const t = e.target.value.replace(/\D/g, '').slice(0, 4)
          setTesto(t)
          if (t !== '') cambia(Number(t))
        }}
        onBlur={() => setTesto(String(valore))}
        onFocus={(e) => e.target.select()}
        className={`w-11 bg-transparent text-center text-lg font-bold tabular-nums outline-none ${colore}`}
      />
      <button type="button" onClick={() => cambia(valore + 1)} aria-label="Uno in più" className="flex size-11 items-center justify-center rounded-full text-primario active:bg-primario/20">
        <Plus className="size-5" />
      </button>
    </div>
  )
}

function Editor({ lavoro, inventario }: { lavoro: LavoroCompleto; inventario: ArticoloConPezzi[] }) {
  const naviga = useNavigate()
  const online = useOnline()
  const salva = useSalvaMateriale(lavoro.id)
  const iniziali = useMemo(() => new Map(lavoro.righe.map((r) => [r.articolo_id, r.quantita])), [lavoro.righe])
  const [scelte, setScelte] = useState(() => new Map(iniziali))
  const [ricerca, setRicerca] = useState('')
  const [filtro, setFiltro] = useState(() => (iniziali.size ? SCELTI : ''))
  const ricercaDifferita = useDeferredValue(ricerca)
  const urlFoto = useUrlFotoElenco(useMemo(() => inventario.flatMap((a) => (a.foto_path ? [a.foto_path] : [])), [inventario]))

  // Materiale già nel lavoro ma ora archiviato: resta visibile
  const articoli = useMemo(() => {
    const presenti = new Set(inventario.map((a) => a.id))
    const extra = lavoro.righe
      .filter((r) => !presenti.has(r.articolo_id))
      .map((r) => ({ ...r.articolo, pezzi: [], note: null, created_at: '', valore_eur: null, ubicazione: null }) as unknown as ArticoloConPezzi)
    return [...inventario, ...extra].map((a) => ({ a, testo: testoRicerca(a) }))
  }, [inventario, lavoro.righe])

  const categorie = useMemo(() => {
    const m = new Map<string, { valore: string; etichetta: string; ordine: number }>()
    for (const { a } of articoli) m.set(a.categoria.id, { valore: a.categoria.id, etichetta: a.categoria.nome, ordine: a.categoria.ordine })
    return [...m.values()].sort((x, y) => x.ordine - y.ordine)
  }, [articoli])

  const visibili = useMemo(() => {
    const parole = normalizza(ricercaDifferita).split(/\s+/).filter(Boolean)
    return articoli
      .filter(({ a, testo }) => {
        if (filtro === SCELTI && !(scelte.get(a.id)! > 0) && !iniziali.has(a.id)) return false
        if (filtro && filtro !== SCELTI && a.categoria.id !== filtro) return false
        return parole.every((p) => testo.includes(p))
      })
      .map(({ a }) => a)
      .sort((x, y) => x.categoria.ordine - y.categoria.ordine || x.nome.localeCompare(y.nome, 'it'))
    // "scelte" non è tra le dipendenze di proposito: togliendo un articolo
    // dalla vista "Scelti" resta visibile (a zero) finché non si cambia filtro
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articoli, filtro, ricercaDifferita, iniziali])

  const nArticoli = [...scelte.values()].filter((q) => q > 0).length
  const nPezzi = [...scelte.values()].reduce((s, q) => s + q, 0)
  const listinoGiorno = articoli.reduce((s, { a }) => s + (scelte.get(a.id) ?? 0) * Number(a.prezzo_giorno_eur ?? 0), 0)
  const modificato = [...new Set([...scelte.keys(), ...iniziali.keys()])].some((k) => (scelte.get(k) ?? 0) !== (iniziali.get(k) ?? 0))

  const { consenti } = useConfermaUscita(modificato, 'Uscire senza salvare il materiale?')

  // Disponibilità nelle date del lavoro (senza contare il lavoro stesso)
  const periodo = useMemo(
    () => ({ da: lavoro.data_uscita, a: lavoro.data_rientro_prevista, escludi: lavoro.id }),
    [lavoro.data_uscita, lavoro.data_rientro_prevista, lavoro.id],
  )
  const disponibilita = useDisponibilita(periodo)
  const [forzati, setForzati] = useState(() => new Set(lavoro.righe.filter((r) => r.forzata).map((r) => r.articolo_id)))
  const [richiesta, setRichiesta] = useState<{ id: string; q: number } | null>(null)
  // I sub-noleggiati per il lavoro arrivano dal fornitore: dal magazzino ne servono meno
  const subnoleggiati = useMemo(() => subnoleggiatiPerArticolo(lavoro.subnoleggi), [lavoro.subnoleggi])
  const livelloDi = (id: string, q: number) => livello(Math.max(0, q - (subnoleggiati.get(id) ?? 0)), disponibilita.data?.get(id))

  function imposta(id: string, q: number) {
    const n = Math.max(0, q)
    // Oltre i pezzi liberi nelle date serve una conferma esplicita
    if (n > (scelte.get(id) ?? 0) && livelloDi(id, n) === 'rosso' && !forzati.has(id)) {
      setRichiesta({ id, q: n })
      return
    }
    setRichiesta((r) => (r?.id === id ? null : r))
    setScelte((m) => new Map(m).set(id, n))
  }

  function forza() {
    if (!richiesta) return
    setForzati((s) => new Set(s).add(richiesta.id))
    setScelte((m) => new Map(m).set(richiesta.id, richiesta.q))
    setRichiesta(null)
  }

  const scelti = [...scelte].filter(([, q]) => q > 0)
  const nRossi = scelti.filter(([id, q]) => livelloDi(id, q) === 'rosso').length
  const nArancioni = scelti.filter(([id, q]) => livelloDi(id, q) === 'arancione').length

  function conferma() {
    // "forzata" = salvata sapendo che nelle date non basta
    const forzate = disponibilita.data
      ? new Set(scelti.filter(([id, q]) => livelloDi(id, q) === 'rosso').map(([id]) => id))
      : new Set(lavoro.righe.filter((r) => r.forzata).map((r) => r.articolo_id))
    salva.mutate(
      { righe: lavoro.righe, scelte, forzate },
      {
        onSuccess: (n) => {
          consenti()
          toast.success(n ? 'Materiale salvato' : 'Nessuna modifica')
          naviga(-1)
        },
        onError: (e) => toast.error(`Non salvato: ${messaggioErrore(e)}`),
      },
    )
  }

  return (
    <>
      <div className="space-y-3 px-4 pt-3">
        <CampoRicerca valore={ricerca} cambia={setRicerca} segnaposto="Cerca nel magazzino…" etichetta="Cerca materiale" />
        <Chips
          etichetta="Filtro"
          valore={filtro}
          cambia={setFiltro}
          opzioni={[{ valore: SCELTI, etichetta: 'Scelti', n: nArticoli }, { valore: '', etichetta: 'Tutto' }, ...categorie]}
        />
      </div>

      {visibili.length === 0 ? (
        <StatoVuoto
          icona={<SearchX />}
          titolo={filtro === SCELTI && !ricerca ? 'Ancora niente' : 'Nessun risultato'}
          testo={filtro === SCELTI && !ricerca ? conMouse('Tocca “Tutto” o cerca un articolo e premi +.') : undefined}
        />
      ) : (
        <div className="p-4 pb-36">
          <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie">
            {visibili.map((a) => {
              const q = scelte.get(a.id) ?? 0
              const { totale } = conteggio(a)
              const d = disponibilita.data?.get(a.id)
              const liv = livelloDi(a.id, q)
              const coloreLiv = liv === 'rosso' ? 'text-guasto' : liv === 'arancione' ? 'text-fuori' : ''
              return (
                <li key={a.id} className={liv === 'rosso' ? 'bg-guasto/8' : liv === 'arancione' ? 'bg-fuori/8' : q > 0 ? 'bg-primario/5' : ''}>
                  <div className="flex items-center gap-3 px-3 py-2">
                    <Miniatura url={urlFoto(a.foto_path)} className="size-12" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5">
                        <span className="truncate font-medium">{a.nome}</span>
                        {liv === 'rosso' && forzati.has(a.id) && (
                          <span className="shrink-0 rounded-md bg-guasto/15 px-1.5 py-0.5 text-mini font-semibold text-guasto">forzato</span>
                        )}
                      </p>
                      <p className="truncate text-sm text-testo-tenue">{descrizioneArticolo(a) || a.codice_interno}</p>
                      <p className="text-xs text-testo-tenue">
                        {d ? (
                          <>
                            <span className={coloreLiv ? `font-semibold ${coloreLiv}` : ''}>
                              {liv === 'rosso' && `Ne mancano ${Math.max(0, q - (subnoleggiati.get(a.id) ?? 0)) - Math.max(0, d.liberi)} · `}
                              {Math.max(0, d.liberi)} liberi nelle date
                            </span>
                            {d.liberi_con_opzioni < d.liberi && ` (${Math.max(0, d.liberi_con_opzioni)} con le opzioni)`}
                            {` su ${d.posseduti} che hai`}
                            {d.subnoleggiati > 0 && ` · +${d.subnoleggiati} da sub-noleggi`}
                            {(subnoleggiati.get(a.id) ?? 0) > 0 && ` · ${subnoleggiati.get(a.id)} sub-noleggiati per questo lavoro`}
                          </>
                        ) : (
                          <span className={q > totale ? 'font-semibold text-fuori' : ''}>
                            {q > totale ? `ne hai solo ${totale}` : `${totale} in magazzino`}
                          </span>
                        )}
                        {a.prezzo_giorno_eur !== null && ` · ${formatEuro(Number(a.prezzo_giorno_eur))}/g`}
                      </p>
                    </div>
                    <Contatore valore={q} cambia={(n) => imposta(a.id, n)} colore={coloreLiv} />
                  </div>
                  {richiesta?.id === a.id && d && (
                    <div className="mx-3 mb-3 rounded-xl border border-guasto/40 bg-guasto/10 p-3 text-sm" role="alert">
                      <p>
                        Nelle date ne hai liberi solo <b>{Math.max(0, d.liberi)}</b> (su {d.posseduti} che hai) e ne vuoi <b>{richiesta.q}</b>
                        {(subnoleggiati.get(a.id) ?? 0) > 0 && ` (${subnoleggiati.get(a.id)} già sub-noleggiati)`}: ne mancano{' '}
                        <b>{Math.max(0, richiesta.q - (subnoleggiati.get(a.id) ?? 0)) - Math.max(0, d.liberi)}</b>. Li aggiungi comunque?
                      </p>
                      <p className="mt-1 text-testo-tenue">Il lavoro resterà segnato in rosso: servirà un sub-noleggio o liberare un altro lavoro.</p>
                      <div className="mt-2 flex gap-2">
                        <Pulsante variante="secondario" className="flex-1" onClick={() => setRichiesta(null)}>
                          Annulla
                        </Pulsante>
                        <Pulsante variante="pericolo" className="flex-1" onClick={forza}>
                          Aggiungi comunque
                        </Pulsante>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}

          </ul>
        </div>
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <div className="vetro pointer-events-auto mx-auto flex max-w-3xl items-center gap-3 rounded-[1.75rem] py-2.5 pl-5 pr-2.5">
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">
              {contati(nArticoli, 'articolo', 'articoli')} · {contati(nPezzi, 'pezzo', 'pezzi')}
            </p>
            <p className="text-testo-tenue">
              {nRossi > 0 ? (
                <span className="font-semibold text-guasto">{nRossi} non bastano nelle date</span>
              ) : nArancioni > 0 ? (
                <span className="font-semibold text-fuori">{nArancioni} bastano solo senza le opzioni</span>
              ) : (
                `${formatEuro(listinoGiorno)} al giorno di listino`
              )}
            </p>
          </div>
          <Pulsante caricamento={salva.isPending} disabled={!online || !modificato} onClick={conferma}>
            {online ? 'Salva' : 'Offline'}
          </Pulsante>
        </div>
      </div>
    </>
  )
}

/** Pagina a tutto schermo per scegliere il materiale di un lavoro */
export function SceltaMateriale() {
  const { id = '' } = useParams()
  const lavoro = useLavoro(id)
  const inventario = useElencoInventario()
  const l = lavoro.data
  const titolo = <Intestazione titolo="Materiale" sottotitolo={l ? `#${l.numero} · ${l.nome}` : undefined} indietro />

  if ((lavoro.isError && !l) || (inventario.isError && !inventario.data)) {
    const errore = lavoro.error ?? inventario.error
    return (
      <>
        {titolo}
        <SchermataErrore errore={errore} riprova={() => void Promise.all([lavoro.refetch(), inventario.refetch()])} />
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
  if (l && !materialeModificabile(l.stato)) {
    return (
      <>
        {titolo}
        <StatoVuoto icona={<CalendarX />} titolo="Materiale bloccato" testo="Si modifica solo con il lavoro in opzione o confermato." />
      </>
    )
  }
  if (!l || l.parziale || !inventario.data) {
    return (
      <>
        {titolo}
        <div className="space-y-2 p-4" role="status" aria-label="Caricamento">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-superficie" />
          ))}
        </div>
      </>
    )
  }
  return (
    <div className="mx-auto min-h-dvh max-w-3xl">
      {titolo}
      <Editor key={l.id} lavoro={l} inventario={inventario.data} />
    </div>
  )
}
