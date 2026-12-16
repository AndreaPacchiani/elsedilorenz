import { memo } from 'react'
import { ARREDI, simboloArredo, type IdArredo } from './arredi'

const INCHIOSTRO = '#1f2937'

/** Oggetto da evento visto dall'alto, in metri (centro in 0,0, non ruotato). u = metri per pixel */
export const SimboloArredo = memo(function SimboloArredo({ modello, larghezza, profondita, u }: { modello?: string; larghezza: number; profondita: number; u: number }) {
  return simboloArredo({ modello, larghezza, profondita }).map((s, i) => (
    <path
      key={i}
      d={s.d}
      fill={s.tinta ?? 'none'}
      fillOpacity={s.opaco}
      stroke={s.tratto ? (s.colore ?? INCHIOSTRO) : 'none'}
      strokeWidth={s.tratto ? s.tratto * u : undefined}
      strokeDasharray={s.tratteggio ? `${6 * u} ${4 * u}` : undefined}
      strokeLinejoin="round"
    />
  ))
})

/** Un pezzo solo, grande quanto il riquadro (per il catalogo) */
export function IconaArredo({ id, l = 88, h = 64 }: { id: IdArredo; l?: number; h?: number }) {
  const a = ARREDI[id]
  // le sedie si riconoscono in gruppo, il resto da un pezzo
  const [x, y] = id === 'sedie' ? [5, 2] : id === 'tribuna' ? [6, 3] : [1, 1]
  const larghezza = a.larghezza * x
  const profondita = a.profondita * y
  // i veicoli lunghi si vedono meglio di traverso
  const gira = profondita > larghezza * 1.4
  const [w, d] = gira ? [profondita, larghezza] : [larghezza, profondita]
  const k = Math.min((l - 8) / w, (h - 8) / d, 90)
  return (
    <svg width={l} height={h} viewBox={`${-l / 2} ${-h / 2} ${l} ${h}`} aria-hidden="true" className="max-w-full">
      <g transform={`scale(${k})${gira ? ' rotate(-90)' : ''}`}>
        <SimboloArredo modello={id} larghezza={larghezza} profondita={profondita} u={0.8 / k} />
      </g>
    </svg>
  )
}
