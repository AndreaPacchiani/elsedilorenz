/**
 * Conti nello spazio per le americane. Assi destrorsi come nei formati aperti
 * del settore (GDTF, MVR): x a destra, y verso l'alto del foglio, z in su, in
 * metri. La pianta ha la y verso il basso: si passa da una all'altra con
 * «daPianta» e «inPianta».
 */
export type V3 = readonly [number, number, number]
/** Rotazione: le tre colonne sono dove finiscono gli assi x, y e z */
export type Giro = readonly [V3, V3, V3]

export const SU: V3 = [0, 0, 1]
export const GIU: V3 = [0, 0, -1]

export const piu = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const meno = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const per = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
export const scalare = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const vettoriale = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const lungo = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const versore = (a: V3): V3 => per(a, 1 / (lungo(a) || 1))

export const daPianta = (p: { x: number; y: number }, z = 0): V3 => [p.x, -p.y, z]
export const inPianta = (v: V3) => ({ x: v[0], y: -v[1] })

/** Gradi tra due direzioni (0…180) */
export const gradiTra = (a: V3, b: V3) => (Math.acos(Math.min(1, Math.max(-1, scalare(versore(a), versore(b))))) * 180) / Math.PI

/** v girato di g gradi attorno all'asse u (regola della mano destra) */
export function attorno(v: V3, u: V3, g: number): V3 {
  const r = (g * Math.PI) / 180
  const c = Math.cos(r)
  return piu(piu(per(v, c), per(vettoriale(u, v), Math.sin(r))), per(u, scalare(u, v) * (1 - c)))
}

/** Una direzione qualunque di traverso a d: in su se d è in piano, altrimenti la x */
export function traverso(d: V3): V3 {
  const v = Math.abs(d[2]) < 0.99 ? SU : ([1, 0, 0] as const)
  return versore(meno(v, per(d, scalare(v, d))))
}

export const applica = (m: Giro, v: V3): V3 => piu(piu(per(m[0], v[0]), per(m[1], v[1])), per(m[2], v[2]))

/** Rotazione che porta la coppia (a, b) su (c, d): a → c preciso, b nel piano di d */
export function portaSu(a: V3, b: V3, c: V3, d: V3): Giro {
  const terna = (u: V3, w: V3): [V3, V3, V3] => {
    const x = versore(u)
    const z = versore(vettoriale(x, w))
    return [x, vettoriale(z, x), z]
  }
  const [p, q] = [terna(a, b), terna(c, d)]
  const colonna = (k: 0 | 1 | 2): V3 => piu(piu(per(q[0], p[0][k]), per(q[1], p[1][k])), per(q[2], p[2][k]))
  return [colonna(0), colonna(1), colonna(2)]
}
