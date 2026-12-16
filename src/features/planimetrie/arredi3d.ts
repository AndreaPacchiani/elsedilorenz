import { BufferAttribute, BufferGeometry, CylinderGeometry, Group, Mesh, type Object3D } from 'three'
import type { IdArredo } from './arredi'
import { FORME_MUSICA } from './manichini3d'
import { officina, type Base, type Officina, type Opz, type P3 } from './officina3d'
import veicoli from './modelli/veicoli.json'

/**
 * Forme 3D degli oggetti da evento. Misure in metri, centro in (0, 0) a
 * terra, il fronte guarda +z (la +y della pianta).
 *
 * I veicoli sono modelli veri, di pubblico dominio (vedi modelli/LICENZA.txt):
 * il file è già in misura, solo posizioni e triangoli. Tutto il resto si
 * costruisce qui con scatole, cilindri e profili.
 */


// ---------------------------------------------------------------------
// Veicoli
// ---------------------------------------------------------------------

type Veicolo = { misure: number[]; parti: Record<string, string[]> }
const VEICOLI = veicoli as unknown as Record<string, Veicolo>

const TINTE: Record<string, [string, Opz?]> = {
  nero: ['#15181d', { ruvido: 0.7 }],
  bianco: ['#f1f3f5', { ruvido: 0.35 }],
  vetri: ['#1f2b3a', { metallo: 0.5, ruvido: 0.15 }],
  gomme: ['#1a1c20', { ruvido: 0.9 }],
  cerchi: ['#b8c0ca', { metallo: 0.6, ruvido: 0.35 }],
  fari: ['#fff3c4', { ruvido: 0.2 }],
  stop: ['#c81e1e', { ruvido: 0.3 }],
  blu: ['#2563eb', { ruvido: 0.3 }],
  grigio: ['#6b7280'],
  giallo: ['#e0b400'],
  rosso: ['#c0392b'],
  cassone: ['#e8ecf0', { ruvido: 0.5 }],
}
const CARROZZERIA: Record<string, string> = {
  auto: '#5b7fa6',
  suv: '#3d4b5e',
  sportiva: '#c0392b',
  limousine: '#1b1f26',
  pickup: '#3f6b4f',
  furgone: '#f1f3f5',
  ambulanza: '#f8fafc',
  motrice: '#2b5fa8',
  bilico: '#2b5fa8',
  bus: '#2f6fb5',
  pompieri: '#c62f25',
}

const numeri = (b64: string): ArrayBuffer => {
  const s = atob(b64)
  const u = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i)
  return u.buffer
}

/** Il modello intero (posizioni in millimetri nel file), con lo scarto z del centro */
function veicolo({ mat }: Base, g: Object3D, quale: string, z = 0) {
  for (const [ruolo, [pos, ind]] of Object.entries(VEICOLI[quale].parti)) {
    const mm = new Int16Array(numeri(pos))
    const m = new Float32Array(mm.length)
    for (let i = 0; i < mm.length; i++) m[i] = mm[i] / 1000
    const piena = new BufferGeometry()
    piena.setAttribute('position', new BufferAttribute(m, 3))
    piena.setIndex(new BufferAttribute(new Uint16Array(numeri(ind)), 1))
    // facce piane: ogni triangolo ha la sua normale
    const forma = piena.toNonIndexed()
    forma.computeVertexNormals()
    piena.dispose()
    const [colore, o] = ruolo === 'corpo' ? ([CARROZZERIA[quale], { metallo: 0.25, ruvido: 0.35 }] as [string, Opz]) : (TINTE[ruolo] ?? ['#94a3b8'])
    const me = new Mesh(forma, mat(colore, o))
    me.position.z = z
    g.add(me)
  }
}

// ---------------------------------------------------------------------
// Un pezzo per volta
// ---------------------------------------------------------------------

const ACCIAIO: [string, Opz] = ['#c3cad3', { metallo: 0.55, ruvido: 0.35 }]

