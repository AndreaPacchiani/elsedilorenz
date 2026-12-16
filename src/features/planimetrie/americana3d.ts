import { Box3, BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Vector3, type Camera, type Object3D } from 'three'
import { anello, type Forma, type Parte, type Tubo } from './americane/forma3d'
import type { Posato } from './americane/posa'
import { applica, per, type V3 } from './americane/spazio'

/**
 * Dai pezzi posati (americane/posa.ts) all'immagine. Ogni forma si costruisce
 * una volta sola e si ripete dove serve: i pezzi uguali si disegnano insieme.
 * Di ogni pezzo ci sono tre versioni: da vicino con tutto, da lontano con tubi
 * più semplici, da lontanissimo solo i correnti, ingrossati e del colore del tipo
 * (veri sarebbero più sottili di un punto dello schermo e sparirebbero).
 */

const TINTE = { corrente: '#d5dae1', giunzione: '#2a2f38', giunto: '#8d96a3', vecchio: '#d97706', manca: '#dc2626' }
const LIVELLI = ['vicino', 'lontano', 'lontanissimo'] as const
type Livello = (typeof LIVELLI)[number]
/** quante facce ha un tubo, per parte: 0 = non si disegna */
const LATI: Record<Livello, Record<Parte, number>> = {
  vicino: { corrente: 10, diagonale: 6, telaio: 6, giunzione: 10 },
  lontano: { corrente: 4, diagonale: 3, telaio: 3, giunzione: 0 },
  lontanissimo: { corrente: 4, diagonale: 0, telaio: 0, giunzione: 0 },
}
/** Fin dove si usa ogni versione, in metri dalla struttura */
const FINO: Record<Livello, number> = { vicino: 22, lontano: 50, lontanissimo: Infinity }
const GROSSO = 2.4

function colori(p: Pick<Posato, 'tinta'>, colore: string): Record<Parte, string> {
  if (p.tinta === 'manca' || p.tinta === 'vecchio') {
    const c = TINTE[p.tinta]
    return { corrente: c, diagonale: c, telaio: c, giunzione: TINTE.giunzione }
  }
  const c = p.tinta === 'giunto' ? TINTE.giunto : colore
  return { corrente: TINTE.corrente, diagonale: c, telaio: c, giunzione: TINTE.giunzione }
}

/** (x, y, z in su) → scena di three.js (y in su) */
const inScena = (v: V3): V3 => [v[0], v[2], -v[1]]

/** I tubi di un pezzo in una geometria sola, con il colore su ogni punto */
function geometria(forma: Forma, livello: Livello, tinte: Record<Parte, string>): BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const col: number[] = []
  const indici: number[] = []
  const punto = (p: V3, n: V3, c: Color) => {
    pos.push(...p)
    nor.push(...n)
    col.push(c.r, c.g, c.b)
    return pos.length / 3 - 1
  }
  const cache = new Map<string, Color>()
  for (const tubo of forma.tubi) {
    const lati = LATI[livello][tubo.parte]
    if (!lati) continue
    const c = cache.get(tinte[tubo.parte]) ?? new Color(tinte[tubo.parte])
    if (livello === 'lontanissimo' && !cache.size) c.lerp(new Color(tinte.diagonale), 0.45)
    cache.set(tinte[tubo.parte], c)
    const punti = livello !== 'vicino' && tubo.punti.length > 3 ? tubo.punti.filter((_, i, v) => i % 2 === 0 || i === v.length - 1) : tubo.punti
    const t: Tubo = { ...tubo, punti, d: livello === 'lontanissimo' ? tubo.d * GROSSO : tubo.d }
    const anelli = t.punti.map((_, i) => anello(t, i, lati))
    for (let i = 0; i < t.punti.length - 1; i++) {
      const [a, b] = [anelli[i], anelli[i + 1]]
      const asse: V3 = [t.punti[i + 1][0] - t.punti[i][0], t.punti[i + 1][1] - t.punti[i][1], t.punti[i + 1][2] - t.punti[i][2]]
      const l = Math.hypot(...asse) || 1
      const u = per(asse, 1 / l)
      // normale: dal centro del tubo verso fuori, a squadra con l'asse
      const fuori = (q: V3, centro: V3): V3 => {
        const v: V3 = [q[0] - centro[0], q[1] - centro[1], q[2] - centro[2]]
        const s = v[0] * u[0] + v[1] * u[1] + v[2] * u[2]
        const w: V3 = [v[0] - u[0] * s, v[1] - u[1] * s, v[2] - u[2] * s]
        return per(w, 1 / (Math.hypot(...w) || 1))
      }
      const ia = a.map((q) => punto(q, fuori(q, t.punti[i]), c))
      const ib = b.map((q) => punto(q, fuori(q, t.punti[i + 1]), c))
      for (let k = 0; k < lati; k++) {
        const h = (k + 1) % lati
        indici.push(ia[k], ib[h], ib[k], ia[k], ia[h], ib[h])
      }
      // tappi: solo dove il tubo può finire in vista
      if (tubo.parte === 'diagonale' || tubo.parte === 'telaio') continue
      for (const [i2, giro, n] of [
        [i === 0 ? a : null, -1, per(u, -1)],
        [i === t.punti.length - 2 ? b : null, 1, u],
      ] as [V3[] | null, number, V3][]) {
        if (!i2) continue
        const v = i2.map((q) => punto(q, n, c))
        for (let k = 1; k < lati - 1; k++) indici.push(v[0], v[giro > 0 ? k : k + 1], v[giro > 0 ? k + 1 : k])
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  g.setIndex(indici)
  return g
}

type Forme = Record<Livello, BufferGeometry>

/** Quello che serve per disegnare le americane di una scena */
export type Officina3d = { materiale: MeshStandardMaterial; forme: Map<string, Forme>; condivisi: Set<object> }

export function nuovaOfficina3d(condivisi: Set<object>): Officina3d {
  const materiale = new MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.42 })
  condivisi.add(materiale)
  return { materiale, forme: new Map(), condivisi }
}

