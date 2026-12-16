import { SplineCurve, Vector2 } from 'three'
import type { IdArredo } from './arredi'
import { dentro, type Officina, type P3 } from './officina3d'

/**
 * Manichini e strumenti musicali in 3D: disegnati tutti qui con cilindri,
 * palle e sagome, niente modelli presi da fuori. Misure in metri, il fronte
 * guarda +z (verso il pubblico): la sinistra della persona è +x.
 */

type Arto = [P3, P3]
type Vestito = { maglia: string; pantaloni: string; pelle: string; capelli: string }
type Posa = {
  /** altezza rispetto a una persona di 1,75 m */
  scala?: number
  /** altezza del bacino: 0,9 in piedi, circa 0,55 seduti */
  bacino?: number
  /** [gomito, mano] a sinistra (+x) e a destra (−x) */
  braccia?: [Arto, Arto]
  /** [ginocchio, caviglia] */
  gambe?: [Arto, Arto]
  lunghi?: boolean
  gonna?: boolean
  /** per la folla: meno triangoli */
  leggero?: boolean
}

const IN_PIEDI: [Arto, Arto] = [
  [[0.1, 0.48, 0.02], [0.11, 0.08, 0]],
  [[-0.1, 0.48, 0.02], [-0.11, 0.08, 0]],
]
const SEDUTO: [Arto, Arto] = [
  [[0.12, 0.52, 0.42], [0.12, 0.08, 0.42]],
  [[-0.12, 0.52, 0.42], [-0.12, 0.08, 0.42]],
]
const LUNGO_I_FIANCHI: [Arto, Arto] = [
  [[0.26, 1.13, -0.01], [0.25, 0.87, 0.06]],
  [[-0.26, 1.13, -0.01], [-0.25, 0.87, 0.06]],
]
const SULLE_GINOCCHIA: [Arto, Arto] = [
  [[0.25, 0.78, 0.03], [0.13, 0.63, 0.3]],
  [[-0.25, 0.78, 0.03], [-0.13, 0.63, 0.3]],
]
const IN_ALTO: [Arto, Arto] = [
  [[0.3, 1.5, 0.1], [0.26, 1.8, 0.1]],
  [[-0.3, 1.5, 0.1], [-0.26, 1.8, 0.1]],
]

const VESTITI: Vestito[] = [
  { maglia: '#3b82c4', pantaloni: '#334a6b', pelle: '#d9a884', capelli: '#3a2a20' },
  { maglia: '#c2554d', pantaloni: '#2b2f38', pelle: '#8a5a3c', capelli: '#17130f' },
  { maglia: '#e3c767', pantaloni: '#55616f', pelle: '#e8bd9b', capelli: '#8a5a2c' },
  { maglia: '#5c9a6a', pantaloni: '#3a3f4a', pelle: '#c58f68', capelli: '#2a1d16' },
  { maglia: '#e8eaee', pantaloni: '#3f5f8a', pelle: '#e3b592', capelli: '#b98d4f' },
]
const NERO: Vestito = { maglia: '#22262d', pantaloni: '#2b2f38', pelle: '#d9a884', capelli: '#3a2a20' }

