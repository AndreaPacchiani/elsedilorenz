import { giunti, latiStruttura, nodoSostegno, puntoSostegno, torreStruttura, trattiStruttura, viaLato, type GiuntoNodo, type Torre } from '../allestimento'
import { arcoLato, puntoLato, trovaVoce, type Documento, type Struttura, type Voce } from '../modello'
import { cuboDi, largoCubo, serieDi, sezioneQuadrata, type Attacco, type Sezione } from './catalogo'
import { asseCurvo, formaGiunto, formaTratto, nella, type Capo, type Forma } from './forma3d'
import { applica, daPianta, GIU, per, piu, SU, versore, vettoriale, type Giro, type V3 } from './spazio'

/**
 * La struttura montata nello spazio: ogni pezzo con la sua forma, dove sta e
 * com'è girato. Legge lo stesso montaggio della pianta e del materiale (tratti e
 * giunti), quindi quello che si vede è quello che si porta. Metri, z in su.
 */
export type Posato = {
  cosa: 'tratto' | 'giunto' | 'torre'
  /** pezzi con la stessa chiave hanno la stessa forma: si disegnano insieme */
  chiave: string
  /** è un pezzo vero, uguale in tutti i disegni (altrimenti la forma serve solo qui) */
  fisso: boolean
  forma: () => Forma
  giro: Giro
  p: V3
  /** quanto si stringe per lungo quando i pezzi non tornano al millimetro */
  scala: number
  tinta: 'tipo' | 'giunto' | 'vecchio' | 'manca'
  /** le estremità, rivolte verso fuori: lì si attacca il pezzo dopo */
  capi: Capo[]
  sezione: Sezione
  /** metri del pezzo, per il cartellino, e il suo punto di mezzo */
  misura?: { lunghezza: number; p: V3 }
}

const impronte = new WeakMap<Sezione, string>()
function impronta(s: Sezione): string {
  let k = impronte.get(s)
  if (!k) impronte.set(s, (k = JSON.stringify([s.correnti.map((c) => [c.x, c.y, c.diametro]), s.diagonali])))
  return k
}
const sezioneDi = (voce: Voce | null) => (voce ? serieDi(voce).sezione : sezioneQuadrata(0.29))
const metti = (giro: Giro, p: V3, c: Capo): Capo => ({ p: piu(p, applica(giro, c.p)), d: applica(giro, c.d), su: applica(giro, c.su) })
const verso = (c: Capo, k: 1 | -1): Capo => ({ ...c, d: per(c.d, k) })
const mm = (x: number) => Math.round(x * 1e4) / 1e4

/**
 * Altezza dell'asse dell'americana e del suo punto più alto: la quota è il filo
 * di sotto, e una triangolare non ha l'asse a metà.
 */
export function altezze(s: Pick<Struttura, 'quota' | 'nodi' | 'lati'>, voce: Voce | null): { asse: number; sopra: number } {
  const sez = sezioneDi(voce)
  let giu = 0
  let su = 0
  const visti = new Set<number>()
  s.lati.forEach((l, i) => {
    if (visti.has(l.giro ?? 0)) return
    visti.add(l.giro ?? 0)
    const v = viaLato(s, i, 0)
    for (const c of sez.correnti) {
      const z = nella({ p: [0, 0, 0], d: v.d, su: v.su! }, c)[2]
      giu = Math.max(giu, c.diametro / 2 - z)
      su = Math.max(su, c.diametro / 2 + z)
    }
  })
  return { asse: s.quota + giu, sopra: s.quota + giu + su }
}

/** Una torre a pezzi sopra p: «su» = da che parte guarda la sezione (in piano) */
export function posaTorre(torre: Pick<Torre, 'pezzi' | 'alta'>, voce: Voce, p: V3, su: V3): Posato[] {
  const sez = sezioneDi(voce)
  const giro: Giro = [SU, vettoriale(su, SU), su]
  let z = p[2]
  return (torre.pezzi.length ? torre.pezzi.map((x) => x.lunghezza) : [torre.alta]).map((L): Posato => {
    const da: V3 = [p[0], p[1], z]
    z += L
    return {
      cosa: 'torre',
      chiave: `t|${mm(L)}|${impronta(sez)}`,
      fisso: torre.pezzi.length > 0,
      forma: () => formaTratto(sez, L),
      giro,
      p: da,
      scala: 1,
      tinta: 'tipo',
      capi: [
        { p: da, d: GIU, su },
        { p: [p[0], p[1], z], d: SU, su },
      ],
      sezione: sez,
      ...(torre.pezzi.length ? { misura: { lunghezza: L, p: [p[0], p[1], z - L / 2] as V3 } } : {}),
    }
  })
}