/** Sedia con il centro in (x, z), girata di g (0 = guarda +z) */
function sedia(k: Officina, x: number, z: number, g: number, colore = '#c3ccd8') {
  const c = Math.cos(g)
  const s = Math.sin(g)
  const a = (dx: number, dz: number): [number, number] => [x + dx * c + dz * s, z - dx * s + dz * c]
  const tela = k.mat(colore, { ruvido: 0.7 })
  const gambe = k.mat(...ACCIAIO)
  const [sx, sz] = a(0, 0.02)
  k.box(tela, 0.42, 0.04, 0.4, sx, 0.44, sz, g)
  const [bx, bz] = a(0, -0.2)
  k.box(tela, 0.42, 0.34, 0.03, bx, 0.52, bz, g)
  for (const dx of [-0.19, 0.19]) {
    const [p, q] = a(dx, -0.2)
    const [r, t] = a(dx, 0.2)
    k.tubo(gambe, 0.022, [p, 0, q], [p, 0.86, q])
    k.tubo(gambe, 0.022, [r, 0, t], [r, 0.45, t])
  }
}

type Costruttore = (k: Officina, l: number, p: number, h: number) => void

/** Un pezzo largo l, profondo p e alto h (i pezzi ripetuti hanno sempre le misure del catalogo) */
const FORME: Partial<Record<IdArredo, Costruttore>> = {
  transenna: (k, l) => {
    const m = k.mat(...ACCIAIO)
    const w = l / 2 - 0.05
    for (const y of [1.08, 0.22]) k.tubo(m, 0.042, [-w, y, 0], [w, y, 0])
    for (const x of [-w, w]) k.tubo(m, 0.042, [x, 0.12, 0], [x, 1.08, 0])
    for (let i = 1; i < 19; i++) k.tubo(m, 0.018, [-w + (2 * w * i) / 19, 0.22, 0], [-w + (2 * w * i) / 19, 1.08, 0])
    for (const x of [-0.34 * l, 0.34 * l]) {
      k.box(m, 0.05, 0.025, 0.5, x, 0, 0)
      for (const z of [-0.2, 0.2]) k.tubo(m, 0.03, [x, 0.02, z], [x, 0.22, 0])
    }
  },
  antipanico: (k, l, p, h) => {
    const m = k.mat(...ACCIAIO)
    const scuro = k.mat('#8f99a6', { metallo: 0.5, ruvido: 0.4 })
    // il pubblico sta davanti, con i piedi sulla pedana; dietro i puntoni e il gradino della sicurezza
    const z = -0.1
    k.box(scuro, l - 0.02, 0.03, p)
    k.box(m, l - 0.03, h - 0.1, 0.04, 0, 0.03, z)
    k.tubo(m, 0.07, [-l / 2 + 0.02, h - 0.04, z], [l / 2 - 0.02, h - 0.04, z])
    for (const x of [-l / 2 + 0.08, l / 2 - 0.08]) k.tubo(m, 0.05, [x, h - 0.2, z], [x, 0.05, -p / 2 + 0.1])
    k.box(scuro, l - 0.06, 0.03, 0.28, 0, 0.35, z - 0.2)
  },
  recinzione: (k, l) => {
    const m = k.mat(...ACCIAIO)
    const w = l / 2 - 0.04
    for (const x of [-w, w]) {
      k.tubo(m, 0.045, [x, 0.08, 0], [x, 2, 0])
      k.box(k.mat('#9aa3af', { ruvido: 0.95 }), 0.24, 0.14, 0.5, x - Math.sign(x) * 0.08, 0, 0)
    }
    for (const y of [0.2, 1.1, 1.98]) k.tubo(m, 0.035, [-w, y, 0], [w, y, 0])
    for (let i = 1; i < 24; i++) k.tubo(m, 0.012, [-w + (2 * w * i) / 24, 0.2, 0], [-w + (2 * w * i) / 24, 1.98, 0])
    for (let i = 1; i < 8; i++) k.tubo(m, 0.012, [-w, 0.2 + i * 0.22, 0], [w, 0.2 + i * 0.22, 0])
  },
  jersey: (k, l, p, h) => {
    const z = p / 2
    const fianco: [number, number][] = [[-z, 0], [z, 0], [z, 0.18], [z * 0.45, 0.36], [z * 0.32, h], [-z * 0.32, h], [-z * 0.45, 0.36], [-z, 0.18]]
    k.profilo(k.mat('#d6402f', { ruvido: 0.45 }), fianco, l / 2 - 0.015, -l / 4)
    k.profilo(k.mat('#f4f5f7', { ruvido: 0.45 }), fianco, l / 2 - 0.015, l / 4)
  },
  tendinastro: (k, l, _p, h) => {
    const nero = k.mat('#22262d', { metallo: 0.4, ruvido: 0.35 })
    for (const x of [-l / 2 + 0.17, l / 2 - 0.17]) {
      k.cil(nero, 0.32, 0.03, x)
      k.cil(nero, 0.06, h, x)
    }
    k.box(k.mat('#b91c1c'), l - 0.02, 0.05, 0.012, 0, h - 0.1, 0)
  },
  passacavi: (k, l, p, h) => {
    const z = p / 2
    k.profilo(k.mat('#1f2329', { ruvido: 0.9 }), [[-z, 0], [z, 0], [z * 0.45, h * 0.9], [-z * 0.45, h * 0.9]], l - 0.01)
    k.box(k.mat('#f5c518'), l - 0.02, h * 0.15, p * 0.42, 0, h * 0.88, 0)
  },
  cono: (k, l, _p, h) => {
    k.box(k.mat('#22262d'), l, 0.03, l)
    k.cono(k.mat('#f2692b', { ruvido: 0.5 }), l * 0.75, h - 0.03, l * 0.75, 0.03)
    // la fascia bianca: un tronco di cono poco più largo
    const fascia = new CylinderGeometry(0.066, 0.094, 0.1, 24, 1, true)
    const me = k.box(k.mat('#ffffff'), 1, 1, 1)
    me.geometry = fascia
    me.position.y = 0.24
  },


  muletto: (k) => {
    const giallo = k.mat('#f0b323', { ruvido: 0.4 })
    const nero = k.mat('#22262d', { ruvido: 0.6 })
    k.box(giallo, 1.05, 0.55, 1.5, 0, 0.22, -0.75)
    k.box(giallo, 1.05, 0.35, 0.55, 0, 0.77, -1.35)
    k.box(nero, 0.5, 0.12, 0.45, 0, 0.78, -0.75)
    k.box(nero, 0.5, 0.5, 0.1, 0, 0.85, -1)
    for (const x of [-0.46, 0.46]) {
      k.tubo(nero, 0.06, [x, 0.75, 0], [x, 2.1, -0.25])
      k.tubo(nero, 0.06, [x, 1, -1.35], [x, 2.1, -1.15])
      k.ruota(nero, 0.62, 0.22, x, 0.05)
      k.ruota(nero, 0.5, 0.2, x, -1.35)
    }
    k.box(nero, 1, 0.05, 1, 0, 2.08, -0.7)
    const acciaio = k.mat('#4b5563', { metallo: 0.5 })
    for (const x of [-0.3, 0.3]) {
      k.box(acciaio, 0.09, 2.1, 0.1, x, 0.05, 0.52)
      k.box(acciaio, 0.12, 0.045, 1.15, x * 0.95, 0.06, 1.2)
    }
    for (const y of [0.1, 0.5]) k.box(acciaio, 0.95, 0.08, 0.05, 0, y, 0.62)
  },
  foodtruck: (k, l, p, h) => {
    const z = p / 2 - 0.3
    const corpo = k.mat('#f3f0e8', { ruvido: 0.45 })
    const arancio = k.mat('#e8722a', { ruvido: 0.45 })
    // cassone e muso (il muso guarda +x)
    k.box(corpo, l - 1.1, h - 0.5, p - 0.35, -0.55, 0.5, -0.15)
    k.box(arancio, l - 1.08, 0.35, p - 0.33, -0.55, 0.5, -0.15)
    k.box(corpo, 1.1, 0.85, p - 0.45, l / 2 - 0.55, 0.45, -0.15)
    k.box(k.mat('#1f2b3a', { metallo: 0.5, ruvido: 0.15 }), 0.75, 0.75, p - 0.5, l / 2 - 0.75, 1.3, -0.15)
    k.box(k.mat('#fff3c4'), 0.03, 0.15, 0.3, l / 2 + 0.005, 0.75, -0.8)
    k.box(k.mat('#fff3c4'), 0.03, 0.15, 0.3, l / 2 + 0.005, 0.75, 0.5)
    // finestra di vendita, banco e tenda
    k.box(k.mat('#2a2f38'), 2.5, 0.95, 0.04, -0.75, 1.2, z - 0.01)
    k.box(k.mat('#b98b4e'), 2.6, 0.05, 0.3, -0.75, 1.12, z + 0.14)
    const tenda = k.box(arancio, 2.8, 0.04, 0.75, -0.75, 2.2, z + 0.3)
    tenda.rotation.x = 0.28
    const gomme = k.mat('#1a1c20', { ruvido: 0.9 })
    for (const x of [-1.6, l / 2 - 0.75]) {
      for (const q of [-p / 2 + 0.2, z - 0.1]) {
        const r = k.cil(gomme, 0.7, 0.24, x, 0, q)
        r.rotation.x = Math.PI / 2
        r.position.y = 0.35
      }
    }
  },

  sedie: (k) => sedia(k, 0, 0.05, 0),
  tondo: (k) => {
    k.cil(k.mat('#f5f3ee', { ruvido: 0.8 }), 1.68, 0.72)
    k.cil(k.mat('#ffffff', { ruvido: 0.7 }), 1.72, 0.03, 0, 0.72)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      sedia(k, Math.sin(a) * 1.14, Math.cos(a) * 1.14, a + Math.PI, '#e9e4da')
    }
  },
  tavolo: (k, l, p, h) => {
    k.box(k.mat('#c49a63', { ruvido: 0.6 }), l - 0.02, 0.04, p, 0, h - 0.04, 0)
    const m = k.mat('#3b424e', { metallo: 0.4 })
    for (const x of [-l / 2 + 0.15, l / 2 - 0.15]) for (const z of [-p / 2 + 0.1, p / 2 - 0.1]) k.tubo(m, 0.04, [x, 0, z], [x, h - 0.04, z])
  },
  birreria: (k) => {
    const legno = k.mat('#d08a3c', { ruvido: 0.6 })
    const m = k.mat('#3f6b4f', { metallo: 0.3 })
    k.box(legno, 2.2, 0.035, 0.5, 0, 0.735, 0)
    for (const x of [-0.85, 0.85]) {
      for (const z of [-0.2, 0.2]) k.tubo(m, 0.035, [x, 0, z], [x, 0.735, z * 0.8])
      for (const v of [-1, 1]) for (const z of [-0.09, 0.09]) k.tubo(m, 0.03, [x, 0, v * 0.555 + z], [x, 0.44, v * 0.555 + z * 0.8])
    }
    for (const v of [-1, 1]) k.box(legno, 2.2, 0.035, 0.25, 0, 0.44, v * 0.555)
  },
  alto: (k, l, _p, h) => {
    const m = k.mat(...ACCIAIO)
    k.cil(k.mat('#ffffff', { ruvido: 0.4 }), l, 0.03, 0, h - 0.03)
    k.cil(m, 0.06, h - 0.03)
    k.cil(m, 0.45, 0.02)
  },
  divano: (k, l, p) => {
    const t = k.mat('#8b7bc8', { ruvido: 0.85 })
    const c = k.mat('#a294d6', { ruvido: 0.85 })
    k.box(t, l, 0.3, p, 0, 0.08, 0)
    k.box(t, l, 0.42, 0.22, 0, 0.33, -p / 2 + 0.11)
    for (const x of [-l / 2 + 0.09, l / 2 - 0.09]) k.box(t, 0.18, 0.26, p, x, 0.33, 0)
    for (const x of [-l / 4 + 0.05, l / 4 - 0.05]) k.box(c, l / 2 - 0.13, 0.13, p - 0.26, x, 0.36, 0.1)
  },

  gazebo: (k, l, p, h) => {
    const m = k.mat(...ACCIAIO)
    const telo = k.mat('#f4f6f8', { ruvido: 0.8, opaco: 0.82 })
    const gronda = 2.2
    const [x, z] = [l / 2 - 0.05, p / 2 - 0.05]
    for (const a of [-x, x]) for (const b of [-z, z]) k.tubo(m, 0.05, [a, 0, b], [a, gronda + 0.2, b])
    for (const b of [-z, z]) k.box(telo, l - 0.04, 0.25, 0.02, 0, gronda, b)
    for (const a of [-x, x]) k.box(telo, 0.02, 0.25, p - 0.04, a, gronda, 0)
    k.cono(telo, l - 0.02, h - gronda - 0.25, p - 0.02, gronda + 0.25, 4)
  },
  tendone: (k, l, p, h) => {
    const m = k.mat(...ACCIAIO)
    const telo = k.mat('#f1f4f7', { ruvido: 0.8, opaco: 0.5 })
    const gronda = Math.max(2, h * 0.6)
    const colmo = Math.max(gronda + 0.3, h)
    const n = Math.max(1, Math.round(p / 5))
    for (let i = 0; i <= n; i++) {
      const z = -p / 2 + (p * i) / n
      for (const x of [-l / 2, l / 2]) {
        k.tubo(m, 0.14, [x, 0, z], [x, gronda, z])
        k.tubo(m, 0.12, [x, gronda, z], [0, colmo, z])
      }
    }
    for (const [x, y] of [[-l / 2, gronda], [l / 2, gronda], [0, colmo]]) k.tubo(m, 0.1, [x, y, -p / 2], [x, y, p / 2])
    // due falde sottili
    const falda = Math.hypot(l / 2, colmo - gronda)
    for (const v of [-1, 1]) {
      const f = k.box(telo, falda, 0.02, p + 0.1, (v * l) / 4, (gronda + colmo) / 2 + 0.06, 0)
      f.rotation.z = (-v * Math.atan2(colmo - gronda, l / 2))
    }
  },
  bancone: (k, l, p, h) => {
    k.box(k.mat('#8a5a2f', { ruvido: 0.6 }), l, h - 0.06, p - 0.15, 0, 0, -0.04)
    k.box(k.mat('#a87441', { ruvido: 0.6 }), l - 0.12, h - 0.3, 0.02, 0, 0.12, p / 2 - 0.11)
    k.box(k.mat('#2a2f38', { ruvido: 0.3 }), l, 0.06, p, 0, h - 0.06, 0)
  },
  bagno: (k, l, p, h) => {
    const blu = k.mat('#2f6fd0', { ruvido: 0.5 })
    k.box(blu, l - 0.06, h - 0.2, p - 0.04, 0, 0.1, 0)
    k.box(k.mat('#22262d'), l - 0.1, 0.1, p - 0.1)
    k.box(k.mat('#dfe7f2', { ruvido: 0.5 }), l - 0.28, h - 0.55, 0.03, 0, 0.18, p / 2 - 0.015)
    k.box(k.mat('#16a34a'), 0.12, 0.06, 0.02, l / 2 - 0.26, 1.1, p / 2 + 0.005)
    k.box(k.mat('#eef2f7', { ruvido: 0.5 }), l - 0.02, 0.1, p, 0, h - 0.1, 0)
    k.cil(k.mat('#22262d'), 0.1, 0.2, -l / 2 + 0.2, h - 0.05, -p / 2 + 0.2)
  },
  generatore: (k, l, p, h) => {
    const nero = k.mat('#22262d', { ruvido: 0.7 })
    const giallo = k.mat('#e9b824', { ruvido: 0.45 })
    k.box(nero, l, 0.2, p)
    k.box(giallo, l - 0.06, h - 0.3, p - 0.06, 0, 0.2, 0)
    for (const v of [-1, 1]) {
      for (let i = 0; i < 7; i++) k.box(nero, 0.75, 0.05, 0.02, l / 2 - 0.6, 0.5 + i * 0.12, v * (p / 2 - 0.025))
      k.box(nero, 1.2, 0.95, 0.015, -0.55, 0.4, v * (p / 2 - 0.03))
    }
    k.cil(nero, 0.12, 0.25, -l / 2 + 0.5, h - 0.12, 0)
  },
  container: (k, l, p, h) => {
    const c = k.mat('#2f7d74', { ruvido: 0.6 })
    const s = k.mat('#27685f', { ruvido: 0.6 })
    k.box(c, l - 0.06, h - 0.06, p - 0.08, 0, 0.03, 0)
    for (let i = 0; i < 20; i++) for (const v of [-1, 1]) k.box(s, 0.12, h - 0.35, 0.03, -l / 2 + 0.25 + (i * (l - 0.5)) / 19, 0.17, v * (p / 2 - 0.03))
    for (const x of [-l / 2 + 0.06, l / 2 - 0.06]) for (const z of [-p / 2 + 0.06, p / 2 - 0.06]) k.box(s, 0.12, h, 0.12, x, 0, z)
    // porte sul lato corto
    for (const z of [-0.55, -0.2, 0.2, 0.55]) k.tubo(k.mat(...ACCIAIO), 0.04, [l / 2 - 0.01, 0.15, z], [l / 2 - 0.01, h - 0.15, z])
  },
  torrefaro: (k, l, p, h) => {
    const giallo = k.mat('#e9b824', { ruvido: 0.45 })
    const m = k.mat(...ACCIAIO)
    k.box(giallo, 0.85, 0.75, 1.2, 0, 0.3, 0)
    for (const x of [-0.5, 0.5]) k.ruota(k.mat('#1a1c20', { ruvido: 0.9 }), 0.55, 0.16, x, 0)
    for (const x of [-l / 2 + 0.05, l / 2 - 0.05]) for (const z of [-p / 2 + 0.05, p / 2 - 0.05]) {
      k.tubo(m, 0.06, [x * 0.4, 0.35, z * 0.5], [x, 0.1, z])
      k.cil(m, 0.14, 0.1, x, 0, z)
    }
    k.tubo(m, 0.14, [0, 1, 0], [0, h * 0.55, 0])
    k.tubo(m, 0.09, [0, h * 0.5, 0], [0, h - 0.2, 0])
    k.box(m, 1.3, 0.06, 0.06, 0, h - 0.4, 0)
    for (const x of [-0.45, 0.45]) for (const y of [h - 0.36, h - 0.78]) {
      k.box(k.mat('#2a2f38'), 0.42, 0.32, 0.14, x, y, 0.08)
      k.box(k.mat('#fff6d8', { ruvido: 0.2 }), 0.36, 0.26, 0.02, x, y + 0.03, 0.16)
    }
  },
  estintore: (k) => {
    const rosso = k.mat('#c81e1e', { ruvido: 0.35 })
    const nero = k.mat('#22262d')
    k.cil(nero, 0.28, 0.04)
    k.cil(rosso, 0.17, 0.5, 0, 0.04)
    k.palla(rosso, 0.17, 0.12, 0.17, 0, 0.54, 0)
    k.cil(nero, 0.05, 0.1, 0, 0.58)
    k.box(nero, 0.04, 0.03, 0.16, 0, 0.66, 0.03)
    k.tubo(nero, 0.025, [0.03, 0.6, 0.04], [0.1, 0.2, 0.04])
    k.box(k.mat('#e5e7eb'), 0.2, 0.2, 0.012, 0, 0.75, -0.06)
    k.box(rosso, 0.18, 0.18, 0.014, 0, 0.76, -0.06)
  },
  cestino: (k, l, p, h) => {
    const verde = k.mat('#3d6b4c', { ruvido: 0.6 })
    const z = p / 2
    k.profilo(verde, [[-z + 0.1, 0.06], [z - 0.12, 0.06], [z - 0.03, h - 0.12], [-z + 0.06, h - 0.12]], l - 0.1)
    k.box(k.mat('#335c40', { ruvido: 0.6 }), l - 0.04, 0.07, p - 0.02, 0, h - 0.12, 0)
    for (const x of [-l / 2 + 0.08, l / 2 - 0.08]) k.ruota(k.mat('#1a1c20'), 0.2, 0.05, x, -z + 0.12)
  },
  pianta: (k, l, _p, h) => {
    k.cil(k.mat('#b4643c', { ruvido: 0.85 }), l * 0.5, 0.42)
    k.cil(k.mat('#b4643c', { ruvido: 0.85 }), l * 0.58, 0.06, 0, 0.38)
    k.cil(k.mat('#6b4a2f'), 0.05, h * 0.4, 0, 0.42)
    const v = k.mat('#4d8b4a', { ruvido: 0.9 })
    for (let i = 0; i < 5; i++) k.palla(v, l * 0.5, 0.5, l * 0.5, Math.cos(i * 1.257) * l * 0.2, h - 0.55, Math.sin(i * 1.257) * l * 0.2)
    k.palla(k.mat('#5a9c55', { ruvido: 0.9 }), l * 0.55, 0.55, l * 0.55, 0, h - 0.28, 0)
  },
  siepe: (k, l, p, h) => {
    k.box(k.mat('#3f7a3d', { ruvido: 0.95 }), l, h - 0.06, p - 0.06, 0, 0, 0)
    const v = k.mat('#4d8b4a', { ruvido: 0.95 })
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) k.palla(v, 0.3, 0.3, p * 1.02, -l / 2 + 0.125 + i * 0.25, 0.14 + (j * (h - 0.26)) / 4, 0)
  },
  albero: (k, l, p, h) => {
    const d = Math.min(l, p)
    k.cil(k.mat('#6f5138', { ruvido: 0.95 }), Math.max(0.12, d * 0.07), h * 0.5)
    const v = k.mat('#4d8b4a', { ruvido: 0.95 })
    const w = k.mat('#5a9c55', { ruvido: 0.95 })
    for (let i = 0; i < 5; i++) k.palla(i % 2 ? v : w, l * 0.58, h * 0.42, p * 0.58, Math.cos(i * 1.257) * l * 0.21, h * 0.55, Math.sin(i * 1.257) * p * 0.21)
    k.palla(v, l * 0.68, h * 0.45, p * 0.68, 0, h * 0.77, 0)
  },
}

