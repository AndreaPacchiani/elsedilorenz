import type { ReactNode } from 'react'
import type { LatoMondo } from './americane/asse'
import { radianti, type Punto, type Simbolo, type Voce } from './modello'

/**
 * Simboli dell'allestimento visti dall'alto, in coordinate locali (metri):
 * centro in (0, 0), larghezza w lungo x, profondità d lungo y, il FRONTE
 * (fascio, bocca della cassa, schermo) verso +y. u = un pixel di
 * interfaccia in metri, per tenere le linee sottili a ogni zoom.
 * La forma distingue il genere, il colore e la sigla il tipo della legenda.
 */

type PropsForma = { simbolo: Simbolo; w: number; d: number; c: string; u: number; moduli?: number }

export function FormaApparecchio({ simbolo, w, d, c, u, moduli = 0 }: PropsForma) {
  const x0 = -w / 2
  const y0 = -d / 2
  const sw = 1.4 * u
  const r = Math.min(w, d) / 2
  const corpo = { fill: '#ffffff', stroke: c, strokeWidth: sw }
  const tinta = { fill: c, fillOpacity: 0.18, stroke: c, strokeWidth: sw }
  const pieno = { fill: c, stroke: 'none' }
  const rett = (props: object, rx = 0) => <rect x={x0} y={y0} width={w} height={d} rx={rx} {...props} />
  switch (simbolo) {
    case 'testa-spot':
      return (
        <>
          <circle r={r} {...tinta} />
          <path d={`M ${-r * 0.55} ${-r * 0.1} L 0 ${r * 0.92} L ${r * 0.55} ${-r * 0.1} Z`} {...pieno} />
        </>
      )
    case 'testa-wash':
      return (
        <>
          <circle r={r} {...tinta} />
          <circle r={r * 0.55} fill={c} fillOpacity={0.55} />
        </>
      )
    case 'testa-beam':
      return (
        <>
          <circle r={r} {...tinta} />
          <circle r={r * 0.28} {...pieno} />
          <line x1={0} y1={0} x2={0} y2={r * 1.5} stroke={c} strokeWidth={2.2 * u} />
        </>
      )
    case 'par':
      return (
        <>
          {rett(tinta, r * 0.6)}
          <line x1={x0 + w * 0.12} y1={d / 2} x2={-x0 - w * 0.12} y2={d / 2} stroke={c} strokeWidth={3 * u} />
        </>
      )
    case 'barra-led': {
      const n = Math.max(3, Math.min(16, Math.round(w / 0.1)))
      return (
        <>
          {rett(tinta)}
          {Array.from({ length: n }, (_, i) => (
            <circle key={i} cx={x0 + (w * (i + 0.5)) / n} cy={0} r={Math.min(d * 0.3, w / n / 2.6)} {...pieno} />
          ))}
        </>
      )
    }
    case 'blinder':
      return (
        <>
          {rett(tinta)}
          <circle cx={-w / 4} cy={0} r={Math.min(d, w / 2) * 0.36} {...pieno} />
          <circle cx={w / 4} cy={0} r={Math.min(d, w / 2) * 0.36} {...pieno} />
        </>
      )
    case 'strobo': {
      const pts = Array.from({ length: 7 }, (_, i) => `${x0 + (w * (i + 0.5)) / 7},${i % 2 ? d * 0.25 : -d * 0.25}`).join(' ')
      return (
        <>
          {rett(tinta)}
          <polyline points={pts} fill="none" stroke={c} strokeWidth={1.8 * u} strokeLinejoin="round" />
        </>
      )
    }
    case 'sagomatore':
    case 'seguipersona':
      return (
        <>
          <path d={`M ${x0 * 0.6} ${y0} L ${-x0 * 0.6} ${y0} L ${-x0} ${d / 2} L ${x0} ${d / 2} Z`} {...tinta} />
          <line x1={x0} y1={d * 0.3} x2={-x0} y2={d * 0.3} stroke={c} strokeWidth={2.2 * u} />
          {simbolo === 'seguipersona' && <circle cx={0} cy={y0 + d * 0.25} r={w * 0.22} {...pieno} />}
        </>
      )
    case 'macchina-fumo':
      return (
        <>
          {rett(tinta, d * 0.2)}
          <circle cx={-w * 0.2} cy={d * 0.15} r={d * 0.22} fill="#ffffff" stroke={c} strokeWidth={u} />
          <circle cx={0} cy={-d * 0.05} r={d * 0.26} fill="#ffffff" stroke={c} strokeWidth={u} />
          <circle cx={w * 0.2} cy={d * 0.15} r={d * 0.22} fill="#ffffff" stroke={c} strokeWidth={u} />
        </>
      )
    case 'line-array':
      return (
        <>
          <path d={`M ${x0 * 0.72} ${y0} L ${-x0 * 0.72} ${y0} L ${-x0} ${d / 2} L ${x0} ${d / 2} Z`} {...tinta} />
          <line x1={x0 * 0.86} y1={0} x2={-x0 * 0.86} y2={0} stroke={c} strokeWidth={u} />
          <line x1={x0} y1={d / 2} x2={-x0} y2={d / 2} stroke={c} strokeWidth={3.2 * u} />
        </>
      )
    case 'cassa':
      return (
        <>
          <path d={`M ${x0 * 0.7} ${y0} L ${-x0 * 0.7} ${y0} L ${-x0} ${d / 2} L ${x0} ${d / 2} Z`} {...tinta} />
          <line x1={x0} y1={d / 2} x2={-x0} y2={d / 2} stroke={c} strokeWidth={3.2 * u} />
        </>
      )
    case 'sub':
      return (
        <>
          {rett(tinta)}
          <circle r={Math.min(w, d) * 0.34} fill="#ffffff" stroke={c} strokeWidth={sw} />
          <circle r={Math.min(w, d) * 0.1} {...pieno} />
        </>
      )
    case 'monitor':
      return (
        <>
          <path d={`M ${x0} ${y0} L ${-x0} ${y0} L ${-x0} ${d * 0.1} L ${w * 0.3} ${d / 2} L ${-w * 0.3} ${d / 2} L ${x0} ${d * 0.1} Z`} {...tinta} />
          <line x1={-w * 0.3} y1={d / 2} x2={w * 0.3} y2={d / 2} stroke={c} strokeWidth={3 * u} />
        </>
      )
    case 'console': {
      const n = Math.max(3, Math.min(10, Math.round(w / 0.1)))
      return (
        <>
          {rett(corpo, Math.min(w, d) * 0.08)}
          {Array.from({ length: n }, (_, i) => (
            <line key={i} x1={x0 + (w * (i + 0.5)) / n} y1={-d * 0.05} x2={x0 + (w * (i + 0.5)) / n} y2={d * 0.35} stroke={c} strokeWidth={1.4 * u} />
          ))}
          <rect x={x0 + w * 0.1} y={y0 + d * 0.12} width={w * 0.8} height={d * 0.22} {...pieno} fillOpacity={0.7} />
        </>
      )
    }
    case 'ledwall': {
      const linee: ReactNode[] = []
      for (let i = 1; i < Math.min(moduli, 200); i++) {
        const x = x0 + (w * i) / moduli
        linee.push(<line key={i} x1={x} y1={y0} x2={x} y2={-y0} stroke="#ffffff" strokeWidth={u} />)
      }
      return (
        <>
          {rett({ fill: c, stroke: c, strokeWidth: sw })}
          {linee}
        </>
      )
    }
    case 'schermo':
      return (
        <>
          {rett(corpo)}
          <line x1={x0} y1={d / 2} x2={-x0} y2={d / 2} stroke={c} strokeWidth={3 * u} />
        </>
      )
    case 'proiettore':
      return (
        <>
          {rett(tinta, Math.min(w, d) * 0.1)}
          <circle cx={w * 0.22} cy={d * 0.32} r={Math.min(w, d) * 0.16} {...pieno} />
          <path d={`M ${w * 0.22} ${d / 2} L ${w * 0.22 - d * 0.6} ${d * 1.4} M ${w * 0.22} ${d / 2} L ${w * 0.22 + d * 0.6} ${d * 1.4}`} stroke={c} strokeWidth={u} strokeDasharray={`${3 * u} ${2 * u}`} />
        </>
      )
    case 'monitor-video':
      return (
        <>
          {rett({ fill: c, fillOpacity: 0.75, stroke: c, strokeWidth: sw })}
          <line x1={x0 * 0.3} y1={y0 - d * 0.6} x2={-x0 * 0.3} y2={y0 - d * 0.6} stroke={c} strokeWidth={2 * u} />
        </>
      )
    case 'regia':
      return (
        <>
          {rett(tinta)}
          <path d={`M ${x0} ${y0} L ${-x0} ${-y0} M ${-x0} ${y0} L ${x0} ${-y0}`} stroke={c} strokeWidth={u} strokeOpacity={0.6} />
        </>
      )
    case 'quadro-elettrico':
      return (
        <>
          {rett(tinta)}
          <path d={`M ${w * 0.08} ${y0 + d * 0.12} L ${-w * 0.16} ${d * 0.05} L ${w * 0.02} ${d * 0.05} L ${-w * 0.08} ${-y0 - d * 0.12} L ${w * 0.18} ${-d * 0.08} L ${0} ${-d * 0.08} Z`} {...pieno} />
        </>
      )
    case 'torre':
    case 'elevatrice':
    case 'motore':
      return <FormaSostegno simbolo={simbolo} s={Math.min(w, d)} c={c} u={u} ingombro={Math.max(w, d)} />
    case 'americana':
    case 'generico':
      return (
        <>
          {rett(tinta)}
          <circle r={Math.min(w, d) * 0.14} {...pieno} />
        </>
      )
  }
}

