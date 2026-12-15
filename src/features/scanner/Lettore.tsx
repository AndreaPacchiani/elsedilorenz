import { colMouse } from '../../lib/mouse'
import { CameraOff, Flashlight, FlashlightOff, LoaderCircle, Search, ShieldAlert } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Pulsante } from '../../components/ui/Pulsante'
import { preparaRilevatore } from './rilevatore'

type StatoCamera = 'avvio' | 'attiva' | 'non-sicura' | 'negata' | 'assente' | 'errore'

const PAUSA_TRA_LETTURE_MS = 120
/** Lo stesso codice davanti alla fotocamera non si rilegge per questo tempo */
const IGNORA_RIPETIZIONE_MS = 2500

/** Spiegazione quando la fotocamera non parte */
function AvvisoCamera({ stato, riprova }: { stato: StatoCamera; riprova: () => void }) {
  const testi: Partial<Record<StatoCamera, { titolo: string; testo: string }>> = {
    'non-sicura': {
      titolo: 'Fotocamera non disponibile qui',
      testo:
        'Il browser permette la fotocamera solo sulle pagine sicure (https), come l\'app pubblicata online. Intanto puoi scrivere il codice.',
    },
    negata: {
      titolo: 'Permesso fotocamera negato',
      testo:
        colMouse
        ? 'Puoi scrivere il codice. Per usare la fotocamera: clicca il lucchetto accanto all\'indirizzo della pagina, consenti la fotocamera e poi premi Riprova.'
        : 'Consenti l\'uso della fotocamera nelle impostazioni del browser (su iPhone: Impostazioni → Safari → Fotocamera), poi riprova.',
    },
    assente: { titolo: 'Nessuna fotocamera trovata', testo: 'Puoi scrivere il codice.' },
    errore: { titolo: 'La fotocamera non è partita', testo: 'Forse è usata da un\'altra app. Chiudila e riprova.' },
  }
  const t = testi[stato]
  if (!t) return null
  return (
    <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
      {stato === 'negata' ? <ShieldAlert className="size-10" /> : <CameraOff className="size-10" />}
      <p className="font-semibold">{t.titolo}</p>
      <p className="text-sm text-white/75">{t.testo}</p>
      {stato !== 'non-sicura' && stato !== 'assente' && (
        <Pulsante variante="secondario" onClick={riprova}>
          Riprova
        </Pulsante>
      )}
    </div>
  )
}

type Props = {
  /** Chiamata a ogni codice letto; la lettura successiva aspetta che finisca */
  onCodice: (codice: string) => void | Promise<void>
  /** true = la fotocamera resta accesa ma non legge (es. una finestra aperta) */
  pausa?: boolean
  /** Forma del riquadro: quadrato per lo scanner, basso per carico e rientro */
  forma?: 'quadrato' | 'basso'
}