/** Un pezzo del catalogo dentro il gruppo g (la tribuna no: vedi tribuna3d) */
export function arredo3d(base: Base, g: Object3D, id: IdArredo, larghezza: number, profondita: number, altezza: number, variante = 0) {
  if (id === 'camion') {
    // la motrice del bilico con un cassone fisso
    veicolo(base, g, 'motrice', profondita / 2 - VEICOLI.motrice.misure[2] / 2)
    const k = officina(base, g)
    k.box(base.mat(...TINTE.cassone), 2.55, altezza - 1.05, 6.6, 0, 1.05, -1.2)
    k.box(base.mat(...TINTE.nero), 1, 0.25, 6.6, 0, 0.8, -1.2)
    for (const z of [-3.2, -2.1]) for (const x of [-1.05, 1.05]) k.ruota(base.mat(...TINTE.gomme), 0.98, 0.34, x, z)
    k.box(base.mat(...TINTE.stop), 2.3, 0.12, 0.03, 0, 0.9, -profondita / 2 - 0.01)
  } else if (VEICOLI[id]) veicolo(base, g, id)
  else if (FORME[id]) FORME[id](officina(base, g), larghezza, profondita, altezza)
  else FORME_MUSICA[id]?.(officina(base, g), larghezza, profondita, altezza, variante)
}

