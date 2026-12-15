import { Camera, CameraOff, ChevronLeft, CircleAlert, CircleCheck, CircleX, Info, Minus, Plus, X } from 'lucide-react'
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AreaTesto } from '../../components/ui/AreaTesto'
import { Campo } from '../../components/ui/Campo'
import { Foglio } from '../../components/ui/Foglio'
import { Pulsante } from '../../components/ui/Pulsante'
import { colMouse, conMouse } from '../../lib/mouse'
import { useTorna } from '../../lib/torna'
import { gsap, useGSAP } from '../../lib/animazioni'
import { CampoCodice, Lettore } from '../scanner/Lettore'
import type { Segnale } from '../scanner/segnali'

/** Risultato dell'ultima scansione, mostrato sotto la fotocamera */
export type Esito = {
  /** cambia a ogni scansione: lo stesso messaggio due volte si vede comunque */
  n: number
  tipo: Segnale
  titolo: string
  testo?: string
  azioni?: { etichetta: string; fai: () => void | Promise<void>; pericolo?: boolean }[]
}

const STILE: Record<Segnale, { classi: string; icona: ReactNode }> = {
  ok: { classi: 'bg-disponibile/14', icona: <CircleCheck className="size-6 text-disponibile" /> },
  gia: { classi: 'bg-testo/[0.08]', icona: <Info className="size-6 text-testo-tenue" /> },
  avviso: { classi: 'bg-fuori/15', icona: <CircleAlert className="size-6 text-fuori" /> },
  errore: { classi: 'bg-guasto/15', icona: <CircleX className="size-6 text-guasto" /> },
}

function BannerEsito({ esito, chiudi }: { esito: Esito; chiudi: () => void }) {
  const [occupato, setOccupato] = useState<number>()
  const rif = useRef<HTMLDivElement>(null)
  const s = STILE[esito.tipo]

  // A ogni scansione il messaggio "salta": molla se va bene, scossa se c'è un problema
  useGSAP(
    () => {
      if (esito.tipo === 'errore' || esito.tipo === 'avviso') {
        gsap.to(rif.current, { keyframes: { x: [0, -9, 8, -6, 4, -2, 0] }, duration: 0.45, ease: 'none' })
        gsap.from(rif.current, { scale: 0.96, opacity: 0.4, duration: 0.3, ease: 'power2.out' })
      } else {
        gsap.from(rif.current, { scale: 0.92, y: -6, opacity: 0, duration: 0.5, ease: 'ios-molla' })
      }
      gsap.from('[data-icona-esito]', { scale: 0, rotate: -40, duration: 0.55, delay: 0.05, ease: 'back.out(2.5)' })
    },
    { dependencies: [esito.n], scope: rif },
  )

  return (
    <div ref={rif} role="status" aria-live="polite" className={`rounded-2xl p-3 ${s.classi}`}>
      <div className="flex items-start gap-2">
        <span data-icona-esito className="mt-0.5 shrink-0">
          {s.icona}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{esito.titolo}</p>
          {esito.testo && <p className="text-sm text-testo-tenue">{esito.testo}</p>}
        </div>
        <button type="button" onClick={chiudi} aria-label="Chiudi messaggio" className="-m-1 flex size-9 shrink-0 items-center justify-center rounded-full text-testo-tenue active:bg-superficie">
          <X className="size-5" />
        </button>
      </div>
      {!!esito.azioni?.length && (
        <div className="mt-2 flex flex-wrap gap-2">
          {esito.azioni.map((a, i) => (
            <Pulsante
              key={a.etichetta}
              variante={a.pericolo ? 'pericolo' : i === 0 ? 'primario' : 'secondario'}
              className="min-h-11 flex-1 text-sm"
              caricamento={occupato === i}
              disabled={occupato !== undefined}
              onClick={async () => {
                setOccupato(i)
                try {
                  await a.fai()
                } finally {
                  setOccupato(undefined)
                }
              }}
            >
              {a.etichetta}
            </Pulsante>
          ))}
        </div>
      )}
    </div>
  )
}

const CHIAVE_FOTOCAMERA = 'sessione-fotocamera'

type Props = {
  titolo: string
  sottotitolo: string
  /** "12 / 18 caricati" e barra */
  fatti: number
  totale: number
  etichetta: string
  esito: Esito | null
  chiudiEsito: () => void
  onCodice: (codice: string) => Promise<void>
  /** true = non leggere (una finestra è aperta) */
  pausa?: boolean
  filtri?: ReactNode
  barra: ReactNode
  children: ReactNode
}

