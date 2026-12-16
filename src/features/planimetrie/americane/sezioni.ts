import { ePiatta, latiStruttura, orientato, type Grafo } from './asse'
import { attorno, gradiTra, lungo, per, scalare, versore, vettoriale, type V3 } from './spazio'

/** La più piccola rotazione attorno a d che porta «su» su una di queste direzioni o a squadra con loro */
function quantoGira(d: V3, su: V3, verso: V3): number {
  const g = (Math.atan2(scalare(vettoriale(su, verso), d), scalare(su, verso)) * 180) / Math.PI
  return ((((g + 45) % 90) + 90) % 90) - 45
}

/**
 * Quando un lato si alza, gli angoli con i vicini si inclinano: i pezzi che
 * restano in piano vanno girati sul loro asse, o l'angolo non si attacca (è quello
 * che si fa montando una falda). Qui si girano di quel tanto i lati dritti che
 * hanno bisogno, se vale per tutti e due i capi; gli altri restano com'erano.
 */
export function accordaSezioni<S extends Grafo>(s: S): S {
  if (ePiatta(s)) return s
  const assi = latiStruttura(s)
  const esce = (i: number, n: number) => (s.lati[i].a === n ? assi[i].d(0) : per(assi[i].d(1), -1))
  const giri = s.lati.map((l, i) => {
    if (l.curva !== 0) return 0
    const d = assi[i].d(0)
    const su = assi[i].su(0)
    const voglio: number[] = []
    for (const n of [l.a, l.b]) {
      s.lati.forEach((x, j) => {
        if (j === i || (x.a !== n && x.b !== n)) return
        const g = gradiTra(esce(i, n), esce(j, n))
        if (g > 5 && g < 175) voglio.push(quantoGira(d, su, versore(vettoriale(d, esce(j, n)))))
        // in linea con un arco: la sezione è quella del curvo, che è piegato e non si può girare
        else if (g >= 175 && x.curva !== 0) voglio.push(quantoGira(d, su, versore(vettoriale(vettoriale(d, assi[j].su(x.a === n ? 0 : 1)), d))))
      })
    }
    if (!voglio.length || voglio.some((g) => Math.abs(g - voglio[0]) > 0.5)) return 0
    return Math.abs(voglio[0]) > 0.01 ? voglio[0] : 0
  })
  if (giri.every((g) => !g)) return s
  return { ...s, lati: s.lati.map((l, i) => (giri[i] ? orientato(s, i, null, attorno(assi[i].su(0.5), assi[i].d(0.5), giri[i])) : l)) }
}

/**
 * Se la struttura sta tutta su un piano inclinato: di quanti gradi sale e verso
 * dove. 0 = in piano; null = i punti non stanno su un piano solo, o è verticale.
 */
export function pendenza(s: Grafo): { gradi: number; verso: V3 } | null {
  const usati = [...new Set(s.lati.flatMap((l) => [l.a, l.b]))]
  const p = usati.map((n): V3 => [s.nodi[n].x, -s.nodi[n].y, s.nodi[n].z ?? 0])
  const alto = p.map((x) => x[2])
  if (Math.max(...alto) - Math.min(...alto) < 1e-6) return { gradi: 0, verso: [1, 0, 0] }
  const meno = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const lontano = p.reduce((m, x) => (lungo(meno(x, p[0])) > lungo(meno(m, p[0])) ? x : m))
  const u = versore(meno(lontano, p[0]))
  // il punto più scostato dalla retta: con lui si fa il piano
  const n = p.map((x) => vettoriale(u, meno(x, p[0]))).reduce((m, x) => (lungo(x) > lungo(m) ? x : m))
  const inFila = lungo(n) < 0.01
  // un tratto solo non ha un piano: conta quanto sale
  let normale = inFila ? versore(vettoriale(u, versore(vettoriale([0, 0, 1], u)))) : versore(n)
  if (normale[2] < 0) normale = per(normale, -1)
  if (p.some((x) => Math.abs(scalare(meno(x, p[0]), normale)) > 0.01)) return null
  const gradi = gradiTra(normale, [0, 0, 1])
  if (gradi > 89 || (inFila && Math.abs(u[2]) > 0.999)) return null
  const v: V3 = [-normale[0], -normale[1], 0]
  return { gradi, verso: versore(v) }
}
