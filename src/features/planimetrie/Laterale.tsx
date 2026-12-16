import { ChevronDown, Square, X, type LucideIcon } from 'lucide-react'
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type PointerEvent as PE, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { Foglio } from '../../components/ui/Foglio'
import { gsap } from '../../lib/animazioni'
import { conMouse } from '../../lib/mouse'
import { LARGHEZZA_MINIMA, binario, Laterale, altezzaPannello, larghezzaPannello, stretta, type Colonna, type StatoColonna } from './contestoLaterale'

type Props = {
  /** nome fisso del pannello nella colonna (uno per tipo: «elemento», «allestimento»…) */
  chiave: string
  /** titolo in cima, nome sull'icona e per i lettori di schermo */
  etichetta: string
  /** icona nella barra (per i pannelli che non ci sono già) */
  icona?: LucideIcon
  /** chiamata alla chiusura (X, Esc o dal contenuto) */
  chiudi: () => void
  /** contenuto; se è una funzione riceve «esci» per chiudere il pannello */
  children: ReactNode | ((esci: () => void) => ReactNode)
  /** come un foglio: finché si vede, i tasti dell'editor (Canc, Ctrl+Z) non agiscono sul disegno */
  modale?: boolean
  /** non riapre la colonna se l'utente l'ha ridotta (l'elemento scelto: si tocca e si sposta in pace) */
  discreto?: boolean
  /** quando cambia, il contenuto rientra con una dissolvenza (es. un altro elemento scelto) */
  cambio?: string
}

const useStato = (c: Colonna) => useSyncExternalStore(c.ascolta, c.get)

/**
 * Pannello nella colonna dell'editor (vedi contestoLaterale.ts). Fuori
 * dall'editor (nessuna colonna) è un foglio dal basso.
 */
export function PannelloLaterale(p: Props) {
  const { slot, colonna } = useContext(Laterale)
  if (!slot || !colonna) return <Foglio etichetta={p.etichetta} chiudi={p.chiudi}>{p.children}</Foglio>
  return createPortal(<Scheda {...p} colonna={colonna} slot={slot} />, slot)
}

function Scheda({ chiave, etichetta, icona, chiudi, children, modale = false, discreto = false, cambio, colonna, slot }: Props & { colonna: Colonna; slot: HTMLElement }) {
  const stato = useStato(colonna)
  const visibile = stato.attivo === chiave
  const radice = useRef<HTMLDivElement>(null)
  const chiudiRif = useRef(chiudi)
  const esci = useCallback(() => chiudiRif.current(), [])
  // nome e icona di partenza: dopo si aggiornano senza registrarsi di nuovo
  const partenza = useRef({ etichetta, icona, discreto })

  useEffect(() => {
    chiudiRif.current = chiudi
  })

  // si registra aprendosi; chiudendosi lascia una copia che esce con la colonna
  useLayoutEffect(() => {
    const nodo = radice.current
    const p = partenza.current
    colonna.registra({ id: chiave, etichetta: p.etichetta, icona: p.icona, esci }, p.discreto)
    return () => {
      const st = colonna.get()
      const copia = nodo && st.attivo === chiave && st.aperto ? (nodo.cloneNode(true) as HTMLElement) : null
      const scorso = nodo?.scrollTop ?? 0
      colonna.togli(chiave)
      // (in sviluppo React smonta e rimonta per prova: lì il nodo resta e la copia non serve)
      if (copia && nodo) queueMicrotask(() => !nodo.isConnected && colonna.fantasma(copia, scorso))
    }
  }, [colonna, chiave, esci])

  useEffect(() => {
    colonna.aggiorna(chiave, { etichetta, icona })
  }, [colonna, chiave, etichetta, icona])

  // diventando visibile (o con un altro elemento scelto) il contenuto entra morbido
  useLayoutEffect(() => {
    const n = radice.current
    if (!visibile || !n) return
    const tel = stretta(colonna.get())
    const t = gsap.fromTo(n, { autoAlpha: 0, x: tel ? 0 : 16, y: tel ? 10 : 0 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.34, ease: 'ios', clearProps: 'opacity,visibility,transform' })
    return () => {
      t.kill()
    }
  }, [visibile, cambio, colonna])

  const contenuto = typeof children === 'function' ? children(chiudi) : children

  return (
    <div
      ref={radice}
      hidden={!visibile}
      role="region"
      aria-label={etichetta}
      data-modale={(modale && visibile && stato.aperto) || undefined}
      className="@container absolute inset-0 overflow-y-auto overscroll-contain pb-4"
    >
      <Laterale.Provider value={{ slot, colonna, dentro: true }}>{contenuto}</Laterale.Provider>
    </div>
  )
}