function manichino(k: Officina, v: Vestito, o: Posa = {}) {
  const s = o.scala ?? 1
  const bacino = o.bacino ?? 0.9
  const su = bacino - 0.9
  const braccia = o.braccia ?? LUNGO_I_FIANCHI
  const gambe = o.gambe ?? (bacino < 0.8 ? SEDUTO : IN_PIEDI)
  const p = (q: P3): P3 => [q[0] * s, q[1] * s, q[2] * s]
  const maglia = k.mat(v.maglia, { ruvido: 0.85 })
  const pantaloni = k.mat(v.pantaloni, { ruvido: 0.9 })
  const pelle = k.mat(v.pelle, { ruvido: 0.8 })
  const capelli = k.mat(v.capelli, { ruvido: 0.95 })
  const scarpe = k.mat('#22262d')
  const palla = (m: typeof maglia, d: number, [x, y, z]: P3) => {
    if (!o.leggero) k.palla(m, d * s, d * s, d * s, x * s, y * s, z * s)
  }
  gambe.forEach(([ginocchio, caviglia], i) => {
    const anca: P3 = [i ? -0.09 : 0.09, bacino - 0.02, 0]
    const stinco = o.gonna ? pelle : pantaloni
    k.tubo(pantaloni, 0.155 * s, p(anca), p(ginocchio))
    palla(stinco, 0.135, ginocchio)
    k.tubo(stinco, (o.gonna ? 0.09 : 0.12) * s, p(ginocchio), p(caviglia))
    k.box(scarpe, 0.095 * s, 0.085 * s, 0.26 * s, caviglia[0] * s, (caviglia[1] - 0.08) * s, (caviglia[2] + 0.05) * s)
  })
  if (o.gonna && bacino > 0.8) k.tronco(pantaloni, 0.3 * s, 0.46 * s, 0.42 * s, 0, 0.5 * s, 0)
  // bacino, busto, spalle
  k.cil(pantaloni, 0.33 * s, 0.16 * s, 0, (bacino - 0.07) * s, 0, 0.23 * s)
  k.cil(maglia, 0.32 * s, 0.24 * s, 0, (0.97 + su) * s, 0, 0.21 * s)
  k.cil(maglia, 0.37 * s, 0.24 * s, 0, (1.19 + su) * s, 0, 0.235 * s)
  const tonda = o.leggero ? k.pallina : k.palla
  tonda(maglia, 0.42 * s, 0.17 * s, 0.24 * s, 0, (1.42 + su) * s, 0)
  braccia.forEach(([gomito, mano], i) => {
    const spalla: P3 = [i ? -0.2 : 0.2, 1.41 + su, 0]
    palla(maglia, 0.125, spalla)
    k.tubo(maglia, 0.105 * s, p(spalla), p(gomito))
    palla(maglia, 0.1, gomito)
    k.tubo(pelle, 0.075 * s, p(gomito), p(mano))
    palla(pelle, 0.095, mano)
  })
  k.cil(pelle, 0.1 * s, 0.12 * s, 0, (1.45 + su) * s, 0)
  // i bambini hanno la testa un po' più grande
  const t = s < 0.8 ? 1.18 : 1
  const y = (1.625 + su) * s
  tonda(pelle, 0.185 * s * t, 0.25 * s * t, 0.21 * s * t, 0, y, 0)
  tonda(capelli, 0.2 * s * t, 0.17 * s * t, 0.225 * s * t, 0, y + 0.055 * s, -0.018 * s)
  if (o.lunghi) tonda(capelli, 0.22 * s * t, 0.34 * s * t, 0.12 * s * t, 0, y - 0.06 * s, -0.085 * s)
  if (!o.leggero) k.palla(pelle, 0.03 * s, 0.045 * s, 0.04 * s, 0, y - 0.01 * s, 0.108 * s * t)
}

// ---------------------------------------------------------------------
// Strumenti
// ---------------------------------------------------------------------

const acciaio = (k: Officina) => k.mat('#c3cad3', { metallo: 0.55, ruvido: 0.35 })
const nero = (k: Officina) => k.mat('#1c1f25', { ruvido: 0.5 })
const ottone = (k: Officina) => k.mat('#d6a73a', { metallo: 0.6, ruvido: 0.3 })
/** tre piedi attorno a (x, z), da y a terra */
const treppiede = (k: Officina, d: number, apre: number, y: number, x = 0, z = 0) => {
  for (let i = 0; i < 3; i++) k.tubo(acciaio(k), d, [x, y, z], [x + Math.sin(i * 2.094) * apre, 0.01, z + Math.cos(i * 2.094) * apre])
}

/** mezza larghezza della cassa lungo la sua altezza (0 = fondo, 1 = attacco del manico) */
const CASSA: [number, number][] = [[0, 0.06], [0.04, 0.22], [0.13, 0.34], [0.26, 0.37], [0.4, 0.32], [0.52, 0.25], [0.62, 0.25], [0.74, 0.29], [0.86, 0.29], [0.95, 0.2], [1, 0.07]]
/** la stessa linea, ammorbidita */
const FIANCO = new SplineCurve(CASSA.map(([y, x]) => new Vector2(x, y))).getPoints(36).map((p): [number, number] => [p.x, p.y])