/**
 * Schermata di carico o rientro: in alto fotocamera (facoltativa: si spegne
 * e si lavora a mano), esito dell'ultima scansione e avanzamento; sotto la
 * lista; in basso le azioni.
 */
export function Sessione({ titolo, sottotitolo, fatti, totale, etichetta, esito, chiudiEsito, onCodice, pausa, filtri, barra, children }: Props) {
  const torna = useTorna()
  const [fotocamera, setFotocamera] = useState(() => {
    const scelta = localStorage.getItem(CHIAVE_FOTOCAMERA)
    return scelta ? scelta !== 'no' : !colMouse // al computer di solito si scrive o si usa la pistola
  })
  const percentuale = totale ? Math.min(100, Math.round((fatti / totale) * 100)) : 0
  const completo = fatti >= totale && totale > 0
  const avanzamento = useRef<HTMLDivElement>(null)
  const numero = useRef<HTMLSpanElement>(null)
  const primaVolta = useRef(true)

  // La barra scorre morbida e il numero fa un piccolo "salto" a ogni pezzo
  useGSAP(
    () => {
      gsap.to(avanzamento.current, {
        width: `${percentuale}%`,
        backgroundColor: completo ? 'var(--c-disponibile)' : 'var(--c-primario)',
        duration: primaVolta.current ? 0.9 : 0.6,
        ease: 'ios',
      })
      if (!primaVolta.current) gsap.fromTo(numero.current, { scale: 1.2 }, { scale: 1, duration: 0.5, ease: 'ios-molla' })
      primaVolta.current = false
    },
    { dependencies: [percentuale, fatti, completo] },
  )

  function cambiaFotocamera() {
    localStorage.setItem(CHIAVE_FOTOCAMERA, fotocamera ? 'no' : 'si')
    setFotocamera(!fotocamera)
  }

  return (
    <div className="mx-auto min-h-dvh max-w-3xl pb-40">
      <div className="pt-safe sticky top-0 z-20 border-b border-bordo bg-sfondo/80 backdrop-blur-xl backdrop-saturate-150">
        <div className="flex min-h-14 items-center gap-2 px-3">
          <button type="button" onClick={torna} aria-label="Indietro" className="vetro flex size-11 shrink-0 items-center justify-center rounded-full text-testo lg:w-auto lg:gap-1 lg:pr-5 lg:pl-3">
            <ChevronLeft className="size-6" strokeWidth={2.4} />
            <span className="hidden text-[16px] font-semibold lg:inline">Indietro</span>
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[17px] font-semibold">{titolo}</h1>
            <p className="truncate text-sm text-testo-tenue">{sottotitolo}</p>
          </div>
          <button
            type="button"
            onClick={cambiaFotocamera}
            aria-pressed={fotocamera}
            aria-label={fotocamera ? 'Spegni la fotocamera' : 'Accendi la fotocamera'}
            className={`flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold ${fotocamera ? 'bg-primario/15 text-primario' : 'bg-testo/[0.08] text-testo-tenue'}`}
          >
            {fotocamera ? <Camera className="size-5" /> : <CameraOff className="size-5" />}
            {fotocamera ? 'Spegni fotocamera' : 'Usa fotocamera'}
          </button>
        </div>

        <div className="space-y-2 px-4 pb-3">
          {fotocamera ? (
            <Lettore onCodice={onCodice} pausa={pausa} forma="basso" />
          ) : (
            <CampoCodice onCodice={onCodice} segnaposto="Codice (o pistola barcode)" />
          )}
          {esito && <BannerEsito esito={esito} chiudi={chiudiEsito} />}
          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span>
                <span ref={numero} className="inline-block origin-left text-[20px] font-bold tabular-nums">
                  {fatti} / {totale}
                </span>{' '}
                {etichetta}
              </span>
              <span className={`tabular-nums ${completo ? 'font-semibold text-disponibile' : 'text-testo-tenue'}`}>{percentuale}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-testo/[0.1]" role="progressbar" aria-valuemin={0} aria-valuemax={totale} aria-valuenow={fatti} aria-label={etichetta}>
              <div ref={avanzamento} className="h-full w-0 rounded-full bg-primario" />
            </div>
          </div>
        </div>
      </div>

      {filtri && <div className="px-4 pt-3">{filtri}</div>}
      <div className="p-4">{children}</div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <div className="vetro pointer-events-auto mx-auto max-w-3xl rounded-[1.75rem] p-2.5">{barra}</div>
      </div>
    </div>
  )
}