// ---------------------------------------------------------------------
// La colonna: barra delle icone e cornice del pannello
// ---------------------------------------------------------------------

export type VoceColonna = {
  /** la «chiave» del pannello che apre */
  id: string
  nome: string
  icona: LucideIcon
  /** apre il pannello quando non è già aperto */
  apri?: () => void
  /** spenta, con il motivo (es. «Tocca un elemento sulla pianta») */
  spenta?: string
}

/**
 * La colonna dei pannelli, sopra la zona del disegno (pianta o 3D): barra
 * delle icone a destra e il pannello visibile, a metà pagina.
 */
export function ColonnaPannelli({ colonna, voci, setSlot }: { colonna: Colonna; voci: VoceColonna[]; setSlot: (n: HTMLDivElement | null) => void }) {
  const s = useStato(colonna)
  const zona = useRef<HTMLDivElement>(null)
  const cornice = useRef<HTMLDivElement>(null)
  const fantasmi = useRef<HTMLDivElement>(null)
  const tel = stretta(s)
  const visibile = s.aperto && s.attivo !== null
  const larghezza = larghezzaPannello(s)
  const altezza = altezzaPannello(s, s.altezza)
  const attivo = s.aperti.find((p) => p.id === s.attivo) ?? null
  // il titolo resta mentre il pannello esce
  const [titolo, setTitolo] = useState('')
  if (attivo && attivo.etichetta !== titolo) setTitolo(attivo.etichetta)

  // misura della zona del disegno
  useLayoutEffect(() => {
    const n = zona.current
    if (!n) return
    const r = n.getBoundingClientRect()
    colonna.setArea({ l: Math.round(r.width), h: Math.round(r.height) })
    const ro = new ResizeObserver(([e]) => colonna.setArea({ l: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }))
    ro.observe(n)
    return () => ro.disconnect()
  }, [colonna])

  // misure del pannello (fuori da React: così trascinamento e molle non litigano con i render)
  const trascinando = useRef(false)
  useLayoutEffect(() => {
    const c = cornice.current
    if (!c || trascinando.current) return
    gsap.set(c, tel ? { width: 'auto', height: altezza } : { width: larghezza, height: 'auto' })
  }, [tel, larghezza, altezza])

  // apertura e chiusura: di lato si «srotola» dalla barra, sul telefono sale dal basso
  const eraVisibile = useRef(false)
  useLayoutEffect(() => {
    const c = cornice.current
    if (!c) return
    if (visibile && !eraVisibile.current) {
      gsap.killTweensOf(c)
      fantasmi.current?.replaceChildren()
      gsap.set(c, { display: 'flex' })
      if (tel) gsap.fromTo(c, { y: c.offsetHeight + 24 }, { y: 0, duration: 0.52, ease: 'ios', clearProps: 'transform' })
      else gsap.fromTo(c, { clipPath: 'inset(0% 0% 0% 100% round 22px)', x: 28 }, { clipPath: 'inset(0% 0% 0% 0% round 22px)', x: 0, duration: 0.55, ease: 'ios', clearProps: 'clipPath,transform' })
    } else if (!visibile && eraVisibile.current) {
      gsap.killTweensOf(c)
      const fine = () => {
        // via le tracce dell'uscita; l'altezza torna quella scelta (la maniglia può averla cambiata)
        const st = colonna.get()
        gsap.set(c, { display: 'none', clearProps: 'clipPath,transform', ...(stretta(st) ? { height: altezzaPannello(st, st.altezza) } : {}) })
        fantasmi.current?.replaceChildren()
      }
      if (tel) gsap.to(c, { y: c.offsetHeight + 24, duration: 0.3, ease: 'power2.in', onComplete: fine })
      else gsap.to(c, { clipPath: 'inset(0% 0% 0% 100% round 22px)', x: 28, duration: 0.32, ease: 'power2.in', onComplete: fine })
    }
    eraVisibile.current = visibile
  }, [visibile, tel, colonna])

  // il pannello appena chiuso esce insieme alla colonna (se non ne resta un altro da mostrare)
  useEffect(() => {
    colonna.suFantasma((copia, scorso) => {
      const st = colonna.get()
      const f = fantasmi.current
      if (!f || (st.aperto && st.attivo !== null)) return
      copia.hidden = false
      copia.removeAttribute('role')
      copia.removeAttribute('data-modale')
      f.replaceChildren(copia)
      copia.scrollTop = scorso
    })
    return () => colonna.suFantasma(null)
  }, [colonna])

  // Esc chiude il pannello che si vede (non se sopra c'è un foglio)
  useEffect(() => {
    const tasto = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const st = colonna.get()
      if (!st.aperto || !st.attivo || document.querySelector('[aria-modal="true"]')) return
      e.stopPropagation()
      st.aperti.find((p) => p.id === st.attivo)?.esci()
    }
    window.addEventListener('keydown', tasto, true)
    return () => window.removeEventListener('keydown', tasto, true)
  }, [colonna])

  // ----- bordo da trascinare (di lato) -----
  const bordo = useRef<{ x0: number; w0: number; dito: number } | null>(null)
  const giuBordo = (e: PE<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const c = cornice.current
    if (!c) return
    bordo.current = { x0: e.clientX, w0: c.offsetWidth, dito: e.pointerId }
    trascinando.current = true
    gsap.killTweensOf(c)
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const muoviBordo = (e: PE<HTMLElement>) => {
    const b = bordo.current
    if (!b || b.dito !== e.pointerId) return
    const max = larghezzaPannello({ area: s.area, larghezza: 1 })
    gsap.set(cornice.current, { width: Math.min(max, Math.max(LARGHEZZA_MINIMA, b.w0 + b.x0 - e.clientX)) })
  }
  const suBordo = (e: PE<HTMLElement>) => {
    const b = bordo.current
    const c = cornice.current
    if (!b || b.dito !== e.pointerId || !c) return
    bordo.current = null
    const w = c.offsetWidth
    // vicino a un terzo, a metà o a due terzi della pagina si ferma lì
    const punti = [1 / 3, 1 / 2, 2 / 3].map((f) => larghezzaPannello({ area: s.area, larghezza: f }))
    const fine = punti.find((p) => Math.abs(p - w) < 28) ?? w
    gsap.to(c, {
      width: fine,
      duration: 0.32,
      ease: 'ios-molla',
      onComplete: () => {
        trascinando.current = false
        colonna.setLarghezza((fine + binario(s)) / Math.max(1, s.area.l))
      },
    })
  }

  // ----- maniglia (telefono): metà pagina ↔ tutta; giù si riduce -----
  const maniglia = useRef<{ y0: number; h0: number; t: number; y: number; dito: number } | null>(null)
  const giuManiglia = (e: PE<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const c = cornice.current
    if (!c) return
    maniglia.current = { y0: e.clientY, h0: c.offsetHeight, t: performance.now(), y: e.clientY, dito: e.pointerId }
    trascinando.current = true
    gsap.killTweensOf(c)
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const muoviManiglia = (e: PE<HTMLElement>) => {
    const m = maniglia.current
    if (!m || m.dito !== e.pointerId) return
    m.t = performance.now()
    m.y = e.clientY
    const piena = altezzaPannello(s, 'piena')
    const h = m.h0 + m.y0 - e.clientY
    // oltre la piena fa resistenza; molto in basso scende tutto il pannello
    gsap.set(cornice.current, h > piena ? { height: piena + (h - piena) * 0.25, y: 0 } : h < 140 ? { height: 140, y: 140 - h } : { height: h, y: 0 })
  }
  const suManiglia = (e: PE<HTMLElement>) => {
    const m = maniglia.current
    const c = cornice.current
    if (!m || m.dito !== e.pointerId || !c) return
    maniglia.current = null
    const dy = e.clientY - m.y0
    const meta = altezzaPannello(s, 'meta')
    const piena = altezzaPannello(s, 'piena')
    const fatto = (a: StatoColonna['altezza']) => () => {
      trascinando.current = false
      colonna.setAltezza(a)
    }
    if (Math.abs(dy) < 6) {
      // tocco: metà ↔ tutta
      const a = s.altezza === 'meta' ? 'piena' : 'meta'
      gsap.to(c, { height: a === 'piena' ? piena : meta, y: 0, duration: 0.45, ease: 'ios', onComplete: fatto(a) })
      return
    }
    const veloce = (e.clientY - m.y) / Math.max(16, performance.now() - m.t) // px/ms, + = verso il basso
    const h = m.h0 - dy
    if (h < meta * 0.62 || (veloce > 0.6 && h < meta)) {
      // giù: si riduce
      trascinando.current = false
      colonna.riduci()
      return
    }
    const a = veloce < -0.5 ? 'piena' : veloce > 0.5 ? 'meta' : Math.abs(h - piena) < Math.abs(h - meta) ? 'piena' : 'meta'
    gsap.to(c, { height: a === 'piena' ? piena : meta, y: 0, duration: 0.4, ease: 'ios-molla', onComplete: fatto(a) })
  }

  const tocca = (v: VoceColonna) => {
    if (v.spenta) {
      toast(conMouse(v.spenta))
      return
    }
    if (s.aperto && s.attivo === v.id) colonna.riduci()
    else if (s.aperti.some((p) => p.id === v.id)) colonna.mostra(v.id)
    else v.apri?.()
  }
  // i pannelli aperti senza un'icona fissa (es. «Oggetti dell'ambiente») si aggiungono in fondo
  const tutte: VoceColonna[] = [...voci, ...s.aperti.filter((p) => !voci.some((v) => v.id === p.id)).map((p) => ({ id: p.id, nome: p.etichetta, icona: p.icona ?? Square }))]

  return (
    <div ref={zona} className="pointer-events-none absolute inset-0 z-30">
      {/* barra delle icone: di lato sempre; sul telefono solo a pannello chiuso (aperto, sta in cima al pannello) */}
      {(!tel || !visibile) && (
        <nav aria-label="Pannelli" style={tel ? undefined : { width: binario(s) - 12 }} className={`pointer-events-auto absolute top-2 right-2 rounded-[1.4rem] bg-superficie p-1 shadow-[0_10px_30px_-8px_var(--c-ombra)] ring-1 ring-bordo`}>
          <Binario voci={tutte} s={s} tocca={tocca} verso={tel ? 'icone' : 'colonna'} />
        </nav>
      )}

      <div
        ref={cornice}
        style={tel ? undefined : { right: binario(s) + 4 }}
        className={`pointer-events-auto absolute hidden flex-col overflow-hidden bg-superficie text-testo ring-1 ring-bordo ${
          tel ? 'inset-x-0 bottom-0 rounded-t-[1.6rem] shadow-[0_-14px_44px_-14px_var(--c-ombra)]' : 'top-2 bottom-2 rounded-[1.4rem] shadow-[0_22px_60px_-20px_var(--c-ombra)]'
        }`}
      >
        {tel ? (
          <div className="shrink-0 border-b border-bordo">
            <div
              className="flex h-6 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
              onPointerDown={giuManiglia}
              onPointerMove={muoviManiglia}
              onPointerUp={suManiglia}
              onPointerCancel={suManiglia}
              role="button"
              aria-label={s.altezza === 'meta' ? 'Pannello a tutta pagina' : 'Pannello a metà pagina'}
              title="Trascina per allargare o ridurre"
            >
              <span className="h-1.5 w-10 rounded-full bg-testo-tenue/40" />
            </div>
            <div className="flex items-center gap-1 pr-1.5 pb-1.5 pl-2">
              <div className="min-w-0 flex-1">
                <Binario voci={tutte} s={s} tocca={tocca} verso="schede" />
              </div>
              <button type="button" onClick={() => colonna.riduci()} aria-label="Riduci il pannello" title="Riduci" className="flex size-9 shrink-0 items-center justify-center rounded-full text-testo-tenue active:bg-testo/[0.08]">
                <ChevronDown className="size-5" />
              </button>
              <button type="button" onClick={() => attivo?.esci()} aria-label={`Chiudi ${titolo}`} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-testo/[0.08] text-testo-tenue">
                <X className="size-[18px]" />
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* bordo: trascinandolo il pannello si allarga o si stringe */}
            <div
              className="group absolute inset-y-0 left-0 z-10 flex w-3 cursor-col-resize touch-none items-center justify-center"
              onPointerDown={giuBordo}
              onPointerMove={muoviBordo}
              onPointerUp={suBordo}
              onPointerCancel={suBordo}
              onDoubleClick={() => colonna.setLarghezza(0.5)}
              role="separator"
              aria-orientation="vertical"
              aria-label="Larghezza del pannello (doppio clic: metà pagina)"
            >
              <span className="h-10 w-1 rounded-full bg-testo-tenue/30 transition-colors group-hover:bg-primario group-active:bg-primario" />
            </div>
            <div className="flex h-14 shrink-0 items-center gap-1 border-b border-bordo pr-2 pl-5">
              <p className="min-w-0 flex-1 truncate text-[17px] font-semibold">{titolo}</p>
              <button type="button" onClick={() => attivo?.esci()} aria-label={`Chiudi ${titolo}`} className="flex h-10 items-center gap-1.5 rounded-full bg-testo/[0.08] px-4 text-[15px] font-semibold hover:bg-testo/[0.14]">
                <X className="size-[18px]" /> Chiudi
              </button>
            </div>
          </>
        )}
        <div className="relative min-h-0 flex-1">
          <div ref={setSlot} className="absolute inset-0" />
          <div ref={fantasmi} className="pointer-events-none absolute inset-0" aria-hidden />
        </div>
      </div>
    </div>
  )
}