/** Strumento a corde in piedi: fondo in (0, 0, 0), corde verso +z. h = altezza della cassa, manico = quanto sporge */
function corde(k: Officina, h: number, spesso: number, manico: number, tinta: string, largo: number, archetto = false) {
  const w = h * largo
  const punti = [...FIANCO.map(([x, y]): [number, number] => [x * w, y * h]), ...[...FIANCO].reverse().map(([x, y]): [number, number] => [-x * w, y * h])]
  const scuro = nero(k)
  k.sagoma(k.mat(tinta, { ruvido: 0.3 }), punti, spesso, -spesso / 2)
  const m = h * 0.105
  // tastiera, manico, paletta
  k.box(scuro, m, manico + h * 0.3, spesso * 0.15 + 0.012, 0, h * 0.7, spesso / 2)
  k.box(k.mat('#7a4a26', { ruvido: 0.5 }), m, manico, 0.025, 0, h, spesso / 2 - 0.015)
  k.box(k.mat('#5a3418', { ruvido: 0.5 }), m * 1.7, h * 0.3, 0.025, 0, h + manico, spesso / 2 - 0.015)
  if (archetto) {
    k.box(scuro, h * 0.13, h * 0.02, 0.06 * h, 0, h * 0.4, spesso / 2 + 0.02 * h)
    for (const x of [-1, 1]) k.box(scuro, 0.012 * h, h * 0.2, 0.005, x * h * 0.15, h * 0.36, spesso / 2)
  } else {
    // i pickup e il ponte
    for (const y of [0.34, 0.54]) k.box(scuro, w * 0.24, h * 0.07, 0.014, 0, h * y, spesso / 2)
    k.box(acciaio(k), w * 0.22, h * 0.05, 0.014, 0, h * 0.19, spesso / 2)
  }
}
const chitarra = (k: Officina) => corde(k, 0.43, 0.045, 0.42, '#c0392b', 0.95)
const basso = (k: Officina) => corde(k, 0.47, 0.045, 0.58, '#2f5f8f', 0.85)

/** Cavalletto con lo strumento appoggiato */
function supporto(k: Officina, strumento: (k: Officina) => void) {
  const m = nero(k)
  k.tubo(m, 0.025, [-0.16, 0.02, 0.14], [0, 0.55, -0.1])
  k.tubo(m, 0.025, [0.16, 0.02, 0.14], [0, 0.55, -0.1])
  k.tubo(m, 0.025, [0, 0.02, -0.2], [0, 0.55, -0.1])
  for (const x of [-0.09, 0.09]) k.tubo(m, 0.025, [x, 0.24, -0.03], [x, 0.24, 0.12])
  strumento(dentro(k, [0, 0.25, 0.05], [-0.2, 0, 0]))
}

/** Tamburo con il centro in p, in piedi o inclinato, con i cerchi */
function tamburo(k: Officina, d: number, h: number, p: P3, inclina = 0, tinta = '#8f1f2b') {
  const q = dentro(k, p, [inclina, 0, 0])
  q.cil(q.mat(tinta, { ruvido: 0.3 }), d, h, 0, -h / 2)
  q.cil(q.mat('#f3f4f6', { ruvido: 0.6 }), d * 0.96, 0.008, 0, h / 2)
  for (const y of [-h / 2, h / 2 - 0.02]) q.cil(acciaio(q), d * 1.04, 0.02, 0, y)
}
function piatto(k: Officina, d: number, p: P3, inclina = 0.2) {
  k.tubo(acciaio(k), 0.025, [p[0], 0.2, p[2]], p)
  treppiede(k, 0.022, 0.22, 0.3, p[0], p[2])
  const q = dentro(k, p, [-inclina, 0, 0])
  q.cil(ottone(q), d, 0.008)
  q.cil(ottone(q), d * 0.25, 0.025)
}
function sgabello(k: Officina, h: number, z: number) {
  k.cil(nero(k), 0.34, 0.08, 0, h - 0.08, z)
  k.tubo(acciaio(k), 0.035, [0, 0.2, z], [0, h - 0.06, z])
  treppiede(k, 0.025, 0.22, 0.3, 0, z)
}

function batteria(k: Officina) {
  // la cassa è coricata, con la pelle davanti verso il pubblico
  tamburo(k, 0.58, 0.45, [0, 0.31, 0.35], Math.PI / 2)
  for (const x of [-0.3, 0.3]) k.tubo(acciaio(k), 0.02, [x * 0.9, 0.3, 0.45], [x * 1.25, 0.01, 0.62])
  tamburo(k, 0.31, 0.22, [0.19, 0.8, 0.25], -0.35)
  tamburo(k, 0.34, 0.24, [-0.19, 0.8, 0.25], -0.35)
  k.tubo(acciaio(k), 0.03, [0, 0.55, 0.3], [0, 0.82, 0.3])
  // timpano e rullante
  tamburo(k, 0.42, 0.4, [-0.56, 0.42, -0.2])
  for (let i = 0; i < 3; i++) {
    const x = -0.56 + Math.sin(i * 2.094) * 0.22
    const z = -0.2 + Math.cos(i * 2.094) * 0.22
    k.tubo(acciaio(k), 0.02, [x, 0.01, z], [x, 0.45, z])
  }
  tamburo(k, 0.36, 0.15, [0.3, 0.6, -0.2], -0.06, '#d8dce2')
  treppiede(k, 0.022, 0.2, 0.52, 0.3, -0.2)
  // charleston (due piatti), crash e ride
  piatto(k, 0.36, [0.68, 0.86, -0.15], 0)
  piatto(k, 0.36, [0.68, 0.89, -0.15], 0)
  piatto(k, 0.42, [0.6, 1.25, 0.4])
  piatto(k, 0.52, [-0.66, 1.12, 0.3])
  sgabello(k, 0.5, -0.65)
}