/** − 18 / 20 + per gli articoli a quantità; tocco sul numero = lo scrivi */
export function Contatore({
  valore,
  totale,
  cambia,
  disabilitato,
  etichetta,
}: {
  valore: number
  totale: number
  cambia: (delta: number) => Promise<void>
  disabilitato?: boolean
  etichetta: string
}) {
  const [occupato, setOccupato] = useState(false)

  async function esegui(delta: number) {
    if (!delta) return
    setOccupato(true)
    try {
      await cambia(delta)
    } finally {
      setOccupato(false)
    }
  }

  function scrivi() {
    const testo = window.prompt(`${etichetta}: quanti? (su ${totale})`, String(valore))
    if (testo === null) return
    const n = Number(testo.trim())
    if (!Number.isInteger(n) || n < 0) return
    void esegui(n - valore)
  }

  const blocca = disabilitato || occupato
  return (
    <div className="flex items-center gap-1" aria-busy={occupato}>
      <button
        type="button"
        aria-label={`Uno in meno (${etichetta})`}
        disabled={blocca || valore <= 0}
        onClick={() => void esegui(-1)}
        className="flex size-11 items-center justify-center rounded-full bg-testo/[0.08] active:bg-testo/[0.14] disabled:opacity-35"
      >
        <Minus className="size-5" />
      </button>
      <button
        type="button"
        onClick={scrivi}
        disabled={blocca}
        aria-label={`${etichetta}: ${valore} su ${totale}. ${conMouse('Tocca')} per scrivere il numero`}
        className={`min-w-18 rounded-xl px-2 py-1.5 text-center font-bold tabular-nums ${valore >= totale ? 'text-disponibile' : ''}`}
      >
        {valore} <span className="font-normal text-testo-tenue">/ {totale}</span>
      </button>
      <button
        type="button"
        aria-label={`Uno in più (${etichetta})`}
        disabled={blocca}
        onClick={() => void esegui(1)}
        className="flex size-11 items-center justify-center rounded-full bg-testo/[0.08] active:bg-testo/[0.14] disabled:opacity-35"
      >
        <Plus className="size-5" />
      </button>
    </div>
  )
}

/** Finestra in basso per segnalare un danno al rientro */
export function FinestraDanno({
  cosa,
  massimo,
  conferma,
  chiudi,
}: {
  /** "AUD-0004-07 · SM58" o "Cavo XLR 10 m" */
  cosa: string
  /** solo per gli articoli a quantità: quanti al massimo */
  massimo?: number
  conferma: (problema: string, quantita: number) => Promise<void>
  chiudi: () => void
}) {
  const [problema, setProblema] = useState('')
  const [quantita, setQuantita] = useState('1')
  const [occupato, setOccupato] = useState(false)
  const n = Number(quantita)
  const valido = problema.trim() !== '' && (massimo === undefined || (Number.isInteger(n) && n >= 1 && n <= massimo))

  async function invia(e: FormEvent) {
    e.preventDefault()
    if (!valido) return
    setOccupato(true)
    try {
      await conferma(problema.trim(), massimo === undefined ? 1 : n)
      chiudi()
    } finally {
      setOccupato(false)
    }
  }

  return (
    <Foglio etichetta="Segnala danno" chiudi={chiudi}>
      {(esci) => (
      <form onSubmit={invia}>
        <div className="space-y-4 px-4 pb-4 pt-1">
          <div>
            <h2 className="text-[22px] font-bold tracking-tight">Segnala danno</h2>
            <p className="text-sm text-testo-tenue">{cosa} · si apre una riparazione collegata al lavoro</p>
          </div>
          {massimo !== undefined && (
            <Campo
              etichetta={`Quanti sono danneggiati (al massimo ${massimo})`}
              inputMode="numeric"
              value={quantita}
              onChange={(e) => setQuantita(e.target.value.replace(/\D/g, ''))}
            />
          )}
          <AreaTesto etichetta="Cosa non va" placeholder="es. connettore rotto, non si accende" value={problema} onChange={(e) => setProblema(e.target.value)} autoFocus />
          <div className="grid grid-cols-2 gap-2">
            <Pulsante variante="fantasma" onClick={esci}>
              Annulla
            </Pulsante>
            <Pulsante type="submit" variante="pericolo" caricamento={occupato} disabled={!valido}>
              Segnala
            </Pulsante>
          </div>
        </div>
      </form>
      )}
    </Foglio>
  )
}
