import { ClipboardList, Ellipsis, LayoutDashboard, Package, ScanLine } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink } from 'react-router'

type Voce = { a: string; etichetta: string; icona: ReactNode; esatto?: boolean }

const SINISTRA: Voce[] = [
  { a: '/', etichetta: 'Dashboard', icona: <LayoutDashboard />, esatto: true },
  { a: '/inventario', etichetta: 'Inventario', icona: <Package /> },
]
const DESTRA: Voce[] = [
  { a: '/lavori', etichetta: 'Lavori', icona: <ClipboardList /> },
  { a: '/altro', etichetta: 'Altro', icona: <Ellipsis /> },
]

function VoceTab({ voce }: { voce: Voce }) {
  return (
    <NavLink
      to={voce.a}
      end={voce.esatto}
      className={({ isActive }) =>
        [
          'flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
          '[&>svg]:size-6',
          isActive ? 'text-primario' : 'text-testo-tenue active:text-testo',
        ].join(' ')
      }
    >
      {voce.icona}
      {voce.etichetta}
    </NavLink>
  )
}

/**
 * Barra di navigazione in basso.
 * "Scansiona" è al centro, più grande e rialzato: sempre sotto il pollice.
 */
export function TabBar() {
  return (
    <nav
      aria-label="Navigazione principale"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-bordo bg-superficie/95 backdrop-blur-lg"
    >
      <div className="mx-auto grid max-w-xl grid-cols-5">
        {SINISTRA.map((v) => (
          <VoceTab key={v.a} voce={v} />
        ))}

        <NavLink
          to="/scansiona"
          aria-label="Scansiona"
          className="flex min-h-16 flex-col items-center justify-end pb-2.5 text-[11px] font-semibold"
        >
          {({ isActive }) => (
            <>
              <span
                className={[
                  '-mt-7 mb-1 flex size-16 items-center justify-center rounded-full',
                  'bg-primario text-su-primario shadow-lg shadow-primario/30 ring-4 ring-sfondo',
                  'transition active:scale-95',
                  isActive ? 'bg-primario-forte' : '',
                ].join(' ')}
              >
                <ScanLine className="size-8" />
              </span>
              <span className={isActive ? 'text-primario' : 'text-testo-tenue'}>Scansiona</span>
            </>
          )}
        </NavLink>

        {DESTRA.map((v) => (
          <VoceTab key={v.a} voce={v} />
        ))}
      </div>
    </nav>
  )
}