/**
 * Sostegno di una struttura visto dall'alto, centrato in (0, 0):
 * torre in americana = quadrato con la croce (la torre e la sua base);
 * torre elevatrice = piede con i quattro stabilizzatori (ingombro = base);
 * motore = punto d'appendimento ⊗.
 */
export function FormaSostegno({ simbolo, s, c, u, ingombro = 1.6 }: { simbolo: Simbolo; s: number; c: string; u: number; ingombro?: number }) {
  if (simbolo === 'elevatrice') {
    const l = Math.max(ingombro / 2, s)
    const piede = Math.max(l * 0.12, 3 * u)
    return (
      <>
        <path d={`M ${-l} ${-l} L ${l} ${l} M ${l} ${-l} L ${-l} ${l}`} stroke={c} strokeWidth={2.2 * u} />
        {[
          [-l, -l],
          [l, -l],
          [l, l],
          [-l, l],
        ].map(([x, y], i) => (
          <rect key={i} x={x - piede / 2} y={y - piede / 2} width={piede} height={piede} fill={c} />
        ))}
        <circle r={Math.max(s * 0.6, 5 * u)} fill="#ffffff" stroke={c} strokeWidth={2 * u} />
        <circle r={Math.max(s * 0.25, 2 * u)} fill={c} />
      </>
    )
  }
  if (simbolo === 'motore') {
    const r = Math.max(s * 0.55, 6 * u)
    const k = r * 0.7
    return (
      <>
        <circle r={r} fill="#ffffff" stroke={c} strokeWidth={2 * u} />
        <path d={`M ${-k} ${-k} L ${k} ${k} M ${k} ${-k} L ${-k} ${k}`} stroke={c} strokeWidth={1.8 * u} />
      </>
    )
  }
  const h = s * 0.75
  return (
    <>
      <rect x={-h} y={-h} width={h * 2} height={h * 2} fill="#ffffff" stroke={c} strokeWidth={1.6 * u} />
      <path d={`M ${-h} ${-h} L ${h} ${h} M ${h} ${-h} L ${-h} ${h}`} stroke={c} strokeWidth={u} />
    </>
  )
}

