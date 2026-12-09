import { useRef, type ReactNode } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router'
import { gsap, ScrollTrigger, useGSAP } from '../../lib/animazioni'

/** Pagine della barra in basso: tra loro si passa con una dissolvenza */
const RADICI = new Set(['/', '/inventario', '/lavori', '/altro', '/scansiona', '/calendario'])

/**
 * Animazione d'ingresso delle pagine (GSAP), come la navigazione di iOS:
 * - andando avanti la pagina nuova entra da destra;
 * - tornando indietro entra da sinistra;
 * - tra le voci della barra in basso c'è una dissolvenza.
 * Poi i blocchi del contenuto compaiono uno dopo l'altro.
 *
 * Gli elementi "fixed" (barre in basso, finestre) non vengono spostati:
 * un elemento spostato con transform trascinerebbe con sé quelli fissi.
 */
export function Transizione({ children }: { children: ReactNode }) {
  const rif = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  const tipo = useNavigationType()

  useGSAP(
    () => {
      const el = rif.current
      if (!el) return
      const radice = RADICI.has(pathname)
      const indietro = tipo === 'POP'
      const figli = Array.from(el.children) as HTMLElement[]
      const mobili = figli.filter((f) => !f.matches('.fixed') && !f.querySelector('.fixed'))
      const fissi = figli.filter((f) => !mobili.includes(f))

      const tl = gsap.timeline({
        onComplete: () => ScrollTrigger.refresh(),
      })

      if (radice) {
        tl.from(mobili, { opacity: 0, duration: 0.3, ease: 'power1.out', clearProps: 'opacity' })
      } else {
        tl.from(mobili, {
          x: indietro ? -48 : 64,
          opacity: 0,
          duration: 0.5,
          ease: 'ios',
          clearProps: 'opacity,transform',
        })
      }
      if (fissi.length) tl.from(fissi, { opacity: 0, duration: 0.3, clearProps: 'opacity' }, 0)

      // Blocchi del contenuto in sequenza (solo i primi, il resto è fuori schermo)
      const blocchi = mobili
        .filter((f) => f.tagName !== 'HEADER')
        .flatMap((f) => (f.children.length > 1 ? Array.from(f.children) : [f]))
        .slice(0, 10)
      if (blocchi.length) {
        tl.from(
          blocchi,
          { opacity: 0, y: 16, duration: 0.55, stagger: 0.04, ease: 'ios', clearProps: 'opacity,transform' },
          radice ? 0 : 0.08,
        )
      }
    },
    { dependencies: [pathname], scope: rif },
  )

  return (
    <div ref={rif}>
      {children}
    </div>
  )
}

/** Pagine a tutto schermo (carico, rientro, scelta materiale, stampa) */
export function SchermoIntero() {
  return (
    <Transizione>
      <Outlet />
    </Transizione>
  )
}