/**
 * Le icone dei pannelli. «colonna»: in verticale con il nome sotto (schermo
 * largo); «icone»: in verticale, solo icone (telefono, pannello chiuso);
 * «schede»: in orizzontale con il nome (in cima al pannello sul telefono).
 * Il segno colorato scivola sotto quello che si vede.
 */
function Binario({ voci, s, tocca, verso }: { voci: VoceColonna[]; s: StatoColonna; tocca: (v: VoceColonna) => void; verso: 'colonna' | 'icone' | 'schede' }) {
  const fila = useRef<HTMLDivElement>(null)
  const segno = useRef<HTMLSpanElement>(null)
  const prima = useRef(true)
  const visibile = s.aperto ? s.attivo : null

  useLayoutEffect(() => {
    const b = fila.current?.querySelector<HTMLElement>('[data-attivo="true"]')
    const g = segno.current
    if (!g) return
    if (!b) {
      gsap.to(g, { autoAlpha: 0, scale: 0.9, duration: 0.2, overwrite: true })
      prima.current = true
      return
    }
    const dove = { x: b.offsetLeft, y: b.offsetTop, width: b.offsetWidth, height: b.offsetHeight }
    if (prima.current) gsap.fromTo(g, { ...dove, autoAlpha: 0, scale: 0.9 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'ios', overwrite: true })
    else gsap.to(g, { ...dove, autoAlpha: 1, scale: 1, duration: 0.5, ease: 'ios-molla', overwrite: true })
    prima.current = false
    if (verso === 'schede') b.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [visibile, verso, voci.length])

  // misurato mentre il pannello era ancora nascosto (o prima dei caratteri): il segno torna sotto la voce scelta
  useEffect(() => {
    const f = fila.current
    if (!f) return
    const ro = new ResizeObserver(() => {
      const b = f.querySelector<HTMLElement>('[data-attivo="true"]')
      const g = segno.current
      if (!b || !g || !b.offsetWidth) return
      // sul telefono la fila delle schede scorre: quella accesa deve vedersi
      if (verso === 'schede') b.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      if (g.offsetWidth === b.offsetWidth && g.offsetHeight === b.offsetHeight) return
      gsap.set(g, { x: b.offsetLeft, y: b.offsetTop, width: b.offsetWidth, height: b.offsetHeight, autoAlpha: 1, scale: 1, overwrite: true })
    })
    ro.observe(f)
    return () => ro.disconnect()
  }, [verso])

  return (
    <div ref={fila} className={`relative flex ${verso === 'schede' ? 'gap-1 overflow-x-auto [scrollbar-width:none]' : 'flex-col gap-1'}`}>
      <span ref={segno} aria-hidden className={`invisible absolute top-0 left-0 bg-primario-pieno opacity-0 shadow-sm shadow-primario/30 ${verso === 'schede' ? 'rounded-full' : 'rounded-[1.05rem]'}`} />
      {voci.map((v) => {
        const Icona = v.icona
        const qui = visibile === v.id
        const aperto = !qui && s.aperti.some((p) => p.id === v.id)
        return (
          <button
            key={v.id}
            type="button"
            data-attivo={qui}
            aria-pressed={qui}
            aria-disabled={!!v.spenta || undefined}
            aria-label={verso === 'icone' ? v.nome : undefined}
            title={conMouse(v.spenta ?? v.nome)}
            onClick={() => tocca(v)}
            className={[
              'relative flex shrink-0 items-center justify-center font-semibold transition-colors duration-300',
              verso === 'colonna' ? 'min-h-14 w-full flex-col gap-1.5 rounded-[1.05rem] px-0.5 py-2 text-mini leading-none lg:text-[15px]' : verso === 'icone' ? 'size-11 rounded-[1.05rem]' : 'h-9 gap-1.5 rounded-full px-3 text-[13px]',
              qui ? 'text-su-primario' : v.spenta ? 'text-testo-tenue/70' : 'text-testo-tenue hover:bg-testo/[0.06] hover:text-testo active:bg-testo/[0.1]',
            ].join(' ')}
          >
            <Icona className={verso === 'schede' ? 'size-4' : 'size-5'} aria-hidden />
            {verso !== 'icone' && <span className="max-w-full truncate">{v.nome}</span>}
            {aperto && verso !== 'colonna' && <span className={`absolute size-2 rounded-full bg-primario ring-2 ring-superficie ${verso === 'schede' ? 'top-1 right-1' : 'top-1.5 right-1.5'}`} />}
          </button>
        )
      })}
    </div>
  )
}