/** Tratto di americana curvo, sezione s, in coordinate della pianta */
export function TrattoCurvo({ l, s, c, u }: { l: LatoMondo; s: number; c: string; u: number }) {
  const n = Math.max(8, Math.min(400, Math.round(l.lunghezza / s)))
  const lato = (k: number, verso: number) => {
    const t = k / n
    const p = l.punto(t)
    const d = radianti(l.direzione(t))
    return { x: p.x - Math.sin(d) * verso * (s / 2), y: p.y + Math.cos(d) * verso * (s / 2) }
  }
  const fuori = Array.from({ length: n + 1 }, (_, k) => lato(k, 1))
  const dentro = Array.from({ length: n + 1 }, (_, k) => lato(n - k, -1))
  const zig = Array.from({ length: n + 1 }, (_, k) => lato(k, k % 2 ? 1 : -1))
  const pts = (q: Punto[]) => q.map((p) => `${p.x},${p.y}`).join(' ')
  return (
    <>
      <polygon points={pts([...fuori, ...dentro])} fill="#ffffff" fillOpacity={0.7} stroke={c} strokeWidth={1.3 * u} />
      <polyline points={pts(zig)} fill="none" stroke={c} strokeWidth={0.8 * u} strokeOpacity={0.85} />
    </>
  )
}