const orizzontale = (v: V3): V3 | null => (Math.hypot(v[0], v[1]) > 0.1 ? versore([v[0], v[1], 0]) : null)

/** Il giunto su un nodo: il pezzo del catalogo o, dove non c'è, un raccordo tra i lati come sono */
function posaGiunto(s: Struttura, g: GiuntoNodo, sez: Sezione, nodo: V3, sotto: number, torre: boolean): { pezzo: Posato; giu: Capo | null } {
  const tinta = g.tipo === 'manca' ? 'manca' : g.tipo === 'vecchio' ? 'vecchio' : 'giunto'
  if (g.incastro) {
    const { attacchi, giro, pezzo, vie } = g.incastro
    const capi = attacchi.map((a) => metti(giro, nodo, a))
    return {
      pezzo: {
        cosa: 'giunto',
        chiave: `g|${JSON.stringify(attacchi.map((a) => a.p.concat(a.d, a.su).map(mm)))}|${impronta(sez)}`,
        fisso: !pezzo.apertura,
        forma: () => formaGiunto(sez, attacchi),
        giro,
        p: nodo,
        scala: 1,
        tinta,
        capi: vie.map((k) => capi[k]),
        sezione: sez,
      },
      giu: capi.find((c) => c.d[2] < -0.999) ?? null,
    }
  }
  const attacchi: Attacco[] = g.lati.map((l) => {
    const v = viaLato(s, l.lato, l.capo)
    return { p: per(v.d, l.ingombro), d: v.d, su: v.su! }
  })
  if (torre) attacchi.push({ p: [0, 0, -sotto], d: GIU, su: vettoriale(SU, attacchi[0].d) })
  return { pezzo: raccordo(sez, attacchi, nodo, tinta), giu: null }
}

const DRITTO: Giro = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]
const raccordo = (sez: Sezione, attacchi: Attacco[], p: V3, tinta: Posato['tinta']): Posato => ({
  cosa: 'giunto',
  chiave: `r|${JSON.stringify(attacchi.map((a) => a.p.concat(a.d, a.su).map(mm)))}|${impronta(sez)}`,
  fisso: false,
  forma: () => formaGiunto(sez, attacchi),
  giro: DRITTO,
  p,
  scala: 1,
  tinta,
  capi: attacchi.map((a) => metti(DRITTO, p, a)),
  sezione: sez,
})

/** Dove poggia una torre in americana, e come è girata */
export type TorrePosata = { sostegno: string; voce: Voce; piede: V3; su: V3; pezzi: Posato[] }

