import { ArrowUp, Navigation2, Pause } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent as PE, type RefObject } from 'react'
import { colMouse } from '../../lib/mouse'
import { fermo, type Comandi, type Punteggio } from './camminata'

/**
 * I comandi del giochino «Cammina», come nei giochi in prima persona che si conoscono già:
 * sul telefono la levetta nasce sotto il pollice sinistro e col destro si gira la visuale;
 * sul PC si guarda col mouse e si cammina con W A S D. Tutto finisce in «comandi».
 */

const orologio = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** raggio della levetta, in pixel: più in là si corre */
const RAGGIO = 52
const CORRE = RAGGIO * 1.35
/** radianti per pixel */
const DITO = { x: 0.0075, y: 0.005 }
const MOUSE = 0.0024

const TASTI: Record<string, [keyof Comandi, number | boolean]> = {
  KeyW: ['avanti', 1],
  ArrowUp: ['avanti', 1],
  KeyS: ['avanti', -1],
  ArrowDown: ['avanti', -1],
  KeyD: ['lato', 1],
  KeyA: ['lato', -1],
  ArrowRight: ['gira', 1],
  ArrowLeft: ['gira', -1],
  ShiftLeft: ['corri', true],
  ShiftRight: ['corri', true],
  Space: ['salta', true],
}

type Props = { comandi: RefObject<Comandi>; punti: Punteggio | null; aggancia: () => void; ricomincia: () => void; esci: () => void }