const matrice = (p: Posato): Matrix4 => {
  const asse = (v: V3, k = 1) => inScena(applica(p.giro, per(v, k)))
  // gli assi del pezzo, nella scena
  const [x, y, z] = [asse([1, 0, 0], p.scala), asse([0, 1, 0]), asse([0, 0, 1])]
  const o = inScena(p.p)
  return new Matrix4().set(x[0], y[0], z[0], o[0], x[1], y[1], z[1], o[1], x[2], y[2], z[2], o[2], 0, 0, 0, 1)
}

/** Niente dito: l'americana si prende dalle sue scatole invisibili, molto più svelte da controllare */
const nienteDito = () => {}

/**
 * I pezzi dentro «g», uguali con uguali. Le forme dei pezzi veri restano pronte
 * per le altre strutture; le altre (un raccordo, un curvo) si buttano con lei.
 */
export function disegnaPezzi(o: Officina3d, g: Object3D, pezzi: { pezzo: Posato; colore: string }[]) {
  if (!pezzi.length) return
  const gruppi = new Map<string, { p: Posato; colore: string; dove: Matrix4[] }>()
  for (const { pezzo, colore } of pezzi) {
    const k = `${pezzo.chiave}|${pezzo.tinta}|${pezzo.tinta === 'tipo' ? colore : ''}`
    const x = gruppi.get(k)
    if (x) x.dove.push(matrice(pezzo))
    else gruppi.set(k, { p: pezzo, colore, dove: [matrice(pezzo)] })
  }
  const gruppo: Record<Livello, Group> = { vicino: new Group(), lontano: new Group(), lontanissimo: new Group() }
  for (const [k, x] of gruppi) {
    let forma = o.forme.get(k)
    if (!forma) {
      const f = x.p.forma()
      const tinte = colori(x.p, x.colore)
      forma = { vicino: geometria(f, 'vicino', tinte), lontano: geometria(f, 'lontano', tinte), lontanissimo: geometria(f, 'lontanissimo', tinte) }
      if (x.p.fisso) {
        o.forme.set(k, forma)
        for (const l of LIVELLI) o.condivisi.add(forma[l])
      }
    }
    for (const l of LIVELLI) {
      const me = new InstancedMesh(forma[l], o.materiale, x.dove.length)
      x.dove.forEach((m, i) => me.setMatrixAt(i, m))
      me.raycast = nienteDito
      gruppo[l].add(me)
    }
  }
  for (const l of LIVELLI) g.add(gruppo[l])
  g.userData.livelli = gruppo
}

const qui = new Vector3()
/** Prima di ogni disegno: da vicino tutti i particolari, da lontano no. I «figli» sono gli oggetti della scena */
export function scegliDettaglio(figli: readonly Object3D[], camera: Camera) {
  camera.getWorldPosition(qui)
  for (const g of figli) {
    const livelli = g.userData.livelli as Record<Livello, Group> | undefined
    if (!livelli) continue
    let box = g.userData.spazio as Box3 | undefined
    if (!box) {
      // lo spazio è quello a riposo: mentre la si trascina si sposta con lei
      const p = g.position.clone()
      g.userData.spazio = box = new Box3().setFromObject(livelli.lontano).translate(p.negate())
    }
    const d = box.distanceToPoint(qui.clone().sub(g.position))
    const quale = LIVELLI.find((l) => d < FINO[l])
    for (const l of LIVELLI) livelli[l].visible = l === quale
  }
}