/** Tasti: chi suona sta dietro (verso −z) */
function tasti(k: Officina, l: number, y: number, z: number) {
  k.box(k.mat('#f7f7f5', { ruvido: 0.3 }), l, 0.02, 0.15, 0, y, z)
  const n = Math.round(l / 0.0235)
  for (let i = 0; i < n - 1; i++) if (![2, 6].includes(i % 7)) k.box(nero(k), 0.012, 0.014, 0.09, -l / 2 + ((i + 1) * l) / n, y + 0.02, z + 0.028)
}
function tastiera(k: Officina) {
  const l = 1.3
  const m = nero(k)
  for (const z of [-0.13, 0.13]) {
    k.tubo(m, 0.035, [-0.42, 0.02, z], [0.42, 0.82, z])
    k.tubo(m, 0.035, [0.42, 0.02, z], [-0.42, 0.82, z])
  }
  for (const x of [-0.42, 0.42]) for (const y of [0.02, 0.83]) k.tubo(m, 0.035, [x, y, -0.17], [x, y, 0.17])
  k.box(m, l, 0.09, 0.34, 0, 0.85, 0)
  tasti(k, l - 0.12, 0.93, -0.085)
  k.box(k.mat('#60a5fa', { ruvido: 0.2 }), 0.16, 0.005, 0.06, 0, 0.94, 0.08)
}
function consoleDj(k: Officina, l: number, h: number) {
  const m = nero(k)
  k.box(m, l, h - 0.12, 0.05, 0, 0, 0.35)
  k.box(k.mat('#7c3aed', { ruvido: 0.3 }), l - 0.2, 0.04, 0.01, 0, h * 0.45, 0.378)
  for (const x of [-l / 2 + 0.025, l / 2 - 0.025]) k.box(m, 0.05, h - 0.15, 0.7, x)
  k.box(k.mat('#30353f', { ruvido: 0.5 }), l, 0.04, 0.75, 0, h - 0.15, 0)
  for (const x of [-0.5, 0.5]) {
    k.box(m, 0.4, 0.07, 0.42, x, h - 0.11, 0)
    k.cil(acciaio(k), 0.26, 0.02, x, h - 0.04, -0.03)
    k.cil(m, 0.22, 0.025, x, h - 0.04, -0.03)
  }
  k.box(k.mat('#3b424e'), 0.34, 0.08, 0.4, 0, h - 0.11, 0)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) k.cil(acciaio(k), 0.02, 0.02, -0.11 + i * 0.073, h - 0.03, -0.02 + j * 0.07)
}
/** Asta a h metri in (0, z), con il microfono girato verso chi canta (−z) */
function microfono(k: Officina, h: number, z = 0) {
  const m = nero(k)
  k.cil(m, 0.28, 0.025, 0, 0, z)
  k.tubo(m, 0.022, [0, 0.02, z], [0, h - 0.08, z])
  k.tubo(m, 0.032, [0, h - 0.1, z + 0.06], [0, h - 0.02, z - 0.05])
  k.palla(acciaio(k), 0.055, 0.055, 0.055, 0, h - 0.005, z - 0.07)
}
/** Cassa con i suoi coni e la testata sopra (0 = i comandi stanno nella cassa) */
function ampli(k: Officina, l: number, h: number, p: number, nx: number, ny: number, testata: number) {
  const m = nero(k)
  const alta = h - testata
  k.box(m, l, alta, p)
  const d = Math.min((l - 0.06) / nx, (alta - 0.1) / ny) * 0.9
  k.box(k.mat('#4b5563', { ruvido: 0.95 }), l - 0.05, alta - 0.07, 0.012, 0, 0.035, p / 2)
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const q = dentro(k, [((i + 0.5) / nx - 0.5) * (l - 0.06), 0.05 + ((j + 0.5) / ny) * (alta - 0.1), p / 2 + 0.004], [Math.PI / 2, 0, 0])
    q.cil(m, d, 0.012)
    q.palla(k.mat('#6b7280'), d * 0.35, 0.03, d * 0.35, 0, 0.012, 0)
  }
  k.box(m, l - 0.04, testata - 0.01, p * 0.75, 0, alta + 0.01, 0)
  k.box(k.mat('#d8dce2', { metallo: 0.3 }), l - 0.12, testata * 0.45, 0.01, 0, alta + testata * 0.28, p * 0.375)
  for (let i = 0; i < 6; i++) k.palla(m, 0.025, 0.025, 0.03, -l * 0.3 + i * l * 0.12, alta + testata * 0.5, p * 0.375 + 0.012)
}
/** Sassofono: il bocchino in alto verso −z, la campana davanti */
function sax(k: Officina) {
  const o = ottone(k)
  k.tubo(nero(k), 0.02, [0, 0.66, -0.1], [0, 0.68, -0.02])
  k.tubo(o, 0.025, [0, 0.68, -0.02], [0, 0.6, 0.03])
  k.tubo(o, 0.045, [0, 0.62, 0.03], [0, 0.08, 0.05])
  k.palla(o, 0.08, 0.1, 0.12, 0, 0.06, 0.085)
  k.tubo(o, 0.065, [0, 0.07, 0.12], [0, 0.24, 0.15])
  dentro(k, [0, 0.24, 0.15], [0.17, 0, 0]).tronco(o, 0.16, 0.06, 0.12)
  for (let i = 0; i < 6; i++) k.palla(acciaio(k), 0.03, 0.025, 0.02, 0, 0.18 + i * 0.07, 0.07)
}