/** Fotocamera sempre accesa che legge QR e codici a barre in continuo */
export function Lettore({ onCodice, pausa = false, forma = 'quadrato' }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const flusso = useRef<MediaStream | null>(null)
  const ultimo = useRef<{ codice: string; quando: number }>({ codice: '', quando: 0 })
  const occupato = useRef(false)
  // letti dalla lettura continua senza riavviare la fotocamera quando cambiano
  const callback = useRef(onCodice)
  const inPausa = useRef(pausa)
  useEffect(() => {
    callback.current = onCodice
    inPausa.current = pausa
  }, [onCodice, pausa])

  const [stato, setStato] = useState<StatoCamera>('avvio')
  const [torcia, setTorcia] = useState<boolean | null>(null) // null = non disponibile
  const [tentativo, setTentativo] = useState(0)

  useEffect(() => {
    let fermato = false
    let timer = 0

    async function avvia() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setStato('non-sicura')
        return
      }
      setStato('avvio')
      try {
        const [rilevatore, stream] = await Promise.all([
          preparaRilevatore(),
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          }),
        ])
        if (fermato) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        flusso.current = stream
        const el = video.current!
        el.srcObject = stream
        await el.play()
        setStato('attiva')

        const traccia = stream.getVideoTracks()[0]
        const capacita = traccia.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean }
        setTorcia(capacita?.torch ? false : null)

        const leggi = async () => {
          if (fermato) return
          if (!occupato.current && !inPausa.current && el.readyState >= 2) {
            occupato.current = true
            try {
              const codici = await rilevatore.detect(el)
              const letto = codici[0]?.rawValue?.trim()
              const adesso = Date.now()
              if (letto && !(letto === ultimo.current.codice && adesso - ultimo.current.quando < IGNORA_RIPETIZIONE_MS)) {
                ultimo.current = { codice: letto, quando: adesso }
                await callback.current(letto)
                ultimo.current.quando = Date.now()
              }
            } catch {
              // un fotogramma non leggibile o un errore già mostrato: si va avanti
            } finally {
              occupato.current = false
            }
          }
          if (!fermato) timer = window.setTimeout(leggi, PAUSA_TRA_LETTURE_MS)
        }
        void leggi()
      } catch (e) {
        if (fermato) return
        const nome = e instanceof DOMException ? e.name : ''
        setStato(nome === 'NotAllowedError' ? 'negata' : nome === 'NotFoundError' || nome === 'OverconstrainedError' ? 'assente' : 'errore')
      }
    }

    void avvia()
    return () => {
      fermato = true
      window.clearTimeout(timer)
      flusso.current?.getTracks().forEach((t) => t.stop())
      flusso.current = null
    }
  }, [tentativo])

  async function cambiaTorcia() {
    const traccia = flusso.current?.getVideoTracks()[0]
    if (!traccia || torcia === null) return
    try {
      await traccia.applyConstraints({ advanced: [{ torch: !torcia } as MediaTrackConstraintSet] })
      setTorcia(!torcia)
    } catch {
      setTorcia(null)
    }
  }

  return (
    <div
      className={`relative mx-auto w-full overflow-hidden bg-black ${forma === 'quadrato' ? 'aspect-square max-w-md rounded-3xl' : 'aspect-[16/9] max-h-56 rounded-2xl'}`}
    >
      <video ref={video} playsInline muted autoPlay className={`size-full object-cover ${stato === 'attiva' ? '' : 'invisible'}`} />

      {stato === 'attiva' && (
        <>
          {/* mirino */}
          <div
            className={`pointer-events-none absolute rounded-2xl border-4 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] ${pausa ? 'border-white/30' : 'border-white/85'} ${forma === 'quadrato' ? 'inset-[18%]' : 'inset-y-[14%] inset-x-[30%]'}`}
          />
          {torcia !== null && (
            <button
              type="button"
              onClick={() => void cambiaTorcia()}
              aria-label={torcia ? 'Spegni torcia' : 'Accendi torcia'}
              aria-pressed={torcia}
              className={`absolute bottom-3 right-3 flex size-12 items-center justify-center rounded-full ${torcia ? 'bg-white text-black' : 'bg-black/55 text-white'}`}
            >
              {torcia ? <Flashlight className="size-6" /> : <FlashlightOff className="size-6" />}
            </button>
          )}
        </>
      )}

      {stato === 'avvio' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/80" role="status">
          <LoaderCircle className="size-8 animate-spin" />
          Avvio fotocamera…
        </div>
      )}
      {stato !== 'attiva' && stato !== 'avvio' && (
        <div className="absolute inset-0 overflow-y-auto">
          <AvvisoCamera stato={stato} riprova={() => setTentativo((n) => n + 1)} />
        </div>
      )}
    </div>
  )
}

/** Codice scritto a mano o sparato da una pistola barcode Bluetooth (se onCodice restituisce false il testo resta, per correggerlo) */
export function CampoCodice({
  onCodice,
  segnaposto = 'es. LUC-0001-03 o numero di serie',
}: {
  onCodice: (codice: string) => Promise<unknown> | void
  segnaposto?: string
}) {
  const [codice, setCodice] = useState('')
  const [occupato, setOccupato] = useState(false)

  async function invia(e: FormEvent) {
    e.preventDefault()
    const c = codice.trim()
    if (!c) return
    setOccupato(true)
    try {
      if ((await onCodice(c)) !== false) setCodice('')
    } finally {
      setOccupato(false)
    }
  }

  return (
    <form onSubmit={invia} className="flex gap-2">
      <input
        value={codice}
        onChange={(e) => setCodice(e.target.value)}
        placeholder={segnaposto}
        aria-label="Codice"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        className="h-13 min-w-0 flex-1 rounded-xl border border-transparent bg-superficie-2 px-4 font-mono text-testo outline-none placeholder:font-sans placeholder:text-testo-tenue/70 focus:border-primario focus:ring-2 focus:ring-primario/30"
      />
      <Pulsante type="submit" aria-label="Invia codice" caricamento={occupato} disabled={!codice.trim()} icona={<Search className="size-5" />}>
        <span className="hidden lg:inline">Cerca</span>
      </Pulsante>
    </form>
  )
}