/** Tratto di americana visto dall'alto, lungo L sull'asse x, sezione s (centrato su y = 0) */
export function TrattoAmericana({ L, s, c, u }: { L: number; s: number; c: string; u: number }) {
  const n = Math.round(L / s)
  const zig = n > 1 && n <= 400 ? Array.from({ length: n + 1 }, (_, i) => `${Math.min(L, i * s)},${i % 2 ? s / 2 : -s / 2}`).join(' ') : null
  return (
    <>
      <rect x={0} y={-s / 2} width={L} height={s} fill="#ffffff" fillOpacity={0.7} stroke={c} strokeWidth={1.3 * u} />
      {zig && <polyline points={zig} fill="none" stroke={c} strokeWidth={0.8 * u} strokeOpacity={0.85} />}
    </>
  )
}

/** Montante visto dall'alto: la sezione con i suoi correnti (una torre ha la X, il montante i tubi), centrata in (0, 0) */
export function Montante({ s, c, u }: { s: number; c: string; u: number }) {
  const h = s / 2
  return (
    <>
      <rect x={-h} y={-h} width={s} height={s} fill="#ffffff" fillOpacity={0.85} stroke={c} strokeWidth={1.4 * u} />
      {[-1, 1].flatMap((x) => [-1, 1].map((y) => <circle key={`${x}${y}`} cx={x * h * 0.62} cy={y * h * 0.62} r={s * 0.12} fill={c} />))}
    </>
  )
}

/** Piccola icona del tipo, per legende ed elenchi */
export function IconaVoce({ voce, dim = 28 }: { voce: Pick<Voce, 'simbolo' | 'colore' | 'larghezza' | 'profondita'>; dim?: number }) {
  return (
    <svg width={dim} height={dim} viewBox="-0.6 -0.6 1.2 1.2" aria-hidden className="shrink-0">
      <SimboloNormale voce={voce} u={1.2 / dim} />
    </svg>
  )
}

/** Simbolo rimpicciolito in un quadrato di lato 1 centrato in 0 (u = pixel in unità) */
export function SimboloNormale({ voce, u }: { voce: Pick<Voce, 'simbolo' | 'colore' | 'larghezza' | 'profondita'>; u: number }) {
  if (voce.simbolo === 'torre' || voce.simbolo === 'motore') return <FormaSostegno simbolo={voce.simbolo} s={0.62} c={voce.colore} u={u} />
  if (voce.simbolo === 'elevatrice') return <FormaSostegno simbolo="elevatrice" s={0.3} c={voce.colore} u={u} ingombro={0.9} />
  if (voce.simbolo === 'americana') {
    return (
      <g transform="translate(-0.55 0)">
        <TrattoAmericana L={1.1} s={0.3} c={voce.colore} u={u} />
      </g>
    )
  }
  // proporzioni vere, ma mai più sottile di un terzo (ledwall, barre)
  const m = Math.max(voce.larghezza, voce.profondita)
  const w = Math.max(0.34, voce.larghezza / m)
  const d = Math.max(0.34, voce.profondita / m)
  return <FormaApparecchio simbolo={voce.simbolo} w={w} d={d} c={voce.colore} u={u} moduli={voce.simbolo === 'ledwall' ? 4 : 0} />
}