/** Tribuna: i gradoni (la prima fila è davanti, verso +z) e un sedile per posto */
export function tribuna3d(base: Base, larghezza: number, posti: number, file: number, profondita: number, altezza: number): { gradoni: Group; sedile: Group; dove: P3[] } {
  const gradoni = new Group()
  const k = officina(base, gradoni)
  const d = profondita / file
  const h = altezza / file
  const dove: P3[] = []
  for (let j = 0; j < file; j++) {
    const z = profondita / 2 - (j + 0.5) * d
    k.box(base.mat(j % 2 ? '#7d8796' : '#8a94a3', { ruvido: 0.8 }), larghezza, (j + 1) * h, d, 0, 0, z)
    for (let i = 0; i < posti; i++) dove.push([-larghezza / 2 + ((i + 0.5) * larghezza) / posti, (j + 1) * h, z])
  }
  // ringhiera dietro
  const m = base.mat(...ACCIAIO)
  const z = -profondita / 2 + 0.05
  for (const y of [altezza + 0.55, altezza + 1.05]) k.tubo(m, 0.045, [-larghezza / 2, y, z], [larghezza / 2, y, z])
  const n = Math.max(1, Math.round(larghezza / 1.5))
  for (let i = 0; i <= n; i++) k.tubo(m, 0.045, [-larghezza / 2 + (larghezza * i) / n, altezza, z], [-larghezza / 2 + (larghezza * i) / n, altezza + 1.05, z])
  const sedile = new Group()
  const s = officina(base, sedile)
  const blu = base.mat('#2f6fd0', { ruvido: 0.5 })
  s.box(blu, 0.42, 0.04, 0.38, 0, 0.38, -0.05)
  s.box(blu, 0.42, 0.32, 0.03, 0, 0.42, -0.24)
  s.box(base.mat('#4b5563'), 0.06, 0.38, 0.2, 0, 0, -0.08)
  return { gradoni, sedile, dove }
}