/** Tutta la struttura, pezzo per pezzo */
export function posaStruttura(s: Struttura, voci: Voce[]): { pezzi: Posato[]; torri: TorrePosata[]; asse: number; sopra: number } {
  const voce = trovaVoce({ voci } as Documento, s.voce)
  const sez = sezioneDi(voce)
  const { asse, sopra } = altezze(s, voce)
  const pezzi: Posato[] = []
  const tratti = trattiStruttura(s, voci)

  for (const l of latiStruttura(s)) {
    if (l.lunghezza < 1e-3) continue
    const arco = arcoLato(l.a, l.b, l.curva)
    // in pianta la y va in giù: il verso della curva si scambia
    const k = arco ? -Math.sign(arco.ampiezza) / arco.r : 0
    const partenza = viaLato(s, l.i, 0)
    const gradiSez = s.lati[l.i].giro ?? 0
    const lungo = asseCurvo(k)
    /** base di un pezzo che comincia a «da» metri dal nodo a */
    const base = (da: number): { p: V3; giro: Giro } => {
      const t = lungo(da).d
      const y0 = vettoriale(SU, partenza.d)
      const d = piu(per(partenza.d, t[0]), per(y0, t[1]))
      return { p: daPianta(puntoLato(l.a, l.b, l.curva, da / l.lunghezza), asse), giro: [d, vettoriale(SU, d), SU] }
    }
    const posa = (da: number, L: number, nominale: number, vero: boolean) => {
      const { p, giro } = base(da)
      const forma = k ? L : nominale
      const dentro = asseCurvo(k, gradiSez)
      const scala = k ? 1 : L / nominale
      const punto = (q: number) => metti(giro, p, dentro(q))
      pezzi.push({
        cosa: 'tratto',
        chiave: k ? `c|${mm(L)}|${k.toFixed(5)}|${gradiSez}|${impronta(sez)}` : `${gradiSez ? `d${gradiSez}` : 't'}|${mm(forma)}|${impronta(sez)}`,
        fisso: vero && !k,
        forma: () => formaTratto(sez, forma, k, gradiSez),
        giro,
        p,
        scala,
        tinta: 'tipo',
        capi: [verso(punto(0), -1), punto(L)],
        sezione: sez,
        ...(vero ? { misura: { lunghezza: nominale, p: punto(L / 2).p } } : {}),
      })
    }
    for (const t of tratti[l.i].tratti) {
      if (!t.pezzi.length) {
        posa(t.da, t.lungo, t.lungo, false)
        continue
      }
      // se i pezzi non tornano precisi si stringono quel poco che serve a stare nel disegno
      const somma = t.pezzi.reduce((n, p) => n + p.lunghezza, 0)
      let da = t.da
      for (const p of t.pezzi) {
        const L = (p.lunghezza * t.lungo) / somma
        posa(da, L, p.lunghezza, true)
        da += L
      }
    }
  }

  const inCima = s.sostegni.filter((x) => trovaVoce({ voci } as Documento, x.voce)?.simbolo === 'torre')
  const giuDa = new Map<number, Capo>()
  giunti(s, voce, voci).forEach((g, i) => {
    if (!g) return
    const r = posaGiunto(s, g, sez, daPianta(s.nodi[i], asse), asse - s.quota, inCima.some((x) => nodoSostegno(s, x) === i))
    pezzi.push(r.pezzo)
    if (r.giu) giuDa.set(i, r.giu)
  })

  const torri = inCima.map((x): TorrePosata => {
    const t = trovaVoce({ voci } as Documento, x.voce)!
    const nodo = nodoSostegno(s, x)
    const l = s.lati[x.lato]
    const q = puntoSostegno(s, x)
    // com'è messa l'americana in quel punto
    const arco = arcoLato(s.nodi[l.a], s.nodi[l.b], l.curva)
    const r = asseCurvo(arco ? -Math.sign(arco.ampiezza) / arco.r : 0)((x.t * (arco ? arco.r * Math.abs(arco.ampiezza) : 0)))
    const v = viaLato(s, x.lato, 0)
    const d = piu(per(v.d, r.d[0]), per(vettoriale(SU, v.d), r.d[1]))
    const giu = nodo === null ? null : giuDa.get(nodo)
    const su = (giu && orizzontale(giu.su)) || vettoriale(SU, d)
    const piede: V3 = giu ? [giu.p[0], giu.p[1], 0] : daPianta(q, 0)
    if (nodo === null) {
      // a metà lato il cubo si mette qui; se la serie non ce l'ha, un raccordo tra i due lati e la torre
      const cubo = voce && cuboDi(serieDi(voce))
      const mezzo = voce ? largoCubo(voce) / 2 : 0.145
      const p = daPianta(q, asse)
      if (cubo?.attacchi) {
        const attacchi = cubo.attacchi
        const giro: Giro = [d, vettoriale(SU, d), SU]
        pezzi.push({ ...raccordo(sez, attacchi, p, 'giunto'), fisso: true, giro, capi: attacchi.filter((a) => Math.abs(a.d[0]) > 0.9 || a.d[2] < -0.9).map((a) => metti(giro, p, a)) })
      } else {
        const su0 = viaLato(s, x.lato, 0).su!
        const suQui: V3 = l.giro ? nella({ p: [0, 0, 0], d, su: SU }, { x: Math.sin((l.giro * Math.PI) / 180), y: Math.cos((l.giro * Math.PI) / 180) }) : su0
        pezzi.push(
          raccordo(
            sez,
            [
              { p: per(d, -mezzo), d: per(d, -1), su: suQui },
              { p: per(d, mezzo), d, su: suQui },
              { p: [0, 0, s.quota - asse], d: GIU, su },
            ],
            p,
            'giunto',
          ),
        )
      }
    }
    return { sostegno: x.id, voce: t, piede, su, pezzi: posaTorre(torreStruttura(s, t, voce), t, piede, su) }
  })
  return { pezzi, torri, asse, sopra }
}