// ---------------------------------------------------------------------
// Catalogo
// ---------------------------------------------------------------------

type Costruttore = (k: Officina, l: number, p: number, h: number, variante: number) => void

/** Strumenti e persone. variante = chi è, nella folla: così non sono tutti uguali */
export const FORME_MUSICA: Partial<Record<IdArredo, Costruttore>> = {
  batteria: (k) => batteria(k),
  percussioni: (k) => {
    for (const [x, d] of [[-0.2, 0.3], [0.2, 0.27]]) {
      k.tronco(k.mat('#b5652b', { ruvido: 0.4 }), d, d * 0.75, 0.72, x, 0.08, 0)
      k.cil(k.mat('#f3ead8', { ruvido: 0.7 }), d * 0.97, 0.015, x, 0.8)
      k.cil(acciaio(k), d * 1.04, 0.03, x, 0.765)
      k.cil(nero(k), d * 0.8, 0.08, x)
    }
  },
  chitarra: (k) => supporto(k, chitarra),
  basso: (k) => supporto(k, basso),
  ampli: (k, l, p, h) => ampli(k, l, h, p, 2, 1, 0.14),
  cassabasso: (k, l, p, h) => ampli(k, l, h, p, 2, 4, 0.2),
  tastiera: (k) => tastiera(k),
  console: (k, l, _p, h) => consoleDj(k, l, h),
  piano: (k) => {
    const lacca = k.mat('#14161a', { metallo: 0.2, ruvido: 0.15 })
    // visto dall'alto (x, indietro): il lato dritto è quello dei bassi, a sinistra di chi suona
    const cassa: [number, number][] = [[0.75, 0.75], [0.75, -0.95], [0.66, -1.18], [0.42, -1.3], [0.16, -1.22], [0.02, -0.98], [-0.12, -0.66], [-0.42, -0.36], [-0.68, -0.06], [-0.75, 0.25], [-0.75, 0.75]]
    dentro(k, [0, 0.66, 0.25], [-Math.PI / 2, 0, 0]).sagoma(lacca, cassa, 0.32)
    // il coperchio aperto, con i cardini sul lato dritto, tenuto dall'asta
    const cardini = dentro(k, [0.75, 0.99, 0.25], [0, 0, -0.55])
    dentro(cardini, [-0.75, 0, 0], [-Math.PI / 2, 0, 0]).sagoma(lacca, [[0.75, 0.4], ...cassa.slice(1, -1), [-0.75, 0.4]], 0.025)
    k.tubo(lacca, 0.025, [-0.3, 0.97, 0.3], [-0.12, 1.5, 0.3])
    k.box(k.mat('#c9a24a', { metallo: 0.5, ruvido: 0.4 }), 1.1, 0.01, 0.6, 0.1, 0.98, 0.15)
    k.box(lacca, 1.5, 0.1, 0.26, 0, 0.62, -0.62)
    tasti(k, 1.24, 0.72, -0.64)
    k.box(lacca, 0.75, 0.2, 0.02, 0, 0.99, -0.28)
    for (const [x, z] of [[-0.62, -0.35], [0.62, -0.35], [0.42, 1.25]]) k.tronco(lacca, 0.14, 0.08, 0.64, x, 0.02, z)
    k.box(nero(k), 0.75, 0.08, 0.34, 0, 0.42, -1.2)
    for (const x of [-0.32, 0.32]) for (const z of [-1.32, -1.08]) k.box(lacca, 0.05, 0.42, 0.05, x, 0, z)
  },
  verticale: (k, l, _p, h) => {
    const legno = k.mat('#5a3320', { ruvido: 0.3 })
    k.box(legno, l, h - 0.02, 0.36, 0, 0, 0.35)
    k.box(legno, l + 0.02, 0.03, 0.4, 0, h - 0.03, 0.34)
    k.box(legno, l, 0.12, 0.3, 0, 0.62, 0.03)
    tasti(k, 1.24, 0.74, 0)
    for (const x of [-l / 2 + 0.05, l / 2 - 0.05]) k.box(legno, 0.08, 0.62, 0.08, x, 0, -0.06)
    k.box(nero(k), 0.6, 0.08, 0.32, 0, 0.42, -0.37)
    for (const x of [-0.25, 0.25]) for (const z of [-0.48, -0.26]) k.box(legno, 0.05, 0.42, 0.05, x, 0, z)
  },
  contrabbasso: (k) => {
    k.tubo(acciaio(k), 0.02, [0, 0, 0.08], [0, 0.16, 0.06])
    corde(dentro(k, [0, 0.14, 0.05], [-0.12, 0, 0]), 1.1, 0.2, 0.42, '#8a4b22', 0.82, true)
    for (const x of [-0.2, 0.2]) k.tubo(nero(k), 0.03, [x, 0.01, -0.27], [0, 0.75, -0.14])
  },
  violoncello: (k) => {
    k.tubo(acciaio(k), 0.015, [0, 0, 0.1], [0, 0.2, 0.06])
    corde(dentro(k, [0, 0.19, 0.05], [-0.2, 0, 0]), 0.75, 0.12, 0.28, '#9a5426', 0.8, true)
    for (const x of [-0.18, 0.18]) k.tubo(nero(k), 0.025, [x, 0.01, -0.25], [0, 0.6, -0.1])
  },
  sax: (k) => {
    treppiede(k, 0.02, 0.17, 0.2, 0, -0.02)
    sax(dentro(k, [0, 0.14, -0.04]))
  },
  microfono: (k, _l, _p, h) => microfono(k, h - 0.03),
  leggio: (k) => {
    const m = nero(k)
    treppiede(k, 0.022, 0.24, 0.25)
    k.tubo(m, 0.025, [0, 0.2, 0], [0, 1.12, 0])
    // le pagine guardano chi suona (−z)
    const q = dentro(k, [0, 1.05, 0], [0.35, 0, 0])
    q.box(m, 0.5, 0.35, 0.012)
    q.box(m, 0.5, 0.012, 0.06, 0, 0, -0.03)
    q.box(k.mat('#fdfdfb', { ruvido: 0.9 }), 0.42, 0.29, 0.004, 0, 0.015, -0.01)
  },

  persona: (k) => manichino(k, VESTITI[0]),
  donna: (k) => manichino(k, { maglia: '#b0527e', pantaloni: '#3b3550', pelle: '#e3b592', capelli: '#6b3f22' }, { scala: 0.96, lunghi: true, gonna: true }),
  bambino: (k) => manichino(k, { maglia: '#f0a530', pantaloni: '#3f6fa8', pelle: '#e3b592', capelli: '#7a4f28' }, { scala: 0.68 }),
  pubblico: (k, _l, _p, _h, i) =>
    manichino(k, VESTITI[i], {
      leggero: true,
      scala: [1, 0.96, 0.94, 1.03, 0.98][i],
      lunghi: i === 2 || i === 4,
      braccia: i === 1 ? IN_ALTO : i === 3 ? [LUNGO_I_FIANCHI[0], IN_ALTO[1]] : undefined,
    }),
  seduta: (posto, _l, _p, _h, i) => {
    // un po' indietro: le ginocchia non toccano la fila davanti
    const k = dentro(posto, [0, 0, -0.1])
    const t = k.mat('#c3ccd8', { ruvido: 0.7 })
    k.box(t, 0.42, 0.04, 0.4, 0, 0.42, 0.02)
    k.box(t, 0.42, 0.34, 0.03, 0, 0.5, -0.2)
    for (const x of [-0.19, 0.19]) {
      k.tubo(acciaio(k), 0.022, [x, 0, -0.19], [x, 0.82, -0.2])
      k.tubo(acciaio(k), 0.022, [x, 0, 0.19], [x, 0.43, 0.19])
    }
    manichino(dentro(k, [0, 0, -0.04]), VESTITI[i], { leggero: true, bacino: 0.54, braccia: SULLE_GINOCCHIA, lunghi: i === 2 || i === 4 })
  },
  carrozzina: (k) => {
    const m = nero(k)
    const a = acciaio(k)
    k.box(m, 0.44, 0.05, 0.42, 0, 0.44, 0)
    k.box(m, 0.44, 0.45, 0.03, 0, 0.5, -0.2)
    for (const x of [-0.27, 0.27]) {
      k.tubo(a, 0.025, [x, 0.3, -0.12], [x, 0.95, -0.22])
      k.tubo(a, 0.025, [x, 0.95, -0.22], [x, 0.95, -0.34])
      k.tubo(a, 0.03, [x, 0.68, -0.2], [x, 0.68, 0.2])
      k.tubo(a, 0.025, [x, 0.45, 0.2], [x * 0.7, 0.1, 0.42])
      k.anello(m, 0.6, 0.035, [x, 0.31, -0.1])
      k.tubo(a, 0.05, [x - 0.03, 0.31, -0.1], [x + 0.03, 0.31, -0.1])
      for (let i = 0; i < 4; i++) {
        const y = Math.sin(i * 0.785) * 0.28
        const z = Math.cos(i * 0.785) * 0.28
        k.tubo(a, 0.008, [x, 0.31 + y, -0.1 + z], [x, 0.31 - y, -0.1 - z])
      }
      k.ruota(m, 0.15, 0.04, x * 0.85, 0.28)
    }
    k.box(m, 0.36, 0.02, 0.18, 0, 0.07, 0.42)
    manichino(k, VESTITI[3], { bacino: 0.56, braccia: SULLE_GINOCCHIA, gambe: [[[0.1, 0.56, 0.36], [0.1, 0.18, 0.38]], [[-0.1, 0.56, 0.36], [-0.1, 0.18, 0.38]]] })
  },

  cantante: (k) => {
    manichino(dentro(k, [0, 0, -0.14]), { ...NERO, maglia: '#b3202c' }, { braccia: [[[0.31, 1.2, 0.08], [0.06, 1.36, 0.29]], [[-0.36, 1.3, 0.02], [-0.42, 1.52, 0.2]]] })
    microfono(k, 1.56, 0.16)
  },
  chitarrista: (k) => {
    manichino(k, NERO, { braccia: [[[0.36, 1.12, 0.05], [0.4, 1.19, 0.22]], [[-0.36, 1.14, 0.02], [-0.12, 1.02, 0.24]]] })
    chitarra(dentro(k, [-0.27, 0.93, 0.18], [0, 0, -1.2]))
    k.tubo(nero(k), 0.035, [-0.22, 0.98, 0.15], [0.17, 1.48, 0.06])
  },
  bassista: (k) => {
    manichino(k, { ...NERO, maglia: '#5b6472', pelle: '#8a5a3c', capelli: '#17130f' }, { braccia: [[[0.38, 1.12, 0.06], [0.48, 1.18, 0.22]], [[-0.36, 1.12, 0.02], [-0.12, 0.98, 0.24]]] })
    basso(dentro(k, [-0.31, 0.88, 0.18], [0, 0, -1.2]))
    k.tubo(nero(k), 0.035, [-0.22, 0.94, 0.15], [0.17, 1.48, 0.06])
  },
  violinista: (k) => {
    manichino(k, { ...NERO, capelli: '#6b3f22' }, { lunghi: true, braccia: [[[0.3, 1.2, 0.18], [0.29, 1.42, 0.46]], [[-0.36, 1.22, 0.1], [-0.22, 1.42, 0.34]]] })
    const v = dentro(k, [0.1, 1.48, 0.08])
    // steso, con le corde in su e il manico in avanti a sinistra
    v.g.rotation.set(-Math.PI / 2, Math.PI + 0.45, 0, 'YXZ')
    corde(v, 0.36, 0.045, 0.14, '#9a4f22', 0.6, true)
    k.tubo(k.mat('#5a3418'), 0.012, [-0.26, 1.43, 0.36], [0.4, 1.56, 0.24])
  },
  sassofonista: (k) => {
    manichino(k, { ...NERO, maglia: '#2f4f7f' }, { braccia: [[[0.31, 1.16, 0.1], [0.03, 1.28, 0.27]], [[-0.31, 1.1, 0.1], [-0.03, 1.06, 0.27]]] })
    sax(dentro(k, [0, 0.9, 0.22]))
  },
  batterista: (k) => {
    batteria(k)
    manichino(dentro(k, [0, 0, -0.65]), { ...NERO, maglia: '#c7ccd4' }, {
      bacino: 0.57,
      braccia: [[[0.31, 0.86, 0.12], [0.22, 0.84, 0.3]], [[-0.34, 0.9, 0.1], [-0.25, 0.95, 0.34]]],
      gambe: [[[0.22, 0.55, 0.34], [0.5, 0.1, 0.44]], [[-0.15, 0.55, 0.4], [-0.08, 0.1, 0.5]]],
    })
    const legno = k.mat('#d8b98a')
    k.tubo(legno, 0.016, [0.22, 0.84, -0.36], [0.29, 0.7, -0.05])
    k.tubo(legno, 0.016, [-0.25, 0.95, -0.32], [-0.22, 0.98, 0.06])
  },
  tastierista: (k) => {
    tastiera(dentro(k, [0, 0, 0.25]))
    manichino(dentro(k, [0, 0, -0.25]), { ...NERO, maglia: '#3f6b4f' }, { braccia: [[[0.3, 1.12, 0.08], [0.22, 1.01, 0.37]], [[-0.3, 1.12, 0.08], [-0.2, 1.01, 0.37]]] })
  },
  dj: (k, l) => {
    consoleDj(dentro(k, [0, 0, 0.35]), l, 1.05)
    const q = dentro(k, [0, 0, -0.35])
    manichino(q, { ...NERO, maglia: '#6d3fc0' }, { braccia: [[[0.35, 1.18, 0.1], [0.45, 1.1, 0.5]], [[-0.42, 1.36, 0.1], [-0.15, 1.6, 0.06]]] })
    for (const x of [-0.105, 0.105]) q.palla(nero(q), 0.04, 0.09, 0.08, x, 1.62, 0)
    for (const x of [-0.1, 0.1]) q.tubo(nero(q), 0.02, [x, 1.68, 0], [0, 1.775, 0])
  },
  tecnico: (k) => {
    manichino(k, { maglia: '#f08a24', pantaloni: '#2f3b4f', pelle: '#d9a884', capelli: '#3a2a20' })
    for (const y of [1.06, 1.24]) k.cil(k.mat('#f4f5d0', { ruvido: 0.2 }), 0.378, 0.045, 0, y, 0, 0.245)
    const giallo = k.mat('#f2c521', { ruvido: 0.35 })
    k.palla(giallo, 0.25, 0.22, 0.28, 0, 1.69, 0)
    k.cil(giallo, 0.27, 0.015, 0, 1.675, 0.03, 0.33)
  },
  sicurezza: (k) => {
    manichino(k, NERO, { scala: 1.03, braccia: [[[0.31, 1.14, 0.02], [0.02, 1.02, 0.17]], [[-0.31, 1.14, 0.02], [-0.02, 1, 0.19]]] })
    k.cil(k.mat('#e8e337', { ruvido: 0.5 }), 0.4, 0.36, 0, 1.08, 0, 0.255)
    k.box(nero(k), 0.22, 0.07, 0.01, 0, 1.26, 0.124)
  },
  cameriere: (k) => {
    const q = dentro(k, [0, 0, -0.1])
    manichino(q, { ...NERO, maglia: '#f4f5f7' }, { braccia: [[[0.3, 1.14, 0.1], [0.28, 1.17, 0.34]], LUNGO_I_FIANCHI[1]] })
    q.box(nero(k), 0.3, 0.45, 0.02, 0, 0.5, 0.12)
    q.cil(acciaio(k), 0.34, 0.015, 0.28, 1.21, 0.34)
    for (const [x, z] of [[0.2, 0.3], [0.35, 0.31], [0.28, 0.43]]) q.cil(k.mat('#f3d27a', { ruvido: 0.15, opaco: 0.8 }), 0.055, 0.16, x, 1.225, z)
  },
}