export function Passeggiata({ comandi, punti, aggancia, ricomincia, esci }: Props) {
  const [pausa, setPausa] = useState(false)
  /** si gioca col dito: levetta e salto a schermo */
  const [tocco, setTocco] = useState(!colMouse)
  const [capito, setCapito] = useState(false)
  const levetta = useRef<{ id: number; x: number; y: number } | null>(null)
  const sguardo = useRef<{ id: number; x: number; y: number } | null>(null)
  const base = useRef<HTMLDivElement>(null)
  const pomello = useRef<HTMLDivElement>(null)
  const riprendi = useRef<HTMLButtonElement>(null)

  const metti = (x: Partial<Comandi>) => Object.assign(comandi.current, x)
  const gira = (dx: number, dy: number, quanto: { x: number; y: number }) => {
    const c = comandi.current
    metti({ giraOra: c.giraOra + dx * quanto.x, alzaOra: c.alzaOra - dy * quanto.y })
  }
  const lasciaLevetta = () => {
    levetta.current = null
    metti({ avanti: 0, lato: 0, corri: false })
    if (base.current) base.current.style.cssText = ''
    if (pomello.current) pomello.current.style.transform = ''
    base.current?.removeAttribute('data-corre')
  }
  const ferma = (si: boolean) => {
    lasciaLevetta()
    sguardo.current = null
    Object.assign(comandi.current, fermo(), { pausa: si })
    setPausa(si)
  }
  const via = () => {
    ferma(false)
    if (!tocco) aggancia()
  }

  const azioni = useRef({ ferma, esci, pausa })
  useEffect(() => {
    azioni.current = { ferma, esci, pausa }
  })
  useEffect(() => {
    if (pausa) riprendi.current?.focus()
  }, [pausa])

  useEffect(() => {
    const premuti = new Set<string>()
    const scrivi = (campo: keyof Comandi) => {
      let v: number | boolean = campo === 'corri' || campo === 'salta' ? false : 0
      for (const t of premuti) {
        const [c, x] = TASTI[t]
        if (c === campo) v = typeof x === 'number' ? Math.max(-1, Math.min(1, Number(v) + x)) : x
      }
      Object.assign(comandi.current, { [campo]: v })
    }
    // prima dell'editor: qui Spazio, frecce ed Esc sono del gioco
    const tasto = (e: KeyboardEvent) => {
      const a = azioni.current
      if (e.code === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        // col mouse agganciato il primo Esc lo prende il browser, e la pausa arriva da «sganciato»
        if (e.type === 'keydown' && !e.repeat) {
          if (a.pausa) a.esci()
          else a.ferma(true)
        }
        return
      }
      if (e.ctrlKey || e.metaKey) return
      // in pausa la tastiera serve ai pulsanti, ma non deve arrivare all'editor
      if (a.pausa) return e.stopPropagation()
      if (!(e.code in TASTI)) return
      e.preventDefault()
      e.stopPropagation()
      if (e.type === 'keydown') {
        premuti.add(e.code)
        setCapito(true)
      } else premuti.delete(e.code)
      scrivi(TASTI[e.code][0])
    }
    const mouse = (e: MouseEvent) => {
      if (!document.pointerLockElement || azioni.current.pausa) return
      // ogni tanto il browser manda un salto enorme: si taglia
      const t = (v: number) => Math.max(-120, Math.min(120, v))
      comandi.current.giraOra += t(e.movementX) * MOUSE
      comandi.current.alzaOra -= t(e.movementY) * MOUSE
    }
    const sganciato = () => {
      if (document.pointerLockElement) return
      premuti.clear()
      azioni.current.ferma(true)
    }
    const perso = () => {
      premuti.clear()
      azioni.current.ferma(true)
    }
    window.addEventListener('keydown', tasto, true)
    window.addEventListener('keyup', tasto, true)
    window.addEventListener('blur', perso)
    document.addEventListener('mousemove', mouse)
    document.addEventListener('pointerlockchange', sganciato)
    const c = comandi.current
    return () => {
      Object.assign(c, fermo())
      window.removeEventListener('keydown', tasto, true)
      window.removeEventListener('keyup', tasto, true)
      window.removeEventListener('blur', perso)
      document.removeEventListener('mousemove', mouse)
      document.removeEventListener('pointerlockchange', sganciato)
    }
  }, [comandi])

  const giu = (e: PE<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const dito = e.pointerType !== 'mouse'
    setTocco(dito)
    if (!dito) aggancia()
    const p = { id: e.pointerId, x: e.clientX, y: e.clientY }
    if (dito && e.clientX < window.innerWidth * 0.45 && !levetta.current) {
      levetta.current = p
      setCapito(true)
      if (base.current) base.current.style.cssText = `left:${p.x - RAGGIO}px;top:${p.y - RAGGIO}px;bottom:auto;opacity:1`
    } else sguardo.current ??= p
  }
  const muovi = (e: PE<HTMLDivElement>) => {
    const l = levetta.current
    if (l?.id === e.pointerId) {
      const [dx, dy] = [e.clientX - l.x, e.clientY - l.y]
      const d = Math.hypot(dx, dy)
      // poco movimento, passo lento; a fondo, passo pieno; oltre il bordo, corsa
      const forza = d < 6 ? 0 : Math.min(1, d / (RAGGIO * 0.8))
      const corri = d > CORRE
      metti({ lato: d ? (dx / d) * forza : 0, avanti: d ? (-dy / d) * forza : 0, corri })
      const k = d ? Math.min(1, RAGGIO / d) : 0
      if (pomello.current) pomello.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`
      base.current?.toggleAttribute('data-corre', corri)
      return
    }
    const s = sguardo.current
    if (s?.id !== e.pointerId || document.pointerLockElement) return
    gira(e.clientX - s.x, e.clientY - s.y, DITO)
    sguardo.current = { id: s.id, x: e.clientX, y: e.clientY }
  }
  const su = (e: PE<HTMLDivElement>) => {
    if (levetta.current?.id === e.pointerId) lasciaLevetta()
    if (sguardo.current?.id === e.pointerId) sguardo.current = null
  }

  const finito = !!punti && punti.tutti > 0 && punti.presi === punti.tutti
  return (
    <>
      <div className="absolute inset-0 touch-none select-none" onPointerDown={giu} onPointerMove={muovi} onPointerUp={su} onPointerCancel={su} onContextMenu={(e) => e.preventDefault()} />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button type="button" aria-label="Pausa" onClick={() => (document.pointerLockElement ? document.exitPointerLock() : ferma(true))} className="pointer-events-auto flex size-11 items-center justify-center rounded-full bg-[#151922]/70 ring-1 ring-white/15">
          <Pause className="size-5" />
        </button>
        {punti && (
          <p role="status" className="flex min-h-11 items-center gap-3 rounded-full bg-[#151922]/70 px-4 text-[15px] font-semibold tabular-nums ring-1 ring-white/15">
            {finito ? (
              `Trovati tutti in ${orologio(punti.secondi)}!`
            ) : punti.tutti ? (
              <>
                <span>Pass {punti.presi} di {punti.tutti}</span>
                <span className="text-white/70">{orologio(punti.secondi)}</span>
                {punti.vicino && (
                  <span className="flex items-center gap-1.5 text-[#facc15]">
                    {/* l'icona nasce verso l'alto = davanti */}
                    <Navigation2 className="size-4 fill-current" style={{ transform: `rotate(${punti.vicino.verso}rad)` }} aria-label="Il pass più vicino" />
                    {Math.round(punti.vicino.metri)} m
                  </span>
                )}
              </>
            ) : (
              'Cammina dove vuoi'
            )}
          </p>
        )}
        <span className="w-11" />
      </div>

      {tocco && !pausa && (
        <>
          <div ref={base} className="group pointer-events-none absolute bottom-[calc(2.5rem+env(safe-area-inset-bottom))] left-10 size-26 rounded-full border-2 border-white/35 bg-black/20 opacity-70 data-corre:border-[#facc15]">
            <div ref={pomello} className="absolute top-1/2 left-1/2 -mt-6 -ml-6 size-12 rounded-full bg-white/80 group-data-corre:bg-[#facc15]" />
          </div>
          <button
            type="button"
            aria-label="Salta"
            className="absolute right-8 bottom-[calc(2.5rem+env(safe-area-inset-bottom))] flex size-18 touch-none items-center justify-center rounded-full border-2 border-white/35 bg-black/30 select-none active:bg-white/30"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              metti({ salta: true })
              sguardo.current ??= { id: e.pointerId, x: e.clientX, y: e.clientY }
            }}
            // senza alzare il pollice dal salto si può anche girare la visuale
            onPointerMove={(e) => {
              const s = sguardo.current
              if (s?.id !== e.pointerId) return
              gira(e.clientX - s.x, e.clientY - s.y, DITO)
              sguardo.current = { id: s.id, x: e.clientX, y: e.clientY }
            }}
            onPointerUp={(e) => {
              metti({ salta: false })
              if (sguardo.current?.id === e.pointerId) sguardo.current = null
            }}
            onPointerCancel={(e) => {
              metti({ salta: false })
              if (sguardo.current?.id === e.pointerId) sguardo.current = null
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <ArrowUp className="size-8" />
          </button>
        </>
      )}

      {!capito && !pausa && (
        <p className={`pointer-events-none absolute inset-x-6 text-center text-[15px] font-semibold [text-shadow:0_1px_4px_#000] ${tocco ? 'bottom-44 landscape:bottom-10' : 'bottom-10'}`}>
          {tocco ? (
            <>A sinistra cammini, a destra guardi.<br />Spingi la levetta a fondo per correre.</>
          ) : (
            'Muovi il mouse per guardare · W A S D per camminare · Maiusc corri · Spazio salta · Esc pausa'
          )}
        </p>
      )}

      {pausa && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-6" role="dialog" aria-label="Pausa">
          <div className="flex w-full max-w-72 flex-col gap-3">
            <p className="mb-2 text-center text-2xl font-bold">Pausa</p>
            <button ref={riprendi} type="button" onClick={via} className="min-h-12 rounded-full bg-white font-semibold text-[#151922]">
              Continua
            </button>
            <button
              type="button"
              onClick={() => {
                ferma(false)
                ricomincia()
              }}
              className="min-h-12 rounded-full bg-white/15 font-semibold"
            >
              Ricomincia
            </button>
            <button type="button" onClick={esci} className="min-h-12 rounded-full bg-white/15 font-semibold">
              Esci
            </button>
            <p className="mt-2 text-center text-sm text-white/75">
              {tocco ? 'Pollice sinistro cammina, a fondo corre. Pollice destro guarda.' : 'Mouse guarda · W A S D o frecce cammina · Maiusc corri · Spazio salta'}
            </p>
          </div>
        </div>
      )}
    </>
  )
}
