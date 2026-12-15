import { CalendarDays, ClipboardList, Ellipsis, LayoutDashboard, Package, ScanLine, Sun } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useAuth } from '../../features/auth/useAuth'
import { gsap, useGSAP } from '../../lib/animazioni'

/** attiva: quando la voce è quella della pagina aperta */
type Voce = { a: string; etichetta: string; icona: ReactNode; attiva: (percorso: string) => boolean }

const sotto = (base: string) => (p: string) => p === base || p.startsWith(base + '/')

const SINISTRA: Voce[] = [
  // le liste aperte dai riquadri della dashboard restano sotto la Dashboard
  { a: '/', etichetta: 'Dashboard', icona: <LayoutDashboard />, attiva: (p) => p === '/' || sotto('/situazione')(p) },
  { a: '/inventario', etichetta: 'Inventario', icona: <Package />, attiva: sotto('/inventario') },
]
const DESTRA: Voce[] = [
  { a: '/lavori', etichetta: 'Lavori', icona: <ClipboardList />, attiva: sotto('/lavori') },
  { a: '/altro', etichetta: 'Altro', icona: <Ellipsis />, attiva: sotto('/altro') },
]

// Dipendenti: la loro giornata, le loro date, il magazzino
const SINISTRA_DIPENDENTE: Voce[] = [
  { a: '/', etichetta: 'Oggi', icona: <Sun />, attiva: (p) => p === '/' || sotto('/lavori')(p) },
  { a: '/calendario', etichetta: 'Calendario', icona: <CalendarDays />, attiva: sotto('/calendario') },
]
const DESTRA_DIPENDENTE: Voce[] = [
  { a: '/inventario', etichetta: 'Inventario', icona: <Package />, attiva: sotto('/inventario') },
  { a: '/altro', etichetta: 'Altro', icona: <Ellipsis />, attiva: (p) => sotto('/altro')(p) || sotto('/compensi')(p) },
]

function VoceTab({ voce }: { voce: Voce }) {
  const { pathname } = useLocation()
  const attiva = voce.attiva(pathname)
  return (
    <Link
      to={voce.a}
      data-tab
      aria-current={attiva ? 'page' : undefined}
      className={[
        'relative z-10 flex h-[3.4rem] flex-col items-center justify-center gap-0.5 rounded-full text-mini font-semibold tracking-normal',
        '[&>svg]:size-[22px] transition-colors duration-300',
        attiva ? 'text-primario' : 'text-testo',
      ].join(' ')}
    >
      {voce.icona}
      {voce.etichetta}
    </Link>
  )
}

/**
 * Barra di navigazione in basso, capsula di vetro che "galleggia" come in
 * iOS 26. Sotto la voce attiva scorre una pillola (animazione GSAP).
 * Solo su telefono e tablet: sugli schermi grandi c'è MenuPc.
 * "Scansiona" è al centro, pieno e colorato: sempre sotto il pollice.
 */
export function TabBar() {
  const capsula = useRef<HTMLDivElement>(null)
  const pillola = useRef<HTMLSpanElement>(null)
  const prima = useRef(true)
  const { pathname } = useLocation()
  const { admin } = useAuth()
  const sinistra = admin ? SINISTRA : SINISTRA_DIPENDENTE
  const destra = admin ? DESTRA : DESTRA_DIPENDENTE

  useGSAP(
    () => {
      const posiziona = (subito: boolean) => {
        const attiva = capsula.current?.querySelector<HTMLElement>('[data-tab][aria-current="page"]')
        if (!attiva) {
          gsap.to(pillola.current, { autoAlpha: 0, scale: 0.85, duration: 0.25 })
          return
        }
        const dove = { x: attiva.offsetLeft, width: attiva.offsetWidth, autoAlpha: 1, scale: 1 }
        if (subito) gsap.set(pillola.current, dove)
        else gsap.to(pillola.current, { ...dove, duration: 0.55, ease: 'ios-molla' })
      }
      posiziona(prima.current)
      prima.current = false

      const ridimensiona = () => posiziona(true)
      window.addEventListener('resize', ridimensiona)
      return () => window.removeEventListener('resize', ridimensiona)
    },
    { dependencies: [pathname, admin], scope: capsula },
  )

  return (
    <nav
      aria-label="Navigazione principale"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:hidden"
    >
      <div ref={capsula} className="vetro pointer-events-auto relative mx-auto grid max-w-md grid-cols-5 items-center rounded-full p-1">
        <span
          ref={pillola}
          aria-hidden
          className="invisible absolute left-0 top-1 h-[3.4rem] rounded-full bg-testo/[0.09] opacity-0"
        />

        {sinistra.map((v) => (
          <VoceTab key={v.a} voce={v} />
        ))}

        <NavLink to="/scansiona" aria-label="Scansiona" className="relative z-10 flex h-[3.4rem] items-center justify-center">
          {({ isActive }) => (
            <span
              className={[
                'flex size-[3.1rem] items-center justify-center rounded-full text-su-primario',
                'bg-linear-to-b from-primario-pieno to-primario-forte shadow-lg shadow-primario/40',
                'ring-1 ring-inset ring-white/20',
                isActive ? 'scale-105' : '',
                'transition-transform duration-300',
              ].join(' ')}
            >
              <ScanLine className="size-6" strokeWidth={2.3} />
            </span>
          )}
        </NavLink>

        {destra.map((v) => (
          <VoceTab key={v.a} voce={v} />
        ))}
      </div>
    </nav>
  )
}
