/**
 * Animazioni dell'app, tutte con GSAP.
 *
 * Curve e tempi imitano iOS: movimenti rapidi all'inizio che rallentano
 * dolcemente (curva "ios", la stessa dei fogli di UIKit) e una piccola
 * "molla" per gli elementi che compaiono o si spostano.
 * Chi ha chiesto meno animazioni nelle impostazioni del telefono le vede
 * quasi istantanee.
 */
import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { Draggable } from 'gsap/Draggable'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(useGSAP, CustomEase, Draggable, ScrollTrigger)

/** Fogli, navigazione, indicatori: parte veloce e si ferma morbida */
CustomEase.create('ios', '0.32, 0.72, 0, 1')
/** Molla leggera: supera appena il punto d'arrivo e ci torna */
CustomEase.create('ios-molla', 'M0,0 C0.12,0.42 0.2,1.08 0.42,1.04 0.62,1.005 0.78,1 1,1')

gsap.defaults({ ease: 'ios', duration: 0.45 })

const MENO_MOVIMENTO = '(prefers-reduced-motion: reduce)'

/** true se il telefono chiede di ridurre le animazioni */
export function movimentoRidotto() {
  return typeof window !== 'undefined' && window.matchMedia(MENO_MOVIMENTO).matches
}

if (typeof window !== 'undefined') {
  const mq = window.matchMedia(MENO_MOVIMENTO)
  const applica = () => gsap.globalTimeline.timeScale(mq.matches ? 20 : 1)
  applica()
  mq.addEventListener('change', applica)
}

/**
 * "Pressione" dei pulsanti: chi viene toccato si rimpicciolisce appena e
 * torna con una molla al rilascio. Un solo ascoltatore per tutta l'app.
 * Le righe larghe delle liste non si rimpiccioliscono (si illuminano
 * soltanto, come su iOS), a meno che abbiano l'attributo data-tocco.
 */
export function attivaTocco() {
  if (typeof document === 'undefined') return
  const premuti = new Set<HTMLElement>()

  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>(
        'button:not(:disabled), a[href], [data-tocco]',
      )
      if (!el || el.closest('[data-senza-tocco]')) return
      const r = el.getBoundingClientRect()
      if (r.width > window.innerWidth * 0.6 && !el.hasAttribute('data-tocco')) return
      gsap.to(el, {
        scale: Math.max(0.92, 1 - 8 / Math.max(r.width, 1)),
        duration: 0.14,
        ease: 'power2.out',
        overwrite: 'auto',
      })
      premuti.add(el)
    },
    { passive: true },
  )

  const rilascia = () => {
    premuti.forEach((el) =>
      gsap.to(el, {
        scale: 1,
        duration: 0.55,
        ease: 'elastic.out(1, 0.6)',
        overwrite: 'auto',
        clearProps: 'transform',
      }),
    )
    premuti.clear()
  }
  for (const evento of ['pointerup', 'pointercancel', 'dragstart', 'scroll']) {
    document.addEventListener(evento, rilascia, { passive: true, capture: evento === 'scroll' })
  }
}

/** Gli elementi compaiono uno dopo l'altro salendo appena (liste, schede) */
export function comparsaInSequenza(elementi: gsap.TweenTarget, ritardo = 0) {
  return gsap.from(elementi, {
    opacity: 0,
    y: 14,
    duration: 0.5,
    stagger: 0.035,
    delay: ritardo,
    clearProps: 'opacity,transform',
  })
}

export { Draggable, gsap, ScrollTrigger, useGSAP }
