import { Camera, Eye, Footprints, Lightbulb, Minus, Navigation2, Plus, Ruler, Tag } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { colMouse, conMouse } from '../../lib/mouse'
import {
  AdditiveBlending,
  Box3,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  Float32BufferAttribute,
  GridHelper,
  Group,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Intersection,
  type Material,
  type Object3D,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { disegnaPezzi, nuovaOfficina3d, scegliDettaglio, type Officina3d } from './americana3d'
import { eVerticale } from './americane/asse'
import { posaStruttura, posaTorre, type Posato } from './americane/posa'
import { profilo } from './americane/quote'
import { arredo, pezziArredo } from './arredi'
import { arredo3d, tribuna3d } from './arredi3d'
import { appendibile, appesiA, ePiatta, lati, latiStruttura, moduli, pianoSotto, posaApparecchio, puntoPiuVicino, puntoSostegno, sopraPalco, strutturaDi, testoPosa, torreSola, type LatoMondo } from './allestimento'
import {
  angoliOggetto,
  APERTURE,
  DAVANZALE,
  distanza,
  eOggetto,
  formatta,
  proiezioneSegmento,
  riquadro,
  riquadroDocumento,
  SIMBOLI,
  trovaVoce,
  ZONE,
  type Apparecchio,
  type Documento,
  type Elemento,
  type Oggetto,
  type Punto,
  type Simbolo,
  type Struttura,
  type Voce,
} from './modello'
import { Passeggiata } from './Passeggiata'
import { cammina, creaMondo, fermo, occhi, punteggio, type Comandi, type Mondo, type Punteggio, type Stato } from './camminata'
import { IconaVoce } from './Simboli'

/**
 * Vista 3D della planimetria (three.js, caricato solo quando serve).
 * Pianta (x, y) in metri → scena (x, altezza, y); la rotazione in pianta
 * (gradi, senso orario con la y in basso) diventa rotation.y = -θ.
 * Si disegna solo mentre la vista si muove (dito, inerzia, passaggi
 * animati): da ferma niente animazione continua, sul telefono non scalda.
 */

type Opzioni = { fasci: boolean; sigle: boolean; pezzi: boolean; muri: boolean }
type Inquadratura = 'pubblico' | 'alto' | 'lato'

const SFONDO = '#151922'
const PAVIMENTO = '#262c37'
const GRIGIO = '#94a3b8'
const RAD = Math.PI / 180

const LUCI: ReadonlySet<Simbolo> = new Set(['testa-spot', 'testa-wash', 'testa-beam', 'par', 'sagomatore', 'seguipersona', 'barra-led', 'blinder', 'strobo'])
/** apertura del fascio (metà angolo, gradi) */
const FASCIO: Partial<Record<Simbolo, number>> = {
  'testa-spot': 9,
  'testa-wash': 16,
  'testa-beam': 2.5,
  par: 13,
  sagomatore: 10,
  seguipersona: 3,
}

function webglDisponibile(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------
// Costruzione della scena
// ---------------------------------------------------------------------

/**
 * Materiali e forme di base, tenuti per tutta l'apertura della vista: i
 * pezzi della scena li condividono (si liberano solo alla chiusura).
 */
type Fabbrica = {
  geo: { box: BoxGeometry; cil: CylinderGeometry; asta: CylinderGeometry; sfera: SphereGeometry; spigoli: EdgesGeometry; cono: ConeGeometry }
  /** opaco < 1: telo che lascia intravedere */
  mat: (colore: string, o?: { metallo?: number; ruvido?: number; opaco?: number }) => Material
  /** oggetti da evento già costruiti: 200 sedie (o 20 auto) usano tutte la stessa forma */
  moduli: Map<string, Mesh[]>
  piatto: (colore: string) => Material
  tratto: (colore: string) => Material
  /** geometrie e materiali condivisi: non si liberano con il pezzo */
  condivisi: Set<object>
  /** forme delle americane, una per pezzo */
  americane: Officina3d
  muro: MeshStandardMaterial
  presa: MeshBasicMaterial
  /** cartellino con la lunghezza di un pezzo («3 m»): uno per lunghezza, per tutti i pezzi uguali */
  cartellino: (testo: string) => Sprite
}

function creaFabbrica(): Fabbrica {
  const scatola = new BoxGeometry(1, 1, 1)
  const geo = {
    box: scatola,
    cil: new CylinderGeometry(0.5, 0.5, 1, 18),
    // i correnti delle americane: sottili, bastano 6 lati (molti meno triangoli)
    asta: new CylinderGeometry(0.5, 0.5, 1, 6),
    sfera: new SphereGeometry(0.5, 18, 12),
    spigoli: new EdgesGeometry(scatola),
    cono: new ConeGeometry(0.5, 1, 24, 1, true),
  }
  const condivisi = new Set<object>(Object.values(geo))
  const materiali = new Map<string, Material>()
  const tieni = (k: string, crea: () => Material) => {
    let m = materiali.get(k)
    if (!m) {
      m = crea()
      materiali.set(k, m)
      condivisi.add(m)
    }
    return m
  }
  const muro = new MeshStandardMaterial({ color: '#b9c2cf', roughness: 0.85, transparent: true, opacity: 0.28, depthWrite: false })
  // presa: scatola invisibile attorno a ogni tratto, per toccare l'americana col dito
  const presa = new MeshBasicMaterial({ visible: false })
  condivisi.add(muro).add(presa)
  const americane = nuovaOfficina3d(condivisi)
  const cartellini = new Map<string, Sprite>()
  return {
    geo,
    mat: (colore, o = {}) =>
      tieni(
        `s${colore}${o.metallo ?? 0}${o.ruvido ?? 0.6}${o.opaco ?? ''}`,
        () =>
          new MeshStandardMaterial({
            color: colore,
            metalness: o.metallo ?? 0.1,
            roughness: o.ruvido ?? 0.6,
            ...(o.opaco ? { transparent: true, opacity: o.opaco, side: DoubleSide, depthWrite: false } : {}),
          }),
      ),
    moduli: new Map(),
    piatto: (colore) => tieni(`b${colore}`, () => new MeshBasicMaterial({ color: colore })),
    tratto: (colore) => tieni(`l${colore}`, () => new LineBasicMaterial({ color: colore })),
    condivisi,
    americane,
    muro,
    presa,
    cartellino: (testo) => {
      let s = cartellini.get(testo)
      if (!s) {
        s = etichetta(testo, '#3f4856')
        s.scale.multiplyScalar(0.75)
        cartellini.set(testo, s)
        condivisi.add(s.material).add(s.geometry)
        if (s.material.map) condivisi.add(s.material.map)
      }
      return s.clone()
    },
  }
}

/** Libera un oggetto della scena, tranne quello che è condiviso */
function liberaPezzo(o: Object3D, condivisi: Set<object>) {
  const fatti = new Set<object>()
  const via = (x: { dispose: () => void } | null | undefined) => {
    if (!x || fatti.has(x) || condivisi.has(x)) return
    fatti.add(x)
    x.dispose()
  }
  o.removeFromParent()
  o.traverse((x) => {
    const m = x as Partial<Mesh>
    if (x instanceof InstancedMesh) x.dispose()
    via(m.geometry)
    for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
      via((mat as SpriteMaterial).map)
      via(mat)
    }
  })
}

/**
 * Unisce i pezzi di un elemento: tutte le mesh (e le linee) con lo stesso
 * materiale diventano una sola. Un’americana di 60 m passa da centinaia di
 * oggetti da disegnare a una manciata: la vista gira fluida anche sul telefono.
 */
function compatta(g: Object3D, condivisi: Set<object>) {
  g.updateMatrixWorld(true)
  const inversa = g.matrixWorld.clone().invert()
  const gruppi = new Map<string, { linee: boolean; materiale: Material; ordine: number; geometrie: BufferGeometry[] }>()
  const vecchie: BufferGeometry[] = []
  g.traverse((o) => {
    if (o === g) return
    const linee = o instanceof LineSegments
    if (!(o instanceof Mesh) && !linee) return
    const m = o as Mesh | LineSegments
    if (Array.isArray(m.material)) return
    const k = `${linee ? 'l' : 'm'}${m.material.uuid}${m.renderOrder}`
    let gr = gruppi.get(k)
    if (!gr) {
      gr = { linee, materiale: m.material, ordine: m.renderOrder, geometrie: [] }
      gruppi.set(k, gr)
    }
    // solo posizione (e normali): così tutte le forme si possono unire
    let geo = new BufferGeometry()
    geo.setAttribute('position', m.geometry.getAttribute('position'))
    if (!linee && m.geometry.getAttribute('normal')) geo.setAttribute('normal', m.geometry.getAttribute('normal'))
    if (m.geometry.index) geo.setIndex(m.geometry.index)
    geo = geo.index ? geo.toNonIndexed() : geo.clone()
    geo.applyMatrix4(new Matrix4().multiplyMatrices(inversa, m.matrixWorld))
    gr.geometrie.push(geo)
    vecchie.push(m.geometry)
  })
  // dentro restano solo i pezzi uniti (niente sigle qui: stanno nel loro gruppo)
  g.clear()
  for (const geo of new Set(vecchie)) if (!condivisi.has(geo)) geo.dispose()
  for (const gr of gruppi.values()) {
    const unita = mergeGeometries(gr.geometrie, false)
    for (const x of gr.geometrie) x.dispose()
    if (!unita) continue
    const o = gr.linee ? new LineSegments(unita, gr.materiale) : new Mesh(unita, gr.materiale)
    o.renderOrder = gr.ordine
    g.add(o)
  }
}

/** Pezzo della scena: un elemento della pianta (o il pavimento), con quello che serve per rifarlo */
type Pezzo = { chiave: unknown[]; radice: Object3D[]; fasci: Object3D[]; sigle: Object3D[]; misure: Object3D[] }

type Costruita = { radice: Group; fasci: Group; sigle: Group; misure: Group; muri: MeshStandardMaterial[]; pezzi: Map<string, Pezzo>; f: Fabbrica }

function nuovaScena(): Costruita {
  const radice = new Group()
  const fasci = new Group()
  const sigle = new Group()
  const misure = new Group()
  misure.visible = false
  radice.add(fasci, sigle, misure)
  const f = creaFabbrica()
  return { radice, fasci, sigle, misure, muri: [f.muro], pezzi: new Map(), f }
}

const stessaChiave = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => x === b[i])

/**
 * Porta la scena al disegno: si rifanno solo gli elementi cambiati (gli
 * elementi del documento non si modificano mai sul posto, quindi un elemento
 * uguale è lo stesso oggetto). Spostare una struttura rifà solo lei e i suoi
 * appesi, non tutta la scena.
 */
function sincronizza(sc: Costruita, doc: Documento) {
  const { f } = sc
  const { geo, mat, piatto, tratto } = f
  const usati = new Set<string>()
  let corrente: Pezzo | null = null

  const pezzo = (id: string, chiave: unknown[], costruisci: () => void) => {
    usati.add(id)
    const prima = sc.pezzi.get(id)
    if (prima && stessaChiave(prima.chiave, chiave)) return
    if (prima) togli(prima)
    corrente = { chiave, radice: [], fasci: [], sigle: [], misure: [] }
    costruisci()
    const p = corrente as Pezzo
    corrente = null
    for (const o of p.radice) sc.radice.add(o)
    for (const o of p.fasci) sc.fasci.add(o)
    for (const o of p.sigle) sc.sigle.add(o)
    for (const o of p.misure) sc.misure.add(o)
    sc.pezzi.set(id, p)
  }
  const togli = (p: Pezzo) => {
    for (const o of [...p.radice, ...p.fasci, ...p.sigle, ...p.misure]) liberaPezzo(o, f.condivisi)
  }
  /** un oggetto dell'elemento in costruzione, già unito (el = id dell'elemento, per toccarlo) */
  const metti = (o: Object3D, el?: string, unisci = true) => {
    if (unisci) compatta(o, f.condivisi)
    if (el) o.userData.el = el
    corrente!.radice.push(o)
    return o
  }

  const cubo = (g: Object3D, m: Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0) => {
    const me = new Mesh(geo.box, m)
    me.scale.set(sx, sy, sz)
    me.position.set(x, y, z)
    g.add(me)
    return me
  }
  /** cilindro lungo l'asse z (avanti) */
  const tubo = (g: Object3D, m: Material, diametro: number, lunghezza: number, x = 0, y = 0, z = 0) => {
    const me = new Mesh(geo.cil, m)
    me.scale.set(diametro, lunghezza, diametro)
    me.rotation.x = Math.PI / 2
    me.position.set(x, y, z)
    g.add(me)
    return me
  }
  const spigoli = (g: Object3D, colore: string, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0) => {
    const l = new LineSegments(geo.spigoli, tratto(colore))
    l.scale.set(sx, sy, sz)
    l.position.set(x, y, z)
    g.add(l)
  }
  const sigla = (testo: string, colore: string, x: number, y: number, z: number, id: string) => {
    const s = etichetta(testo, colore)
    s.userData.el = id
    s.position.set(x, y, z)
    corrente!.sigle.push(s)
  }
  const cartellino = (lunghezza: number, x: number, y: number, z: number, id: string) => {
    const s = f.cartellino(`${formatta(lunghezza)} m`)
    s.userData.el = id
    s.position.set(x, y, z)
    corrente!.misure.push(s)
  }
  const scuro = mat('#2a2f38')
  const metallo = mat('#cfd5dd', { metallo: 0.6, ruvido: 0.35 })

  // ----- pavimento e griglia (si rifanno solo se cambia la grandezza) -----
  const r = riquadroDocumento(doc, false) ?? { minX: 0, minY: 0, maxX: 20, maxY: 14 }
  const cx = Math.round((r.minX + r.maxX) / 2)
  const cz = Math.round((r.minY + r.maxY) / 2)
  const lato = Math.ceil(Math.max(r.maxX - r.minX, r.maxY - r.minY, 10) / 10) * 10 + 10
  pezzo('pavimento', [cx, cz, lato], () => {
    metti(cubo(new Group(), mat(PAVIMENTO, { ruvido: 0.95 }), lato, 0.02, lato, cx, -0.011, cz).parent!)
    const griglia = new GridHelper(lato, lato, '#3a4352', '#303744')
    griglia.position.set(cx, 0.001, cz)
    metti(griglia, undefined, false)
  })

  // ----- zone sul pavimento -----
  for (const e of doc.elementi) {
    if (e.tipo !== 'zona' || e.punti.length < 3) continue
    pezzo(e.id, [e], () => {
      const forma = new Shape(e.punti.map((p) => new Vector3(p.x, p.y, 0)) as never)
      const m = new MeshBasicMaterial({ color: ZONE[e.genere].colore, transparent: true, opacity: 0.28, side: DoubleSide, depthWrite: false })
      const me = new Mesh(new ShapeGeometry(forma), m)
      me.rotation.x = Math.PI / 2
      me.position.y = 0.004
      metti(me, undefined, false)
    })
  }

  // ----- muri, con i vani di porte e finestre -----
  const aperture = doc.elementi.filter((e): e is Oggetto => eOggetto(e) && APERTURE.has(e.tipo))
  for (const e of doc.elementi) {
    if (e.tipo !== 'parete' || e.punti.length < 2) continue
    pezzo(e.id, [e, ...aperture], () => {
      const g = new Group()
      const H = e.altezza
      const sp = e.spessore
      for (const [a, b] of lati(e.punti, e.chiusa)) {
        const L = distanza(a, b)
        if (L < 1e-3) continue
        const ux = (b.x - a.x) / L
        const uy = (b.y - a.y) / L
        const ang = Math.atan2(uy, ux)
        const vani: { t0: number; t1: number; h0: number; h1: number }[] = []
        for (const o of aperture) {
          const t = (o.x - a.x) * ux + (o.y - a.y) * uy
          const perp = Math.abs((o.x - a.x) * uy - (o.y - a.y) * ux)
          const allineata = Math.abs(Math.sin(o.rotazione * RAD - ang)) < 0.2
          if (perp > sp / 2 + 0.1 || !allineata || t < -o.larghezza / 2 || t > L + o.larghezza / 2) continue
          const h0 = o.tipo === 'finestra' ? DAVANZALE : 0
          vani.push({ t0: Math.max(0, t - o.larghezza / 2), t1: Math.min(L, t + o.larghezza / 2), h0, h1: Math.min(H, h0 + o.altezza) })
        }
        vani.sort((p, q) => p.t0 - q.t0)
        const tratto = (t0: number, t1: number, h0: number, h1: number) => {
          if (t1 - t0 < 1e-3 || h1 - h0 < 1e-3) return
          const me = cubo(g, f.muro, t1 - t0, h1 - h0, sp, a.x + (ux * (t0 + t1)) / 2, (h0 + h1) / 2, a.y + (uy * (t0 + t1)) / 2)
          me.rotation.y = -ang
        }
        let t = 0
        for (const v of vani) {
          if (v.t0 > t) tratto(t, v.t0, 0, H)
          const da = Math.max(t, v.t0)
          tratto(da, v.t1, 0, v.h0)
          tratto(da, v.t1, v.h1, H)
          t = Math.max(t, v.t1)
        }
        tratto(t, L, 0, H)
      }
      // angoli pieni dove due lati si incontrano
      const n = e.punti.length
      for (let i = 0; i < n; i++) {
        if (!e.chiusa && (i === 0 || i === n - 1)) continue
        const p = e.punti[i]
        const me = new Mesh(geo.cil, f.muro)
        me.scale.set(sp, H, sp)
        me.position.set(p.x, H / 2, p.y)
        g.add(me)
      }
      metti(g)
    })
  }

  // ----- oggetti dell'ambiente -----
  /** la forma di un pezzo, costruita una volta sola e poi condivisa */
  const modulo = (chiave: string, costruisci: (g: Group) => void): Mesh[] => {
    let m = f.moduli.get(chiave)
    if (!m) {
      const g = new Group()
      costruisci(g)
      compatta(g, f.condivisi)
      m = g.children as Mesh[]
      for (const x of m) f.condivisi.add(x.geometry)
      f.moduli.set(chiave, m)
    }
    return m
  }
  /** il pezzo ripetuto in quei punti, dentro g */
  const ripeti = (g: Group, forme: Mesh[], dove: [number, number, number][]) => {
    for (const x of forme) {
      const me = new InstancedMesh(x.geometry, x.material, dove.length)
      dove.forEach((p, i) => me.setMatrixAt(i, new Matrix4().makeTranslation(...p)))
      g.add(me)
    }
  }
  for (const e of doc.elementi) {
    if (!eOggetto(e) || APERTURE.has(e.tipo)) continue
    const a = arredo(e)
    if (a) {
      // sul palco stanno sul palco (non i tendoni e gli alberi: quelli partono da terra)
      const piano = a.uso === 'libero' ? 0 : pianoSotto(doc, e)
      pezzo(e.id, [e, piano], () => {
        const g = new Group()
        g.position.set(e.x, piano, e.y)
        g.rotation.y = -e.rotazione * RAD
        const [nx, ny] = pezziArredo(e)
        if (a.id === 'tribuna') {
          const t = tribuna3d(f, e.larghezza, nx, ny, e.profondita, e.altezza)
          compatta(t.gradoni, f.condivisi)
          g.add(...t.gradoni.children)
          ripeti(g, modulo('sedile', (m) => m.add(t.sedile)), t.dove)
        } else if (a.uso === 'libero') {
          arredo3d(f, g, a.id, e.larghezza, e.profondita, e.altezza)
          compatta(g, f.condivisi)
        } else {
          const dove = Array.from({ length: nx * ny }, (_, i): [number, number, number] => [-e.larghezza / 2 + ((i % nx) + 0.5) * (e.larghezza / nx), 0, -e.profondita / 2 + (Math.floor(i / nx) + 0.5) * (e.profondita / ny)])
          // la folla è fatta di persone diverse, mescolate
          const n = a.varianti ?? 1
          for (let v = 0; v < n; v++) {
            const suoi = n === 1 ? dove : dove.filter((_, i) => ((i % nx) + Math.floor(i / nx) * 2) % n === v)
            if (suoi.length) ripeti(g, modulo(`${a.id}${v}`, (m) => arredo3d(f, m, a.id, a.larghezza, a.profondita, a.altezza, v)), suoi)
          }
        }
        metti(g, e.id, false)
      })
      continue
    }
    pezzo(e.id, [e], () => {
      const g = new Group()
      g.position.set(e.x, 0, e.y)
      g.rotation.y = -e.rotazione * RAD
      const h = e.altezza
      switch (e.tipo) {
        case 'colonna': {
          const me = new Mesh(geo.cil, mat('#8b95a5'))
          me.scale.set(e.larghezza, h, e.profondita)
          me.position.y = h / 2
          g.add(me)
          break
        }
        case 'palco':
          cubo(g, mat('#4b5465', { ruvido: 0.8 }), e.larghezza, h, e.profondita, 0, h / 2, 0)
          spigoli(g, '#7c8799', e.larghezza, h, e.profondita, 0, h / 2, 0)
          break
        case 'scala': {
          // la salita va verso il retro (-y in pianta)
          const n = Math.max(1, Math.round(h / 0.17))
          const sd = e.profondita / n
          for (let i = 0; i < n; i++) cubo(g, mat('#6b7485'), e.larghezza, ((i + 1) * h) / n, sd, 0, ((i + 1) * h) / n / 2, e.profondita / 2 - (i + 0.5) * sd)
          break
        }
        default:
          cubo(g, mat(e.tipo === 'ostacolo' ? '#7a6f5f' : '#8b95a5'), e.larghezza, h, e.profondita, 0, h / 2, 0)
      }
      metti(g, e.id)
    })
  }

  // ----- strutture: americane, torri, torri elevatrici, motori -----
  /** La base di una torre (croce, o peso se lo dice l'articolo), girata come lei */
  const baseTorre = (gs: Object3D, voce: Voce, x: number, z: number, giro: number) => {
    const s = voce.larghezza
    const g = new Group()
    g.position.set(x, 0, z)
    g.rotation.y = giro
    gs.add(g)
    // senza base scelta c'è solo una piastra sottile
    cubo(g, grigioBase, s * 1.6, 0.03, s * 1.6, 0, 0.015, 0)
    if (!voce.base) return
    if (/peso|zavorr|cemento|blocco/i.test(voce.base.nome)) {
      cubo(g, grigioBase, 0.9, 0.2, 0.9, 0, 0.1, 0)
      return
    }
    const braccio = Math.max(1.1, s * 4)
    cubo(g, grigioBase, braccio, 0.07, 0.1, 0, 0.07, 0)
    cubo(g, grigioBase, 0.1, 0.07, braccio, 0, 0.07, 0)
    for (const v of [-1, 1]) {
      cubo(g, scuro, 0.14, 0.04, 0.14, (v * braccio) / 2, 0.02, 0)
      cubo(g, scuro, 0.14, 0.04, 0.14, 0, 0.02, (v * braccio) / 2)
    }
  }
  const grigioBase = mat('#4b5563', { metallo: 0.3 })
  for (const e of doc.elementi) {
    if (e.tipo !== 'struttura' || !e.lati.length) continue
    pezzo(e.id, [e, doc.voci], () => {
      // tutto quello che è della struttura sta nel suo gruppo (si tocca e si sposta insieme)
      const gs = new Group()
      const voce = trovaVoce(doc, e.voce)
      const colore = voce?.colore ?? GRIGIO
      const s = voce?.larghezza ?? 0.29
      const posata = posaStruttura(e, doc.voci)
      const alto = profilo(e, voce)
      let lungo: { m: Punto; y: number; l: number } | null = null
      // la presa per il dito copre tutto il lato, giunti compresi
      const ps = Math.max(0.35, s * 1.6)
      for (const l of latiStruttura(e)) {
        if (l.lunghezza < 1e-3) continue
        for (const [p, q] of segmentiAsse(l, alto.base)) gs.add(scatolaTra(new Mesh(geo.box, f.presa), p, q, ps))
        // il nome sta a metà del lato più lungo (un montante lo è di rado: meglio la traversa)
        const conta = l.lunghezza * (eVerticale(l.verso) ? 0.1 : 1)
        if (!lungo || conta > lungo.l) lungo = { m: l.punto(0.5), y: alto.sopra(l.i, 0.5), l: conta }
      }
      const daDisegnare = posata.pezzi.map((pezzo) => ({ pezzo, colore }))
      for (const t of posata.torri) {
        daDisegnare.push(...t.pezzi.map((pezzo) => ({ pezzo, colore: t.voce.colore })))
        baseTorre(gs, t.voce, t.piede[0], -t.piede[1], Math.atan2(t.su[1], t.su[0]))
        const largo = Math.max(0.35, t.voce.larghezza * 1.6)
        const pr = new Mesh(geo.box, f.presa)
        pr.scale.set(largo, t.cima, largo)
        pr.position.set(t.piede[0], t.cima / 2, -t.piede[1])
        gs.add(pr)
      }
      for (const { pezzo: p } of daDisegnare) if (p.misura) cartellino(p.misura.lunghezza, p.misura.p[0], p.misura.p[2], -p.misura.p[1], e.id)
      // sostegni
      for (const x of e.sostegni) {
        const t = trovaVoce(doc, x.voce)
        if (!t) continue
        const p = puntoSostegno(e, x)
        const ct = t.colore
        // l'altezza è quella dell'americana proprio lì, anche su un arco o in pendenza
        const [sotto, sopra] = [alto.sotto(x.lato, x.t), alto.sopra(x.lato, x.t)]
        let scritta = sopra + 0.35
        // le torri in americana sono già montate con il resto
        if (t.simbolo === 'elevatrice') {
          const lx = Math.max(0.5, t.larghezza)
          const lz = Math.max(0.5, t.profondita)
          cubo(gs, grigioBase, 0.45, 0.35, 0.45, p.x, 0.32, p.y)
          cubo(gs, mat(ct), lx, 0.07, 0.1, p.x, 0.12, p.y)
          cubo(gs, mat(ct), 0.1, 0.07, lz, p.x, 0.12, p.y)
          for (const [dx, dz] of [
            [lx / 2, 0],
            [-lx / 2, 0],
            [0, lz / 2],
            [0, -lz / 2],
          ])
            cubo(gs, scuro, 0.14, 0.04, 0.14, p.x + dx, 0.02, p.y + dz)
          if (sotto > 0.5) cubo(gs, metallo, 0.16, sotto - 0.5, 0.16, p.x, 0.5 + (sotto - 0.5) / 2, p.y)
          cubo(gs, mat(ct, { metallo: 0.3 }), 0.45, 0.05, 0.45, p.x, sotto - 0.025, p.y)
          scritta = sopra + 0.55
        } else if (t.simbolo !== 'torre') {
          // motore a catena: corpo sopra l'americana, catena verso l'alto
          cubo(gs, mat(ct, { metallo: 0.3 }), 0.3, 0.42, 0.3, p.x, sopra + 0.32, p.y)
          cubo(gs, scuro, 0.06, 0.1, 0.06, p.x, sopra + 0.06, p.y)
          cubo(gs, metallo, 0.025, 1.4, 0.025, p.x, sopra + 0.53 + 0.7, p.y)
          scritta = sopra + 0.8
        }
        sigla(`${t.sigla}.${x.numero}`, ct, p.x, scritta, p.y, e.id)
      }
      if (lungo) sigla(e.nome || voce?.sigla || 'Struttura', colore, lungo.m.x, lungo.y + 0.35, lungo.m.y, e.id)
      metti(gs, e.id)
      disegnaPezzi(f.americane, gs, daDisegnare)
    })
  }

  // ----- apparecchi -----
  // i fasci si fermano sul primo muro che incontrano (in pianta)
  const pareti = doc.elementi.filter((e) => e.tipo === 'parete')
  const latiMuri: [Punto, Punto, number][] = pareti.flatMap((e) => (e.tipo === 'parete' ? lati(e.punti, e.chiusa).map(([a, b]): [Punto, Punto, number] => [a, b, e.altezza]) : []))
  const finoAlMuro = (p: Punto, quota: number, dir: Vector3, max: number) => {
    let L = max
    for (const [a, b, h] of latiMuri) {
      const ex = b.x - a.x
      const ey = b.y - a.y
      const den = dir.x * ey - dir.z * ex
      if (Math.abs(den) < 1e-9) continue
      const s = ((a.x - p.x) * ey - (a.y - p.y) * ex) / den
      const u = ((a.x - p.x) * dir.z - (a.y - p.y) * dir.x) / den
      if (s > 0.02 && u >= 0 && u <= 1 && s < L && quota + dir.y * s <= h) L = s
    }
    return L
  }
  /** i pezzi di una torre da sola: si disegnano dopo aver unito il resto dell'apparecchio */
  let inAttesa: { pezzo: Posato; colore: string }[] = []
  const appesi = new Set<string>()
  for (const e of doc.elementi) if (e.tipo === 'struttura') for (const a of appesiA(doc, e)) appesi.add(a.id)

  for (const e of doc.elementi) {
    if (e.tipo !== 'apparecchio') continue
    const appeso = appesi.has(e.id)
    pezzo(e.id, [e, doc.voci, appeso, ...pareti], () => {
      const voce = trovaVoce(doc, e.voce)
      const simbolo: Simbolo = voce?.simbolo ?? 'generico'
      const colore = voce?.colore ?? GRIGIO
      const g = new Group()
      g.position.set(e.x, e.quota, e.y)
      g.rotation.y = -e.rotazione * RAD
      const corpo = new Group()
      g.add(corpo)
      // le luci appese stanno a testa in giù (il fronte resta lo stesso)
      const capovolta = appeso && LUCI.has(simbolo)
      if (capovolta) {
        corpo.rotation.z = Math.PI
        corpo.position.y = e.alto
      }
      inAttesa = []
      const altezzaTotale = forma(corpo, simbolo, e, voce, colore)
      metti(g, e.id)
      disegnaPezzi(f.americane, g, inAttesa)

      // fascio di luce
      const apertura = FASCIO[simbolo]
      if (apertura) {
        const giu = appeso || e.quota > 2
        const dir =
          simbolo === 'seguipersona' ? new Vector3(0, -0.12, 1) : giu ? new Vector3(0, -Math.cos(28 * RAD), Math.sin(28 * RAD)) : new Vector3(0, Math.cos(35 * RAD), Math.sin(35 * RAD))
        dir.normalize()
        const yLente = giu ? 0 : e.alto
        const quotaLente = e.quota + yLente
        const mondo = dir.clone().applyAxisAngle(new Vector3(0, 1, 0), -e.rotazione * RAD)
        const L = finoAlMuro(e, quotaLente, mondo, dir.y < -0.05 ? Math.min(40, quotaLente / -dir.y) : simbolo === 'seguipersona' ? 25 : 7)
        const fa = new Group()
        fa.userData.el = e.id
        fa.position.copy(g.position)
        fa.rotation.copy(g.rotation)
        const perno = new Group()
        perno.position.set(0, yLente, 0)
        perno.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), dir)
        const cono = new Mesh(geo.cono, new MeshBasicMaterial({ color: colore, transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }))
        const raggio = Math.max(0.05, L * Math.tan(apertura * RAD))
        cono.scale.set(raggio * 2, L, raggio * 2)
        cono.position.y = -L / 2
        perno.add(cono)
        fa.add(perno)
        corrente!.fasci.push(fa)
      }

      if (voce) {
        const testo = `${voce.sigla}.${e.numero}`
        const y = appeso ? e.quota + e.alto - altezzaTotale - 0.3 : e.quota + altezzaTotale + 0.3
        sigla(testo, colore, e.x, Math.max(0.25, y), e.y, e.id)
      }
    })
  }

  // elementi tolti dal disegno
  for (const [id, p] of sc.pezzi) {
    if (usati.has(id)) continue
    togli(p)
    sc.pezzi.delete(id)
  }

  /** Disegna l'apparecchio con il fondo in y = 0 e il fronte verso +z; restituisce l'altezza occupata */
  function forma(g: Group, simbolo: Simbolo, e: Apparecchio, voce: Voce | null, colore: string): number {
    const w = e.larghezza
    const d = e.profondita
    const h = e.alto
    const c = mat(colore)
    const lente = piatto('#fff6d5')
    const griglia = mat('#1b1f26', { ruvido: 0.9 })
    switch (simbolo) {
      case 'testa-spot':
      case 'testa-wash':
      case 'testa-beam': {
        cubo(g, scuro, w * 0.9, h * 0.18, d * 0.9, 0, h * 0.09)
        cubo(g, c, w * 0.08, h * 0.55, d * 0.3, -w * 0.42, h * 0.45)
        cubo(g, c, w * 0.08, h * 0.55, d * 0.3, w * 0.42, h * 0.45)
        if (simbolo === 'testa-wash') {
          const s = new Mesh(geo.sfera, c)
          s.scale.set(w * 0.7, h * 0.62, d * 0.85)
          s.position.y = h * 0.62
          g.add(s)
          tubo(g, lente, w * 0.5, 0.01, 0, h * 0.62, d * 0.43)
        } else {
          const diametro = simbolo === 'testa-beam' ? w * 0.42 : w * 0.6
          tubo(g, c, diametro, d * 0.95, 0, h * 0.62, 0)
          tubo(g, lente, diametro * 0.75, 0.01, 0, h * 0.62, d * 0.48)
        }
        return h
      }
      case 'par': {
        const can = tubo(g, c, Math.min(w, d) * 0.9, d, 0, h * 0.55, 0)
        can.rotation.x = Math.PI / 2 - 20 * RAD
        cubo(g, scuro, w * 0.9, h * 0.08, d * 0.5, 0, h * 0.04)
        return h
      }
      case 'sagomatore':
      case 'seguipersona':
        tubo(g, c, w * 0.8, d, 0, h * 0.6, 0)
        tubo(g, lente, w * 0.6, 0.01, 0, h * 0.6, d / 2)
        cubo(g, scuro, w * 0.5, h * 0.25, d * 0.3, 0, h * 0.12)
        return h
      case 'barra-led':
      case 'blinder':
      case 'strobo':
        cubo(g, c, w, h, d, 0, h / 2)
        cubo(g, lente, w * 0.92, h * 0.55, 0.01, 0, h / 2, d / 2 + 0.002)
        return h
      case 'line-array': {
        const n = Math.max(1, e.quantita)
        for (let i = 0; i < n; i++) {
          const b = new Group()
          b.position.set(0, h - (i + 0.5) * h, 0)
          b.rotation.x = i * 3 * RAD
          cubo(b, c, w, h * 0.96, d)
          cubo(b, griglia, w * 0.9, h * 0.8, 0.01, 0, 0, d / 2 + 0.002)
          g.add(b)
        }
        return h * n
      }
      case 'cassa':
      case 'sub':
        cubo(g, c, w, h, d, 0, h / 2)
        cubo(g, griglia, w * 0.88, h * 0.88, 0.01, 0, h / 2, d / 2 + 0.002)
        return h
      case 'monitor': {
        const b = new Group()
        b.position.set(0, h / 2, 0)
        b.rotation.x = -25 * RAD
        cubo(b, c, w, h, d)
        cubo(b, griglia, w * 0.88, h * 0.8, 0.01, 0, 0, d / 2 + 0.002)
        g.add(b)
        return h
      }
      case 'ledwall': {
        const pannello = new MeshStandardMaterial({ color: '#0b1222', emissive: new Color(colore), emissiveIntensity: 0.55, roughness: 0.4 })
        cubo(g, pannello, w, h, d, 0, h / 2)
        const m = voce ? moduli(e, voce) : { l: 1, a: 1 }
        const pos: number[] = []
        const z = d / 2 + 0.003
        for (let i = 1; i < m.l; i++) {
          const x = -w / 2 + (i * w) / m.l
          pos.push(x, 0, z, x, h, z)
        }
        for (let j = 1; j < m.a; j++) {
          const y = (j * h) / m.a
          pos.push(-w / 2, y, z, w / 2, y, z)
        }
        if (pos.length) {
          const bg = new BufferGeometry()
          bg.setAttribute('position', new Float32BufferAttribute(pos, 3))
          g.add(new LineSegments(bg, tratto('#05070c')))
        }
        spigoli(g, colore, w, h, d, 0, h / 2)
        return h
      }
      case 'schermo':
        cubo(g, piatto('#eef2f7'), w, h, 0.03, 0, h / 2)
        spigoli(g, colore, w, h, 0.05, 0, h / 2)
        return h
      case 'monitor-video':
        cubo(g, scuro, w, h, d, 0, h / 2)
        cubo(g, mat('#0b1222'), w * 0.94, h * 0.9, 0.01, 0, h / 2, d / 2 + 0.002)
        spigoli(g, colore, w, h, d, 0, h / 2)
        return h
      case 'proiettore':
        cubo(g, c, w, h, d, 0, h / 2)
        tubo(g, lente, h * 0.5, 0.01, -w * 0.2, h / 2, d / 2 + 0.002)
        return h
      case 'console':
        cubo(g, c, w, h, d, 0, h / 2)
        cubo(g, scuro, w * 0.9, 0.01, d * 0.8, 0, h + 0.005)
        return h
      case 'regia': {
        cubo(g, c, w, 0.05, d, 0, h - 0.025)
        for (const [x, z] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          cubo(g, scuro, 0.05, h - 0.05, 0.05, (x * (w - 0.1)) / 2, (h - 0.05) / 2, (z * (d - 0.1)) / 2)
        return h
      }
      case 'torre': {
        // torre in piedi da sola: gli stessi pezzi che si contano nel materiale
        if (!voce) return h
        baseTorre(g, voce, 0, 0, 0)
        inAttesa = posaTorre(torreSola(e, voce), voce, [0, 0, 0], [1, 0, 0]).map((pezzo) => ({ pezzo, colore: voce.colore }))
        let y = e.quota
        for (const l of e.pezzi ?? []) {
          cartellino(l, e.x, y + l / 2, e.y, e.id)
          y += l
        }
        const pr = new Mesh(geo.box, f.presa)
        pr.scale.set(Math.max(0.35, w * 1.6), h, Math.max(0.35, w * 1.6))
        pr.position.y = h / 2
        g.add(pr)
        return h
      }
      default:
        cubo(g, c, w, h, d, 0, h / 2)
        spigoli(g, '#0f141c', w, h, d, 0, h / 2)
        return h
    }
  }
}

/** Sigla sempre leggibile: rettangolo del colore del tipo, testo bianco */
function etichetta(testo: string, colore: string): Sprite {
  const tela = document.createElement('canvas')
  const ctx = tela.getContext('2d')!
  const font = '700 40px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  ctx.font = font
  const larghezza = Math.ceil(ctx.measureText(testo).width) + 24
  tela.width = larghezza
  tela.height = 56
  ctx.font = font
  ctx.fillStyle = colore
  ctx.beginPath()
  ctx.roundRect(0, 0, larghezza, 56, 12)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(testo, larghezza / 2, 30)
  const t = new CanvasTexture(tela)
  t.colorSpace = SRGBColorSpace
  const s = new Sprite(new SpriteMaterial({ map: t, depthTest: false, transparent: true }))
  s.renderOrder = 10
  const alto = 0.3
  s.scale.set((alto * larghezza) / 56, alto, 1)
  return s
}

// ---------------------------------------------------------------------
// Motore: renderer, camera, comandi
// ---------------------------------------------------------------------

/** l'oggetto sta dentro il gruppo? */
function dentro(o: Object3D | null, g: Object3D): boolean {
  for (; o; o = o.parent) if (o === g) return true
  return false
}

/** id dell'elemento della pianta a cui appartiene l'oggetto */
function elDi(o: Object3D | null): string | null {
  for (; o; o = o.parent) if (typeof o.userData.el === 'string') return o.userData.el
  return null
}

function visibile(o: Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false
  return true
}

/** Libera geometrie, materiali e immagini di un ramo della scena */
function libera(radice: Object3D) {
  const fatti = new Set<object>()
  const via = (x: { dispose: () => void } | null | undefined) => {
    if (!x || fatti.has(x)) return
    fatti.add(x)
    x.dispose()
  }
  radice.traverse((o) => {
    const m = o as Partial<Mesh>
    via(m.geometry)
    for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
      via((mat as SpriteMaterial).map)
      via(mat)
    }
  })
}

/** Strumento in uso nella vista 3D (lo stesso della pianta) */
export type Strumento3d = { tipo: 'traverso'; struttura: string; primo: Punto | null } | { tipo: 'sostegno'; sigla: string; /** torre in americana: fuori dalle strutture sta in piedi da sola */ sola: boolean } | null

/** Quello che il motore chiede al componente: letto al momento, sempre aggiornato */
type Ganci = {
  selezione: string | null
  strumento: Strumento3d
  modificabile: boolean
  seleziona: (id: string | null) => void
  /** tocco con uno strumento: p in pianta, sul piano dell'americana di s (k = pixel per metro lì); s = null: a terra o sul palco */
  tocca: (s: Struttura | null, p: Punto, k: number) => void
  /** struttura od oggetto trascinato di (dx, dy) metri in pianta */
  sposta: (id: string, dx: number, dy: number) => void
  /** apparecchio lasciato in (x, y): appeso alla struttura «su», o sul piano sotto (su = null) */
  posa: (id: string, x: number, y: number, su: string | null) => void
  /** cosa succede lasciando ora l'elemento trascinato (null = niente da dire) */
  avviso: (testo: string | null) => void
  mossa: () => void
  /** giochino «Cammina»: come sta andando */
  gioco: (p: Punteggio) => void
}

type Motore = {
  /** si cammina nell'evento in prima persona, con questi comandi (null = si torna alla vista di sempre) */
  passeggia: (comandi: Comandi | null) => void
  aggiorna: (doc: Documento) => void
  evidenzia: () => void
  inquadra: (q: Inquadratura) => void
  /** pixel coperti dai pannelli: il palco si guarda al centro della parte libera */
  libero: (destra: number, basso: number) => void
  /** nord in alto */
  nord: () => void
  /** < 1 avvicina, > 1 allontana */
  zoom: (f: number) => void
  opzioni: (o: Opzioni) => void
  immagine: () => Promise<Blob | null>
  distruggi: () => void
}

const PASSO_SPOSTA = 0.05

/** L'asse di un lato nella scena, a pezzetti dritti (base = altezza dell'asse nel nodo più basso) */
function segmentiAsse(l: LatoMondo, base: number): [Vector3, Vector3][] {
  const punti = l.punti3().map(([x, y, z]) => new Vector3(x, base + z, -y))
  return punti.slice(1).map((q, i) => [punti[i], q])
}
/** Una scatola stesa da p a q, spessa d; «extra» = quanto è più lunga */
function scatolaTra(m: Mesh, p: Vector3, q: Vector3, d: number, extra = 0): Mesh {
  const v = q.clone().sub(p)
  const L = v.length()
  m.scale.set(L + extra, d, d)
  m.position.copy(p).add(q).multiplyScalar(0.5)
  if (L > 1e-6) m.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), v.divideScalar(L))
  return m
}

/** Riquadro di palchi, strutture e apparecchi: la parte da inquadrare (null se non ce ne sono) */
function riquadroAllestimento(d: Documento) {
  const punti: Punto[] = []
  for (const e of d.elementi) {
    if (e.tipo === 'struttura') for (const l of latiStruttura(e)) punti.push(...l.punti())
    else if (e.tipo === 'apparecchio') punti.push(e)
    else if (eOggetto(e) && (e.tipo === 'palco' || arredo(e))) punti.push(...angoliOggetto(e))
  }
  return riquadro(punti)
}

function creaMotore(nodo: HTMLElement, ganci: { current: Ganci }, bussola: { current: HTMLElement | null }): Motore {
  // sugli schermi fitti (telefoni) l'antialiasing costa tanto e serve poco
  const dpr = window.devicePixelRatio || 1
  const renderer = new WebGLRenderer({ antialias: dpr < 2, powerPreference: 'high-performance' })
  /** risoluzione piena da ferma, più bassa mentre la vista si muove (come una mappa) */
  const piena = Math.min(dpr, 2)
  const inMoto = Math.min(piena, dpr >= 2 ? 1.25 : 1)
  let densita = piena
  const risoluzione = (d: number) => {
    if (d === densita) return
    densita = d
    renderer.setPixelRatio(d)
    renderer.setSize(nodo.clientWidth, nodo.clientHeight, false)
  }
  renderer.setPixelRatio(piena)
  renderer.setSize(nodo.clientWidth, nodo.clientHeight)
  renderer.domElement.style.display = 'block'
  nodo.append(renderer.domElement)
  const tela = renderer.domElement
  tela.style.touchAction = 'none'

  const scena = new Scene()
  scena.background = new Color(SFONDO)
  scena.add(new HemisphereLight('#ffffff', '#3b4252', 2.2))
  const sole = new DirectionalLight('#ffffff', 1.6)
  sole.position.set(-0.6, 1, 0.8)
  scena.add(sole)

  // la scena si rifà a ogni modifica del disegno; camera e comandi restano
  let doc: Documento | null = null
  let perId = new Map<string, Elemento>()
  const costruita = nuovaScena()
  scena.add(costruita.radice)
  let opz: Opzioni = { fasci: true, sigle: true, pezzi: false, muri: false }
  let r = { minX: 0, minY: 0, maxX: 20, maxY: 14 }
  /** quello che si inquadra: palco, strutture, apparecchi e oggetti da evento (se ci sono), sennò tutto */
  let rVista = r

  // ----- evidenza dell'elemento scelto (e del primo punto del traverso) -----
  const evidenza = new Group()
  scena.add(evidenza)
  const gScatola = new BoxGeometry(1, 1, 1)
  const gBordi = new EdgesGeometry(gScatola)
  const gPallina = new SphereGeometry(0.5, 18, 12)
  const mGiallo = new MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.32, depthWrite: false })
  const mPunto = new MeshBasicMaterial({ color: '#facc15', depthTest: false })
  const mBordo = new LineBasicMaterial({ color: '#facc15', depthTest: false })

  // ---------------------------------------------------------------------
  // Vista come una mappa (Google Earth): un punto guardato («centro»), la
  // distanza, il giro attorno alla verticale e l'inclinazione (0 = dall'alto).
  // ---------------------------------------------------------------------
  const camera = new PerspectiveCamera(50, nodo.clientWidth / Math.max(1, nodo.clientHeight), 0.1, 3000)
  const centro = new Vector3()
  let distanzaV = 20
  let giro = 0
  let inclinazione = 1.1
  const INCL_MIN = 0.03
  const INCL_MAX = Math.PI / 2 - 0.05
  let distMax = 400
  const DIST_MIN = 0.8

  // ----- parte libera: con un pannello aperto l'immagine si sposta di metà di quanto è coperto -----
  const coperto = { destra: 0, basso: 0 }
  const spostata = { x: 0, y: 0 }
  const centraLibera = (x: number, y: number) => {
    const l = Math.max(1, nodo.clientWidth)
    const h = Math.max(1, nodo.clientHeight)
    // passa dalla camera: dito e proiezioni restano esatti
    if (x || y) camera.setViewOffset(l, h, x, y, l, h)
    else camera.clearViewOffset()
  }
  /** un passo verso il posto giusto; true se non ci è ancora arrivata */
  const scivolaLibera = () => {
    const dx = coperto.destra / 2 - spostata.x
    const dy = coperto.basso / 2 - spostata.y
    if (!dx && !dy) return false
    const fine = Math.hypot(dx, dy) < 0.5
    spostata.x += fine ? dx : dx * 0.2
    spostata.y += fine ? dy : dy * 0.2
    centraLibera(spostata.x, spostata.y)
    return !fine
  }

  /** mette la camera secondo centro, distanza, giro e inclinazione */
  const posa = () => {
    inclinazione = Math.min(INCL_MAX, Math.max(INCL_MIN, inclinazione))
    distanzaV = Math.min(distMax, Math.max(DIST_MIN, distanzaV))
    // il centro non scappa lontano dal disegno
    const margine = Math.max(30, r.maxX - r.minX, r.maxY - r.minY)
    centro.x = Math.min(r.maxX + margine, Math.max(r.minX - margine, centro.x))
    centro.z = Math.min(r.maxY + margine, Math.max(r.minY - margine, centro.z))
    centro.y = Math.min(60, Math.max(0, centro.y))
    const s = Math.sin(inclinazione)
    camera.position.set(centro.x + distanzaV * s * Math.sin(giro), centro.y + distanzaV * Math.cos(inclinazione), centro.z + distanzaV * s * Math.cos(giro))
    camera.lookAt(centro)
    camera.near = Math.max(0.05, distanzaV / 500)
    camera.far = distanzaV * 12 + 400
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if (bussola.current) bussola.current.style.transform = `rotate(${giro}rad)`
  }
  /** ricava centro, distanza, giro e inclinazione da una posizione della camera */
  const daPosizione = (pos: Vector3, bersaglio: Vector3) => {
    const o = pos.clone().sub(bersaglio)
    centro.copy(bersaglio)
    distanzaV = Math.max(1e-3, o.length())
    inclinazione = Math.acos(Math.min(1, Math.max(-1, o.y / distanzaV)))
    giro = Math.atan2(o.x, o.z)
    posa()
  }

  // ----- disegno a richiesta -----
  // Un solo ciclo requestAnimationFrame, acceso solo mentre qualcosa si muove
  // (dito, inerzia, passaggio animato) e spento appena la vista è ferma.
  let rinfresco = 0
  type Posa = { c: Vector3; d: number; g: number; i: number }
  let volo: { da: Posa; a: Posa; inizio: number; durata: number } | null = null
  /** scivolata dopo aver lasciato il dito (metri al millisecondo) */
  let inerzia: { v: Vector3; t: number } | null = null
  const dita = new Map<number, { x: number; y: number }>()
  // ----- giochino «Cammina»: la camera è negli occhi di chi gira per l'evento -----
  let gioco: { mondo: Mondo; stato: Stato; comandi: Comandi; pass: Group[]; ora: number; detto: number } | null = null
  const dondola = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const gettoni = new Group()
  scena.add(gettoni)
  const gPass = new BoxGeometry(0.34, 0.46, 0.03)
  const gFaro = new CylinderGeometry(0.16, 0.16, 14, 12, 1, true)
  const mPass = new MeshBasicMaterial({ color: '#facc15' })
  const mFaro = new MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.22, depthWrite: false, side: DoubleSide })
  const vediGioco = (si: boolean) => {
    evidenza.visible = !si
    costruita.sigle.visible = !si && opz.sigle
    costruita.misure.visible = !si && opz.pezzi
  }
  const passeggia = (comandi: Comandi | null) => {
    gettoni.clear()
    if (!comandi || !doc) {
      if (!gioco) return
      gioco = null
      camera.fov = 50
      vediGioco(false)
      centraLibera(spostata.x, spostata.y)
      return inquadra('pubblico', false)
    }
    rimettiTrascina()
    volo = null
    inerzia = null
    const mondo = creaMondo(doc)
    const pass = mondo.pass.map((p) => {
      const g = new Group()
      const c = new Mesh(gPass, mPass)
      c.position.y = 1.2
      const f = new Mesh(gFaro, mFaro)
      f.position.y = 7
      g.add(c, f)
      g.position.set(p.x, p.z, p.y)
      gettoni.add(g)
      return g
    })
    gioco = { mondo, stato: mondo.partenza, comandi, pass, ora: performance.now(), detto: 0 }
    vediGioco(true)
    camera.clearViewOffset()
    chiedi()
  }
  const unPasso = (g: NonNullable<typeof gioco>, ora: number) => {
    if (!g.comandi.pausa) g.stato = cammina(g.mondo, g.stato, g.comandi, Math.min(0.05, Math.max(0, ora - g.ora) / 1000))
    g.comandi.giraOra = g.comandi.alzaOra = 0
    g.ora = ora
    const s = g.stato
    g.pass.forEach((x, i) => {
      x.visible = !s.presi.has(i)
      x.rotation.y = ora / 600
    })
    camera.position.set(s.x, occhi(s, dondola), s.y)
    camera.rotation.set(s.alzata, s.giro, 0, 'YXZ')
    // in verticale lo schermo è stretto: si allarga lo sguardo
    camera.fov = camera.aspect < 1 ? 78 : 62
    camera.near = 0.08
    camera.far = 700
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if (ora - g.detto > 150) {
      g.detto = ora
      ganci.current.gioco(punteggio(g.mondo, s))
    }
  }
  const disegna = () => {
    scegliDettaglio(costruita.radice.children, camera)
    renderer.render(scena, camera)
  }
  const giroCiclo = (ora: number) => {
    if (gioco) {
      unPasso(gioco, ora)
      risoluzione(inMoto)
      disegna()
      rinfresco = requestAnimationFrame(giroCiclo)
      return
    }
    let ancora = dita.size > 0
    if (scivolaLibera()) ancora = true
    if (volo) {
      const t = Math.min(1, (ora - volo.inizio) / volo.durata)
      // partenza e arrivo morbidi (ease in-out), come le animazioni di sistema
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
      const { da, a } = volo
      centro.lerpVectors(da.c, a.c, e)
      // la distanza cambia in proporzione: avvicinarsi e allontanarsi hanno lo stesso passo
      distanzaV = da.d * (a.d / da.d) ** e
      giro = da.g + (a.g - da.g) * e
      inclinazione = da.i + (a.i - da.i) * e
      posa()
      if (t >= 1) volo = null
      else ancora = true
    }
    if (inerzia) {
      const dt = Math.min(48, ora - inerzia.t)
      inerzia.t = ora
      centro.addScaledVector(inerzia.v, dt)
      posa()
      inerzia.v.multiplyScalar(Math.exp(-dt / 220))
      if (inerzia.v.length() * 1000 < distanzaV * 0.01) inerzia = null
      else ancora = true
    }
    if (ancora || trascina) risoluzione(inMoto)
    else risoluzione(piena) // ferma: l'ultima immagine nitida
    disegna()
    rinfresco = ancora ? requestAnimationFrame(giroCiclo) : 0
  }
  const chiedi = () => {
    if (!rinfresco) rinfresco = requestAnimationFrame(giroCiclo)
  }

  /** passaggio animato verso una posizione della camera che guarda «bersaglio» (girando dal lato più corto) */
  const vola = (posizione: Vector3, bersaglio: Vector3, durata = 650) => {
    inerzia = null
    const o = posizione.clone().sub(bersaglio)
    const d = Math.max(1e-3, o.length())
    let g = Math.atan2(o.x, o.z)
    g = giro + Math.atan2(Math.sin(g - giro), Math.cos(g - giro))
    const i = Math.min(INCL_MAX, Math.max(INCL_MIN, Math.acos(Math.min(1, Math.max(-1, o.y / d)))))
    const a = { c: bersaglio.clone(), d: Math.min(distMax, Math.max(DIST_MIN, d)), g, i }
    volo = { da: { c: centro.clone(), d: distanzaV, g: giro, i: inclinazione }, a, inizio: performance.now(), durata }
    chiedi()
  }

  const ro = new ResizeObserver(() => {
    const l = nodo.clientWidth
    const h = nodo.clientHeight
    if (!l || !h) return
    renderer.setSize(l, h)
    camera.aspect = l / h
    if (!gioco) centraLibera(spostata.x, spostata.y)
    camera.updateProjectionMatrix()
    chiedi()
  })
  ro.observe(nodo)

  const inquadra = (q: Inquadratura, animata = true) => {
    if (gioco) return // si sta camminando
    if (!doc) return // ancora niente da inquadrare: ci pensa il primo «aggiorna»
    const cx = (rVista.minX + rVista.maxX) / 2
    const cz = (rVista.minY + rVista.maxY) / 2
    const dim = Math.max(rVista.maxX - rVista.minX, rVista.maxY - rVista.minY, 8)
    // la parte libera rispetto all'altezza intera (senza pannelli: le proporzioni dello schermo)
    const alto = Math.max(1, nodo.clientHeight)
    const visto = Math.min((nodo.clientWidth - coperto.destra) / alto, (1.3 * (alto - coperto.basso)) / alto)
    // dove comanda la larghezza serve un po' d'aria: i lati vicini sono più grandi
    const dist = (dim * (visto < 1.2 ? 0.68 : 0.58)) / (Math.tan(25 * RAD) * Math.max(0.3, visto))
    const dir = q === 'pubblico' ? new Vector3(0, 0.42, 1) : q === 'lato' ? new Vector3(1, 0.32, 0) : new Vector3(0, 1, 0.02)
    dir.normalize().multiplyScalar(dist)
    const bersaglio = new Vector3(cx, q === 'alto' ? 0 : 1.8, cz)
    const posizione = bersaglio.clone().add(dir)
    distMax = dist * 4 + 50
    if (animata) return vola(posizione, bersaglio)
    volo = null
    inerzia = null
    daPosizione(posizione, bersaglio)
    chiedi()
  }

  /** nord in alto (e un po' più dall'alto), come la bussola delle mappe */
  const nord = () => {
    if (Math.abs(Math.sin(giro / 2)) < 1e-3) return
    const pos = new Vector3(centro.x, centro.y + distanzaV * Math.cos(inclinazione), centro.z + distanzaV * Math.sin(inclinazione))
    vola(pos, centro.clone(), 450)
  }

  const applicaOpzioni = () => {
    costruita.fasci.visible = opz.fasci
    vediGioco(!!gioco)
    for (const m of costruita.muri) {
      m.transparent = !opz.muri
      m.opacity = opz.muri ? 1 : 0.28
      m.depthWrite = opz.muri
      m.needsUpdate = true
    }
  }

  // ----- cosa c'è sotto il dito -----
  const raggio = new Raycaster()
  const mira = (cx: number, cy: number) => {
    const b = tela.getBoundingClientRect()
    raggio.setFromCamera(new Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), camera)
  }
  const pianoA = (y: number) => new Plane(new Vector3(0, 1, 0), -y)
  /** dove il raggio incontra il piano orizzontale (null se va verso il cielo o oltre «max» metri) */
  const sulPiano = (piano: Plane, max = Math.max(distanzaV * 25, 200)): Vector3 | null => {
    const q = raggio.ray.intersectPlane(piano, new Vector3())
    if (!q || q.distanceTo(camera.position) > max) return null
    return q
  }
  /** pixel per metro attorno a un punto della scena (per le tolleranze del dito) */
  const pxPerMetro = (p: Vector3) => {
    const a = p.clone().project(camera)
    const destra = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
    const b = p.clone().add(destra).project(camera)
    return Math.max(1, Math.hypot(((b.x - a.x) * tela.clientWidth) / 2, ((b.y - a.y) * tela.clientHeight) / 2))
  }
  /** i muri trasparenti si vedono attraverso: non fermano il dito */
  const trasparente = (o: Object3D) => !opz.muri && (o as Mesh).material === costruita.f.muro
  /** la scatola invisibile attorno alle americane (per prenderle col dito) */
  const presaInvisibile = (o: Object3D) => (o as Mesh).material === costruita.f.presa
  /** quello che il raggio colpisce davvero (niente fasci, linee e muri trasparenti; «salta» = elementi da non vedere) */
  const colpi = (salta?: ReadonlySet<string>): Intersection[] =>
    raggio
      .intersectObject(costruita.radice, true)
      .filter((h) => !(h.object instanceof LineSegments) && !dentro(h.object, costruita.fasci) && visibile(h.object) && !trasparente(h.object) && !(salta && salta.has(elDi(h.object) ?? '')))
  const strutture = () => (doc?.elementi ?? []).filter((e): e is Struttura => e.tipo === 'struttura' && e.lati.length > 0)
  /** l'asse dell'americana nella scena, a pezzetti: sul lato, da t0 a t1 */
  type Pezzetto = { lato: number; a: Vector3; b: Vector3; t0: number; t1: number }
  const assi = new Map<Struttura, Pezzetto[]>()
  const asse = (s: Struttura): Pezzetto[] => {
    let r = assi.get(s)
    if (!r) {
      const base = profilo(s, trovaVoce(doc!, s.voce)).base
      r = latiStruttura(s).flatMap((l) => segmentiAsse(l, base).map(([a, b], i, tutti) => ({ lato: l.i, a, b, t0: i / tutti.length, t1: (i + 1) / tutti.length })))
      assi.set(s, r)
    }
    return r
  }
  /** altezza dell'asse nel punto dell'americana più vicino a p, guardando dall'alto */
  const altezzaAsse = (s: Struttura, p: Punto) => {
    const x = puntoPiuVicino(s, p)
    return profilo(s, trovaVoce(doc!, s.voce)).asse(x.lato, x.t)
  }

  // ----- distanze sullo schermo: il dito ragiona su quello che si vede -----
  const vCam = new Vector3()
  /** punto della scena → pixel sulla tela (null se è dietro la camera) */
  const aSchermo = (p: Vector3): Vector2 | null => {
    vCam.copy(p).applyMatrix4(camera.matrixWorldInverse)
    if (vCam.z > -camera.near) return null
    vCam.applyMatrix4(camera.projectionMatrix)
    return new Vector2(((vCam.x + 1) / 2) * tela.clientWidth, ((1 - vCam.y) / 2) * tela.clientHeight)
  }
  /** pixel tra il punto (x, y) della tela e il segmento a-b della scena (la parte davanti alla camera), e il punto del segmento */
  const suSegmento = (x: number, y: number, a: Vector3, b: Vector3): { px: number; p: Vector3 } | null => {
    const ca = a.clone().applyMatrix4(camera.matrixWorldInverse)
    const cb = b.clone().applyMatrix4(camera.matrixWorldInverse)
    const zMax = -camera.near * 1.01
    if (ca.z > zMax && cb.z > zMax) return null
    if (ca.z > zMax) ca.lerp(cb, (zMax - ca.z) / (cb.z - ca.z))
    else if (cb.z > zMax) cb.lerp(ca, (zMax - cb.z) / (ca.z - cb.z))
    const [da, fino] = [ca.clone(), cb.clone()]
    ca.applyMatrix4(camera.projectionMatrix)
    cb.applyMatrix4(camera.projectionMatrix)
    const L = tela.clientWidth
    const H = tela.clientHeight
    const ax = ((ca.x + 1) / 2) * L
    const ay = ((1 - ca.y) / 2) * H
    const dx = ((cb.x + 1) / 2) * L - ax
    const dy = ((1 - cb.y) / 2) * H - ay
    const l2 = dx * dx + dy * dy
    const u = l2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0
    // dallo schermo alla scena: quello che è più lontano dalla camera si vede più corto
    const v = (u * da.z) / (u * da.z + (1 - u) * fino.z)
    return { px: Math.hypot(ax + dx * u - x, ay + dy * u - y), p: da.lerp(fino, Number.isFinite(v) ? v : u).applyMatrix4(camera.matrixWorld) }
  }
  /** pixel tra il dito e l'asse della struttura, sullo schermo (solo i tratti entro «raggio» metri da «vicino», se c'è) */
  const pxStruttura = (s: Struttura, cx: number, cy: number, vicino?: Punto, raggio = 1.5) => {
    const b = tela.getBoundingClientRect()
    let min = Infinity
    for (const x of asse(s)) {
      if (vicino && proiezioneSegmento(vicino, { x: x.a.x, y: x.a.z }, { x: x.b.x, y: x.b.z }).d > raggio) continue
      min = Math.min(min, suSegmento(cx - b.left, cy - b.top, x.a, x.b)?.px ?? Infinity)
    }
    return min
  }
  /**
   * La struttura più vicina al dito sullo schermo (entro «max» pixel dal suo
   * asse). Quella dove l'apparecchio è appeso tiene di più, ma solo vicino al
   * punto dove sta: si scorre lungo l'americana senza saltare sull'altro lato.
   */
  const strutturaAlDito = (cx: number, cy: number, max = 22, sua: { id: string; vicino: Punto } | null = null, maxSua = 44, ignora?: ReadonlyMap<string, number>): Struttura | null => {
    let best: { s: Struttura; voto: number } | null = null
    for (const s of strutture()) {
      if (ignora?.has(s.id)) continue
      const px = pxStruttura(s, cx, cy)
      const pv = s.id === sua?.id ? pxStruttura(s, cx, cy, sua.vicino) : Infinity
      // a parità vince quella dove sta già
      const voto = pv <= maxSua ? Math.min(px, pv - 12) : px <= max ? px : Infinity
      if (voto < Infinity && (!best || voto < best.voto)) best = { s, voto }
    }
    return best?.s ?? null
  }
  /**
   * Il punto della struttura sotto il dito, in pianta (k = pixel per metro lì, h =
   * altezza). Se sta tutta alla stessa altezza è il punto del suo piano; con
   * montanti, archi e pendenze è il punto dell'asse più vicino sullo schermo.
   */
  const puntoAsse = (s: Struttura, cx: number, cy: number): { p: Punto; k: number; h: number } | null => {
    let q: Vector3 | null
    if (ePiatta(s)) {
      mira(cx, cy)
      q = sulPiano(pianoA(asse(s)[0]?.a.y ?? 0))
    } else {
      const b = tela.getBoundingClientRect()
      q = asse(s).reduce<{ px: number; p: Vector3 } | null>((best, x) => {
        const r = suSegmento(cx - b.left, cy - b.top, x.a, x.b)
        return r && (!best || r.px < best.px) ? r : best
      }, null)?.p ?? null
    }
    return q ? { p: { x: q.x, y: q.z }, k: pxPerMetro(q), h: q.y } : null
  }
  /**
   * Apparecchio od oggetto vicino al dito anche senza toccarlo proprio (entro
   * «max» pixel dal suo centro sullo schermo): le cose piccole si prendono col pollice.
   */
  const vicinoAlDito = (cx: number, cy: number, max = 26): { id: string; px: number } | null => {
    const b = tela.getBoundingClientRect()
    let best: { id: string; px: number } | null = null
    for (const o of costruita.radice.children) {
      const id = o.userData.el
      if (typeof id !== 'string' || perId.get(id)?.tipo === 'struttura') continue
      const s = aSchermo(new Box3().setFromObject(o).getCenter(new Vector3()))
      if (!s) continue
      const px = Math.hypot(b.left + s.x - cx, b.top + s.y - cy)
      if (px < max && (!best || px < best.px)) best = { id, px }
    }
    return best
  }
  /**
   * L'elemento sotto il dito: quello toccato davvero. Se si tocca solo la
   * scatola invisibile di un'americana, vince un apparecchio subito dietro o
   * vicinissimo al dito (le cose piccole prima). Se non si tocca niente, la
   * cosa più vicina sullo schermo: prima apparecchi e oggetti, poi le americane.
   */
  const scegli = (cx: number, cy: number): string | null => {
    mira(cx, cy)
    const cs = colpi().filter((h) => elDi(h.object))
    const h = cs[0]
    if (h && presaInvisibile(h.object)) {
      const dietro = cs.find((x) => !presaInvisibile(x.object) && x.distance <= h.distance + 0.8)
      if (dietro) return elDi(dietro.object)
      const piccolo = vicinoAlDito(cx, cy, 16)
      if (piccolo) return piccolo.id
    }
    if (h) return elDi(h.object)
    return vicinoAlDito(cx, cy)?.id ?? strutturaAlDito(cx, cy)?.id ?? null
  }

  /** scatole lungo l'asse della struttura (evidenza e luce), larghe «f» volte la sezione */
  const scatoleStruttura = (g: Group, s: Struttura, m: Material, f: number) => {
    const d = (trovaVoce(doc!, s.voce)?.larghezza ?? 0.29) * f
    for (const { a, b } of asse(s)) {
      if (a.distanceTo(b) < 1e-3) continue
      const me = scatolaTra(new Mesh(gScatola, m), a, b, d, d * 0.5)
      me.renderOrder = 12
      g.add(me)
    }
  }

  const evidenzia = () => {
    evidenza.clear()
    evidenza.position.set(0, 0, 0)
    evidenza.userData.el = undefined
    if (!doc) return chiedi()
    const g = ganci.current
    const id = g.strumento?.tipo === 'traverso' ? g.strumento.struttura : g.selezione
    const el = id ? doc.elementi.find((e) => e.id === id) : null
    if (el?.tipo === 'struttura') {
      const sez = trovaVoce(doc, el.voce)?.larghezza ?? 0.29
      scatoleStruttura(evidenza, el, mGiallo, 1.45)
      if (g.strumento?.tipo === 'traverso' && g.strumento.primo) {
        const p = g.strumento.primo
        const me = new Mesh(gPallina, mPunto)
        me.scale.setScalar(Math.max(0.22, sez * 1.3))
        me.position.set(p.x, altezzaAsse(el, p), p.y)
        me.renderOrder = 11
        evidenza.add(me)
      }
      evidenza.userData.el = el.id
    } else if (el) {
      const box = new Box3()
      for (const o of costruita.radice.children) if (o.userData.el === el.id) box.expandByObject(o)
      if (!box.isEmpty()) {
        const l = new LineSegments(gBordi, mBordo)
        box.getSize(l.scale).addScalar(0.1)
        box.getCenter(l.position)
        l.renderOrder = 11
        evidenza.add(l)
        evidenza.userData.el = el.id
      }
    }
    chiedi()
  }

  // ---------------------------------------------------------------------
  // Gesti
  // ---------------------------------------------------------------------
  /**
   * Trascinamento dell'elemento scelto. Strutture e oggetti scorrono sul piano
   * orizzontale preso (ai 5 cm), con gli appesi o quello che sta sul palco.
   * Un apparecchio va dove punta il dito: sull'americana vicina al dito (che
   * si illumina) se si appende, altrimenti sul palco o sul pavimento sotto il
   * dito, tenendo sotto il dito il punto preso.
   */
  type Trascina = {
    id: string
    dito: number
    oggetti: { o: Object3D; base: Vector3 }[]
    piano: Plane
    da: Vector3
    dx: number
    dz: number
    /** solo per gli apparecchi */
    app: Apparecchio | null
    /** altezza del punto preso sopra la base dell'apparecchio, e scarto in pianta dal punto preso alla base */
    hy: number
    scarto: Punto
    /** appeso: dove sta l'attacco sull'americana rispetto al dito (pixel), per non staccarlo prendendolo dal fondo */
    attacco: { x: number; y: number }
    /** staccato almeno una volta durante il gesto: niente più presa forte né scarto dell'attacco */
    staccato: boolean
    /** americane già sopra l'apparecchio quando lo si è preso (id → pixel di partenza): non lo prendono finché il dito non se ne allontana o non ci si avvicina davvero */
    ignora: Map<string, number>
    dove: { x: number; y: number; su: Struttura | null } | null
  }
  let trascina: Trascina | null = null
  type Modo =
    | { tipo: 'pan'; dito: number; piano: Plane | null; presa: Vector3 | null; x0: number; y0: number; ux: number; uy: number; t0: number; mosso: boolean; traccia: { t: number; c: Vector3 }[]; sposta: boolean }
    | { tipo: 'ruota'; dito: number; x: number; y: number }
    | { tipo: 'due'; a: number; b: number; pa: { x: number; y: number }; pb: { x: number; y: number }; yM: number; t0: number; strada: number; deciso: 'libero' | 'inclina' | null; inizio: { a: { x: number; y: number }; b: { x: number; y: number } } }
  let modo: Modo | null = null
  let ultimoTocco: { x: number; y: number; t: number } | null = null

  // ----- struttura che «si illumina» mentre ci si trascina sopra un apparecchio -----
  const luce = new Group()
  luce.renderOrder = 12
  scena.add(luce)
  const mLuce = new MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.5, depthWrite: false, depthTest: false })
  let illuminata: string | null = null
  const illumina = (s: Struttura | null) => {
    if ((s?.id ?? null) === illuminata) return
    illuminata = s?.id ?? null
    luce.clear()
    if (s) scatoleStruttura(luce, s, mLuce, 1.9)
    chiedi()
  }
  let ultimoAvviso: string | null = null
  const avviso = (t: string | null) => {
    if (t === ultimoAvviso) return
    ultimoAvviso = t
    ganci.current.avviso(t)
  }

  const rimettiTrascina = () => {
    illumina(null)
    avviso(null)
    if (!trascina) return
    for (const { o, base } of trascina.oggetti) o.position.copy(base)
    trascina = null
    chiedi()
  }
  /**
   * Lasciato l'elemento, i pezzi restano dove sono finché la scena si rifà col
   * disegno nuovo; se il disegno non cambia (spostamento rifiutato) tornano a posto.
   */
  let lasciati: { o: Object3D; base: Vector3 }[] = []
  let attesa = 0
  const rimettiLasciati = () => {
    clearTimeout(attesa)
    illumina(null)
    for (const { o, base } of lasciati) o.position.copy(base)
    lasciati = []
    chiedi()
  }

  /**
   * Il punto sotto il dito per spostare la vista: quello che il dito tocca (i
   * muri trasparenti no) o il pavimento; null se il dito punta il cielo o
   * l'orizzonte lontano (allora la vista si sposta a passi fissi).
   */
  const presaVista = (cx: number, cy: number): { piano: Plane; presa: Vector3 } | null => {
    mira(cx, cy)
    const lontano = distanzaV * 6 + 20
    const h = colpi().find((x) => !(x.object instanceof Sprite))
    const presa = h && h.distance < lontano ? h.point.clone() : sulPiano(pianoA(0), lontano)
    return presa ? { piano: pianoA(presa.y), presa } : null
  }

  /** la presa per spostare l'elemento scelto, se il dito è su di lui */
  const presaElemento = (cx: number, cy: number): { piano: Plane; da: Vector3; ids: Set<string> } | null => {
    const g = ganci.current
    if (!doc || !g.modificabile || g.strumento || !g.selezione) return null
    const el = perId.get(g.selezione)
    if (!el || (el.tipo === 'struttura' && el.bloccata)) return null
    if (el.tipo === 'struttura') {
      if (pxStruttura(el, cx, cy) > 30) return null
      const preso = puntoAsse(el, cx, cy)
      if (!preso) return null
      mira(cx, cy)
      const piano = pianoA(preso.h)
      const q = sulPiano(piano)
      return q ? { piano, da: q, ids: new Set([el.id, ...appesiA(doc, el).map((a) => a.id)]) } : null
    }
    mira(cx, cy)
    let punto = colpi().find((x) => elDi(x.object) === el.id)?.point.clone() ?? null
    // una cosa piccola: basta essere vicini
    if (!punto && vicinoAlDito(cx, cy)?.id === el.id) {
      const c = new Box3()
      for (const o of costruita.radice.children) if (o.userData.el === el.id) c.expandByObject(o)
      if (!c.isEmpty()) punto = c.getCenter(new Vector3())
    }
    if (!punto) return null
    const ids = new Set([el.id])
    // il palco si porta dietro quello che ci sta sopra
    if (eOggetto(el)) for (const a of sopraPalco(doc, el)) ids.add(a.id)
    return { piano: pianoA(punto.y), da: punto, ids }
  }

  const iniziaTrascina = (dito: number, p: { piano: Plane; da: Vector3; ids: Set<string> }, cx: number, cy: number) => {
    const oggetti: { o: Object3D; base: Vector3 }[] = []
    scena.traverse((o) => {
      if (typeof o.userData.el === 'string' && p.ids.has(o.userData.el)) oggetti.push({ o, base: o.position.clone() })
    })
    const id = [...p.ids][0]
    const el = perId.get(id)
    const app = el?.tipo === 'apparecchio' ? el : null
    const sua = app && doc ? strutturaDi(doc, app) : null
    const b = tela.getBoundingClientRect()
    const att = app && sua ? aSchermo(new Vector3(app.x, altezzaAsse(sua, app), app.y)) : null
    trascina = {
      id,
      dito,
      oggetti,
      piano: p.piano,
      da: p.da,
      dx: 0,
      dz: 0,
      app,
      hy: app ? Math.min(app.alto, Math.max(0, p.da.y - app.quota)) : 0,
      scarto: app ? { x: app.x - p.da.x, y: app.y - p.da.z } : { x: 0, y: 0 },
      attacco: att ? { x: b.left + att.x - cx, y: b.top + att.y - cy } : { x: 0, y: 0 },
      staccato: !sua,
      ignora: new Map(
        app && doc
          ? strutture()
              .filter((s) => s.id !== sua?.id)
              .map((s): [string, number] => [s.id, pxStruttura(s, att ? b.left + att.x : cx, att ? b.top + att.y : cy)])
              .filter(([, px]) => px <= 24)
          : [],
      ),
      dove: null,
    }
  }

  const aPasso = (n: number) => Math.round(n / PASSO_SPOSTA) * PASSO_SPOSTA

  /** l'apparecchio segue il dito: sull'americana vicina, o sul piano (palco o pavimento) sotto il dito */
  const muoviApparecchio = (t: Trascina, app: Apparecchio, cx: number, cy: number) => {
    if (!doc) return
    const sua = strutturaDi(doc, app)
    let su: Struttura | null = null
    let p: Punto | null = null
    if (appendibile(trovaVoce(doc, app.voce))) {
      // appeso: il punto d'attacco (sopra l'apparecchio) deve stare sull'americana; staccato, conta il dito
      const ax = cx + (t.staccato ? 0 : t.attacco.x)
      const ay = cy + (t.staccato ? 0 : t.attacco.y)
      // tiene di più sulla sua, finché non si è staccato
      const appiglio = sua && !t.staccato ? { id: sua.id, vicino: t.dove ?? app } : null
      for (const [id, px0] of [...t.ignora]) {
        const x = perId.get(id)
        const px = x?.tipo === 'struttura' ? pxStruttura(x, ax, ay) : Infinity
        if (px > 24 || px < px0 - 8) t.ignora.delete(id)
      }
      const s = strutturaAlDito(ax, ay, 24, appiglio, 44, t.ignora)
      const pa = s && puntoAsse(s, ax, ay)
      if (s && pa) {
        su = s
        p = pa.p
      }
    }
    if (!su) {
      // altezza della base sopra il piano: quella di prima, o quella del suo tipo se era appeso
      const voce = trovaVoce(doc, app.voce)
      const sopra = sua ? (voce ? SIMBOLI[voce.simbolo].quota : 0) : Math.max(0, app.quota - pianoSotto(doc, app))
      mira(cx, cy)
      // il piano sotto il dito: dal palco più alto al pavimento, il primo dove la base cade davvero
      // (guardando dall'alto è quello più vicino agli occhi: il palco copre il pavimento dietro)
      const piani = [...new Set(doc.elementi.flatMap((e) => (eOggetto(e) && e.tipo === 'palco' ? [e.altezza] : [])))].sort((a, b) => b - a)
      for (const piano of [...piani, 0]) {
        const q = sulPiano(pianoA(piano + sopra + t.hy), distanzaV * 8 + 20)
        if (!q) continue
        const base = { x: q.x + t.scarto.x, y: q.z + t.scarto.y }
        // il dito sul fianco del palco: nessun piano torna, si tiene il pavimento
        p = base
        if (Math.abs(pianoSotto(doc, base) - piano) < 1e-6) break
      }
      if (!p) return
    }
    const nuovo = posaApparecchio(doc, app, { x: aPasso(p!.x), y: aPasso(p!.y) }, su)
    if (sua && su?.id !== sua.id) t.staccato = true
    t.dove = { x: nuovo.x, y: nuovo.y, su }
    const d = new Vector3(nuovo.x - app.x, nuovo.quota - app.quota, nuovo.y - app.y)
    for (const { o, base } of t.oggetti) o.position.copy(base).add(d)
    illumina(su)
    avviso(testoPosa(doc, nuovo, su))
    chiedi()
  }

  /** sposta la vista perché il punto «presa» torni sotto il dito */
  const panVerso = (piano: Plane, presa: Vector3, cx: number, cy: number) => {
    mira(cx, cy)
    const q = sulPiano(piano)
    if (!q) return
    centro.x += presa.x - q.x
    centro.z += presa.z - q.z
    posa()
  }
  /** dito sul cielo o sull'orizzonte: la vista si sposta come se si trascinasse il pavimento attorno al centro */
  const panSchermo = (dx: number, dy: number) => {
    const s = (2 * distanzaV * Math.tan((camera.fov * RAD) / 2)) / Math.max(1, tela.clientHeight)
    centro.x -= s * (dx * Math.cos(giro) + dy * Math.sin(giro))
    centro.z += s * (dx * Math.sin(giro) - dy * Math.cos(giro))
    posa()
  }
  /** avvicina (f < 1) o allontana tenendo fermo il punto m della scena */
  const zoomSu = (m: Vector3, f: number) => {
    const fd = Math.min(distMax, Math.max(DIST_MIN, distanzaV * f)) / distanzaV
    if (Math.abs(fd - 1) < 1e-6) return
    const pos = m.clone().add(camera.position.clone().sub(m).multiplyScalar(fd))
    const bers = m.clone().add(centro.clone().sub(m).multiplyScalar(fd))
    daPosizione(pos, bers)
  }
  /** gira attorno alla verticale che passa per m */
  const giraSu = (m: Vector3, a: number) => {
    const dx = centro.x - m.x
    const dz = centro.z - m.z
    const c = Math.cos(a)
    const s = Math.sin(a)
    centro.x = m.x + dx * c + dz * s
    centro.z = m.z - dx * s + dz * c
    giro += a
    posa()
  }
  const puntoSotto = (cx: number, cy: number, y: number) => {
    mira(cx, cy)
    return sulPiano(pianoA(y)) ?? centro.clone()
  }

  const mosso = () => {
    ganci.current.mossa()
    chiedi()
  }

  const giu = (e: PointerEvent) => {
    if (gioco) return
    if (e.pointerType === 'mouse' && e.button > 2) return
    tela.setPointerCapture(e.pointerId)
    dita.set(e.pointerId, { x: e.clientX, y: e.clientY })
    volo = null
    inerzia = null
    if (dita.size === 1) {
      if (e.pointerType === 'mouse' && (e.button === 2 || e.shiftKey || e.ctrlKey || e.altKey)) {
        modo = { tipo: 'ruota', dito: e.pointerId, x: e.clientX, y: e.clientY }
        return
      }
      const el = presaElemento(e.clientX, e.clientY)
      const v = el ? null : presaVista(e.clientX, e.clientY)
      modo = { tipo: 'pan', dito: e.pointerId, piano: v?.piano ?? null, presa: v?.presa ?? null, x0: e.clientX, y0: e.clientY, ux: e.clientX, uy: e.clientY, t0: performance.now(), mosso: false, traccia: [], sposta: !!el }
      if (el) iniziaTrascina(e.pointerId, el, e.clientX, e.clientY)
      chiedi()
    } else if (dita.size === 2) {
      // il secondo dito: niente più spostamento dell'elemento, si muove la vista
      rimettiTrascina()
      const [[a, pa], [b, pb]] = [...dita]
      const m = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 }
      const v = presaVista(m.x, m.y)
      modo = { tipo: 'due', a, b, pa: { ...pa }, pb: { ...pb }, yM: v?.presa.y ?? 0, t0: performance.now(), strada: 0, deciso: null, inizio: { a: { ...pa }, b: { ...pb } } }
      ultimoTocco = null
    }
  }

  const muovi = (e: PointerEvent) => {
    if (gioco) return
    if (!dita.has(e.pointerId)) return
    dita.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const m = modo
    if (!m) return
    if (m.tipo === 'pan' && m.dito === e.pointerId) {
      if (!m.mosso && Math.hypot(e.clientX - m.x0, e.clientY - m.y0) < 6) return
      m.mosso = true
      if (m.sposta && trascina) {
        const t = trascina
        if (t.app) return muoviApparecchio(t, t.app, e.clientX, e.clientY)
        mira(e.clientX, e.clientY)
        const q = sulPiano(t.piano)
        if (!q) return
        t.dx = aPasso(q.x - t.da.x)
        t.dz = aPasso(q.z - t.da.z)
        for (const { o, base } of t.oggetti) o.position.set(base.x + t.dx, base.y, base.z + t.dz)
        chiedi()
        return
      }
      if (m.piano && m.presa) panVerso(m.piano, m.presa, e.clientX, e.clientY)
      else panSchermo(e.clientX - m.ux, e.clientY - m.uy)
      m.ux = e.clientX
      m.uy = e.clientY
      const ora = performance.now()
      m.traccia.push({ t: ora, c: centro.clone() })
      while (m.traccia.length > 2 && ora - m.traccia[0].t > 90) m.traccia.shift()
      mosso()
      return
    }
    if (m.tipo === 'ruota' && m.dito === e.pointerId) {
      const h = Math.max(200, tela.clientHeight)
      giro -= ((e.clientX - m.x) / h) * Math.PI * 1.5
      inclinazione -= ((e.clientY - m.y) / h) * Math.PI * 1.2
      m.x = e.clientX
      m.y = e.clientY
      posa()
      mosso()
      return
    }
    if (m.tipo === 'due') {
      const na = dita.get(m.a)
      const nb = dita.get(m.b)
      if (!na || !nb) return
      const { pa, pb } = m
      const da = { x: na.x - pa.x, y: na.y - pa.y }
      const db = { x: nb.x - pb.x, y: nb.y - pb.y }
      const ia = { x: na.x - m.inizio.a.x, y: na.y - m.inizio.a.y }
      const ib = { x: nb.x - m.inizio.b.x, y: nb.y - m.inizio.b.y }
      // quanto si sono allontanate le dita dall'inizio (per riconoscere il tocco a due dita)
      m.strada = Math.max(m.strada, Math.hypot(ia.x, ia.y) + Math.hypot(ib.x, ib.y))
      if (!m.deciso) {
        // le prime mosse decidono: due dita che salgono o scendono insieme = inclina
        if (Math.hypot(ia.x, ia.y) + Math.hypot(ib.x, ib.y) < 14) return
        const d0 = Math.hypot(m.inizio.b.x - m.inizio.a.x, m.inizio.b.y - m.inizio.a.y)
        const d1 = Math.hypot(nb.x - na.x, nb.y - na.y)
        const insieme = Math.sign(ia.y) === Math.sign(ib.y) && Math.abs(ia.y) > Math.abs(ia.x) * 1.5 && Math.abs(ib.y) > Math.abs(ib.x) * 1.5
        m.deciso = insieme && Math.abs(d1 - d0) < d0 * 0.12 ? 'inclina' : 'libero'
      }
      if (m.deciso === 'inclina') {
        const dy = (da.y + db.y) / 2
        inclinazione -= (dy / Math.max(200, tela.clientHeight)) * Math.PI * 0.9
        posa()
      } else {
        const mPrima = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 }
        const mOra = { x: (na.x + nb.x) / 2, y: (na.y + nb.y) / 2 }
        // 1. il punto tra le dita le segue
        const pPrima = puntoSotto(mPrima.x, mPrima.y, m.yM)
        const pOra = puntoSotto(mOra.x, mOra.y, m.yM)
        centro.x += pPrima.x - pOra.x
        centro.z += pPrima.z - pOra.z
        posa()
        const perno = puntoSotto(mOra.x, mOra.y, m.yM)
        // 2. pizzico: avvicina o allontana attorno a quel punto
        const dPrima = Math.hypot(pb.x - pa.x, pb.y - pa.y)
        const dOra = Math.hypot(nb.x - na.x, nb.y - na.y)
        if (dPrima > 10 && dOra > 10) zoomSu(perno, dPrima / dOra)
        // 3. rotazione delle due dita: gira la scena con loro
        const aPrima = Math.atan2(pb.y - pa.y, pb.x - pa.x)
        const aOra = Math.atan2(nb.y - na.y, nb.x - na.x)
        let dA = aOra - aPrima
        if (dA > Math.PI) dA -= 2 * Math.PI
        if (dA < -Math.PI) dA += 2 * Math.PI
        giraSu(perno, dA)
      }
      m.pa = { ...na }
      m.pb = { ...nb }
      mosso()
    }
  }

  const su = (e: PointerEvent) => {
    if (gioco) return
    if (!dita.has(e.pointerId)) return
    const p = dita.get(e.pointerId)!
    dita.delete(e.pointerId)
    const m = modo
    const annullato = e.type === 'pointercancel'
    if (m?.tipo === 'due') {
      // tocco con due dita (fermo e veloce): allontana, come nelle mappe
      if (!annullato && m.strada < 16 && performance.now() - m.t0 < 300 && dita.size === 1) {
        const c = { x: (m.pa.x + m.pb.x) / 2, y: (m.pa.y + m.pb.y) / 2 }
        const perno = puntoSotto(c.x, c.y, m.yM)
        const f = Math.min(distMax, distanzaV * 1.8) / distanzaV
        vola(perno.clone().add(camera.position.clone().sub(perno).multiplyScalar(f)), perno.clone().add(centro.clone().sub(perno).multiplyScalar(f)), 420)
        ganci.current.mossa()
        modo = null
        return
      }
      // resta un dito: continua a spostare la vista da lì
      const [rimasto] = [...dita]
      if (rimasto) {
        const v = presaVista(rimasto[1].x, rimasto[1].y)
        modo = { tipo: 'pan', dito: rimasto[0], piano: v?.piano ?? null, presa: v?.presa ?? null, x0: rimasto[1].x, y0: rimasto[1].y, ux: rimasto[1].x, uy: rimasto[1].y, t0: 0, mosso: true, traccia: [], sposta: false }
      } else modo = null
      chiedi()
      return
    }
    if (m?.tipo === 'ruota') {
      modo = null
      chiedi()
      return
    }
    if (m?.tipo === 'pan' && m.dito === e.pointerId) {
      modo = null
      if (m.sposta && trascina) {
        const t = trascina
        const prima = t.app && doc ? (strutturaDi(doc, t.app)?.id ?? null) : null
        const cambiato = t.app ? !!t.dove && (t.dove.x !== t.app.x || t.dove.y !== t.app.y || (t.dove.su?.id ?? null) !== prima) : !!(t.dx || t.dz)
        if (annullato || !m.mosso || !cambiato) rimettiTrascina()
        else {
          trascina = null
          avviso(null)
          lasciati = t.oggetti
          attesa = window.setTimeout(rimettiLasciati, 500)
          if (t.app && t.dove) ganci.current.posa(t.id, t.dove.x, t.dove.y, t.dove.su?.id ?? null)
          else ganci.current.sposta(t.id, Math.round(t.dx * 100) / 100, Math.round(t.dz * 100) / 100)
        }
      }
      if (!m.mosso && !annullato) tocco(p.x, p.y, m.t0)
      else if (m.mosso && !m.sposta && m.traccia.length >= 2) {
        // lasciato in corsa: la vista scivola ancora un po'
        const a = m.traccia[0]
        const b = m.traccia[m.traccia.length - 1]
        const dt = b.t - a.t
        if (dt > 0 && performance.now() - b.t < 60) {
          inerzia = { v: b.c.clone().sub(a.c).divideScalar(dt), t: performance.now() }
          inerzia.v.y = 0
        }
      }
      chiedi()
    }
  }

  /** tocco breve e fermo: con uno strumento mette, altrimenti sceglie; doppio tocco avvicina */
  const tocco = (x: number, y: number, t0: number) => {
    const ora = performance.now()
    if (ora - t0 > 500) return
    const g = ganci.current
    if (g.strumento) {
      ultimoTocco = null
      usaStrumento(g.strumento, x, y)
      return
    }
    if (ultimoTocco && ora - ultimoTocco.t < 320 && Math.hypot(x - ultimoTocco.x, y - ultimoTocco.y) < 32) {
      ultimoTocco = null
      avvicina(x, y)
      return
    }
    ultimoTocco = { x, y, t: ora }
    const id = scegli(x, y)
    if (id !== g.selezione) g.seleziona(id)
  }
  /** il punto del palco o del pavimento sotto il dito (null se punta il cielo) */
  const puntoATerra = (cx: number, cy: number): Punto | null => {
    if (!doc) return null
    mira(cx, cy)
    const piani = [...new Set(doc.elementi.flatMap((e) => (eOggetto(e) && e.tipo === 'palco' ? [e.altezza] : [])))].sort((a, b) => b - a)
    let p: Punto | null = null
    for (const piano of [...piani, 0]) {
      const q = sulPiano(pianoA(piano), distanzaV * 8 + 20)
      if (!q) continue
      p = { x: q.x, y: q.z }
      if (Math.abs(pianoSotto(doc, p) - piano) < 1e-6) break
    }
    return p
  }
  /** traverso e sostegni: l'americana vicina al dito sullo schermo, e il punto sul suo asse */
  const usaStrumento = (st: NonNullable<Strumento3d>, cx: number, cy: number) => {
    const g = ganci.current
    const scelta = st.tipo === 'traverso' ? (strutture().find((x) => x.id === st.struttura) ?? null) : strutturaAlDito(cx, cy, 30)
    const s = scelta && pxStruttura(scelta, cx, cy) <= 32 ? scelta : null
    const pa = s && puntoAsse(s, cx, cy)
    if (s && pa) return g.tocca(s, pa.p, pa.k)
    if (st.tipo === 'sostegno' && st.sola) {
      // una torre sta anche in piedi da sola, dove si è toccato il palco o il pavimento
      const p = puntoATerra(cx, cy)
      if (p) g.tocca(null, { x: aPasso(p.x), y: aPasso(p.y) }, 1)
    } else g.tocca(null, { x: 0, y: 0 }, 1)
  }
  const avvicina = (cx: number, cy: number) => {
    mira(cx, cy)
    const colpito = colpi().find((h) => !(h.object instanceof Sprite))
    const punto = colpito?.point ?? sulPiano(pianoA(0))
    ganci.current.mossa()
    if (!punto) return inquadra('pubblico')
    // a metà strada, mantenendo l'angolo di vista
    const verso = camera.position.clone().sub(centro)
    const d = Math.max(DIST_MIN * 2, verso.length() * 0.5)
    vola(punto.clone().add(verso.setLength(d)), punto.clone(), 520)
  }

  /** rotellina (e pizzico sul trackpad, che arriva con Ctrl): avvicina verso il puntatore */
  const rotella = (e: WheelEvent) => {
    e.preventDefault()
    if (gioco) return
    volo = null
    inerzia = null
    const passo = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
    const f = Math.exp(passo * (e.ctrlKey ? 0.01 : 0.0015))
    const v = presaVista(e.clientX, e.clientY)
    zoomSu(v?.presa ?? centro.clone(), f)
    mosso()
  }
  const niente = (e: Event) => e.preventDefault()

  tela.addEventListener('pointerdown', giu)
  tela.addEventListener('pointermove', muovi)
  tela.addEventListener('pointerup', su)
  tela.addEventListener('pointercancel', su)
  tela.addEventListener('wheel', rotella, { passive: false })
  tela.addEventListener('contextmenu', niente)

  return {
    aggiorna(d) {
      const prima = !doc
      rimettiTrascina()
      rimettiLasciati()
      if (modo?.tipo === 'pan') modo.sposta = false
      doc = d
      assi.clear()
      perId = new Map(d.elementi.map((e) => [e.id, e]))
      // si rifà solo quello che è cambiato
      sincronizza(costruita, d)
      applicaOpzioni()
      r = riquadroDocumento(d, false) ?? { minX: 0, minY: 0, maxX: 20, maxY: 14 }
      rVista = riquadroAllestimento(d) ?? r
      if (prima) inquadra('pubblico', false)
      evidenzia()
    },
    evidenzia,
    inquadra: (q) => inquadra(q),
    passeggia,
    libero(destra, basso) {
      coperto.destra = Math.min(destra, nodo.clientWidth * 0.7)
      coperto.basso = Math.min(basso, nodo.clientHeight * 0.6)
      chiedi()
    },
    nord,
    zoom(f) {
      volo = null
      inerzia = null
      zoomSu(centro.clone(), f)
      mosso()
    },
    opzioni(o) {
      opz = o
      applicaOpzioni()
      chiedi()
    },
    immagine() {
      // l'immagine si salva senza l'evidenza gialla
      evidenza.visible = false
      risoluzione(piena)
      centraLibera(0, 0)
      disegna()
      centraLibera(spostata.x, spostata.y)
      evidenza.visible = true
      return new Promise((ok) => {
        tela.toBlob(ok, 'image/png')
        chiedi()
      })
    },
    distruggi() {
      cancelAnimationFrame(rinfresco)
      clearTimeout(attesa)
      tela.removeEventListener('pointerdown', giu)
      tela.removeEventListener('pointermove', muovi)
      tela.removeEventListener('pointerup', su)
      tela.removeEventListener('pointercancel', su)
      tela.removeEventListener('wheel', rotella)
      tela.removeEventListener('contextmenu', niente)
      ro.disconnect()
      evidenza.clear()
      for (const x of [gPass, gFaro, mPass, mFaro, gScatola, gBordi, gPallina, mGiallo, mPunto, mBordo, mLuce]) x.dispose()
      libera(scena)
      for (const x of costruita.f.condivisi) (x as { dispose: () => void }).dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      tela.remove()
    },
  }
}

// ---------------------------------------------------------------------
// Componente
// ---------------------------------------------------------------------

function Scelta({ attivo, onClick, children }: { attivo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={attivo}
      onClick={onClick}
      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold lg:px-4 lg:py-2 lg:text-[15px] ${attivo ? 'bg-white text-[#151922]' : 'bg-white/10 text-white'}`}
    >
      {children}
    </button>
  )
}

type PropsVista3d = {
  doc: Documento
  nome: string
  /** torna alla pianta (anche se il 3D non si apre su questo dispositivo) */
  chiudi: () => void
  modificabile?: boolean
  selezione?: string | null
  seleziona?: (id: string | null) => void
  strumento?: Strumento3d
  /** chiude lo strumento in uso */
  fine?: () => void
  tocca?: (s: Struttura | null, p: Punto, k: number) => void
  sposta?: (id: string, dx: number, dy: number) => void
  posa?: (id: string, x: number, y: number, su: string | null) => void
  /** quanto coprono il pannello e le icone dell'editor (px): i comandi del 3D stanno nel resto */
  libero?: { destra: number; basso: number }
}

const nulla = () => {}

/**
 * La vista 3D, dentro la pagina dell'editor (al posto della pianta, con la
 * stessa intestazione e la stessa colonna dei pannelli). Tasti (Esc, Ctrl+Z,
 * Canc) e pannello dell'elemento scelto sono quelli dell'editor.
 */
export default function Vista3d(props: PropsVista3d) {
  const { doc, nome, selezione = null, strumento = null } = props
  const lib = props.libero ?? { destra: 0, basso: 0 }
  const contenitore = useRef<HTMLDivElement>(null)
  const motore = useRef<Motore | null>(null)
  const bussola = useRef<HTMLSpanElement>(null)
  const [supportata] = useState(webglDisponibile)
  const [opz, setOpz] = useState<Opzioni>({ fasci: true, sigle: true, pezzi: false, muri: false })
  const [inq, setInq] = useState<Inquadratura | null>('pubblico')
  const inqOra = useRef(inq)

  // il motore legge sempre le ultime props (senza rifarsi a ogni render)
  const ultime = useRef(props)
  const ganci = useRef<Ganci>({
    selezione: null,
    strumento: null,
    modificabile: false,
    seleziona: nulla,
    tocca: nulla,
    sposta: nulla,
    posa: nulla,
    avviso: nulla,
    mossa: nulla,
    gioco: nulla,
  })
  /** cosa succede lasciando l'elemento che si sta trascinando */
  const [avviso, setAvviso] = useState<string | null>(null)
  /** giochino «Cammina» */
  const [gioca, setGioca] = useState(false)
  const [punti, setPunti] = useState<Punteggio | null>(null)
  const comandi = useRef(fermo())
  /** sul PC il mouse resta agganciato e gira la visuale; se il browser non vuole si trascina */
  const aggancia = () => {
    if (colMouse && !document.pointerLockElement) void Promise.resolve(contenitore.current?.requestPointerLock()).catch(() => {})
  }
  const parti = () => {
    aggancia()
    setPunti(null)
    setGioca(true)
    motore.current?.passeggia(comandi.current)
  }
  const smetti = () => {
    if (document.pointerLockElement) document.exitPointerLock()
    setGioca(false)
    setInq('pubblico')
    motore.current?.passeggia(null)
  }
  useEffect(() => {
    ultime.current = props
    inqOra.current = inq
    ganci.current = {
      selezione,
      strumento,
      modificabile: !!props.modificabile,
      seleziona: props.seleziona ?? nulla,
      tocca: props.tocca ?? nulla,
      sposta: props.sposta ?? nulla,
      posa: props.posa ?? nulla,
      avviso: (t) => setAvviso(t),
      mossa: () => setInq(null),
      gioco: (p) => setPunti(p),
    }
  })

  useEffect(() => {
    const nodo = contenitore.current
    if (!nodo || !supportata) return
    let m: Motore
    try {
      m = creaMotore(nodo, ganci, bussola)
    } catch {
      toast.error('La vista 3D non si apre su questo dispositivo')
      ultime.current.chiudi()
      return
    }
    motore.current = m
    return () => {
      m.distruggi()
      motore.current = null
    }
  }, [supportata])

  // prima del disegno: la prima inquadratura conta già i pannelli
  useEffect(() => {
    motore.current?.libero(lib.destra, lib.basso)
    // vista di partenza o scelta dai pulsanti: si rimette nella parte libera. Se l'ha mossa la persona, resta la sua
    if (inqOra.current && motore.current) motore.current.inquadra(inqOra.current)
  }, [lib.destra, lib.basso, supportata])

  useEffect(() => {
    motore.current?.aggiorna(doc)
  }, [doc, supportata])

  const primo = strumento?.tipo === 'traverso' ? strumento.primo : null
  const traversoDi = strumento?.tipo === 'traverso' ? strumento.struttura : null
  useEffect(() => {
    motore.current?.evidenzia()
  }, [selezione, traversoDi, primo, doc])

  useEffect(() => {
    motore.current?.opzioni(opz)
  }, [opz, supportata])

  const inquadra = (q: Inquadratura) => {
    setInq(q)
    motore.current?.inquadra(q)
  }

  async function salva() {
    const b = await motore.current?.immagine()
    if (!b) {
      toast.error('Immagine non creata')
      return
    }
    const url = URL.createObjectURL(b)
    const a = document.createElement('a')
    a.href = url
    a.download = `${nome.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'planimetria'} - 3D.png`
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const usate = doc.voci.filter((v) => doc.elementi.some((e) => (e.tipo === 'apparecchio' || e.tipo === 'struttura') && e.voce === v.id) || doc.elementi.some((e) => e.tipo === 'struttura' && e.sostegni.some((x) => x.voce === v.id)))
  const inTraverso = traversoDi ? doc.elementi.find((e) => e.id === traversoDi) : null

  if (!supportata) {
    return (
      <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#151922] p-8 text-center text-white/80" role="region" aria-label="Vista 3D">
        Questo dispositivo o browser non supporta la grafica 3D (WebGL 2). La pianta e i file PDF restano disponibili.
      </div>
    )
  }

  return (
    <div className={`${gioca ? 'fixed z-50' : 'absolute z-10'} inset-0 bg-[#151922] text-white`} role="region" aria-label="Vista 3D">
      <div ref={contenitore} className="absolute inset-0 touch-none" />
      {gioca && <Passeggiata comandi={comandi} punti={punti} aggancia={aggancia} ricomincia={parti} esci={smetti} />}

      {/* in alto, nella parte libera: inquadrature, cosa mostrare, salva immagine */}
      <div className={`pointer-events-none absolute top-2 left-2 flex-col items-start gap-2 ${gioca ? 'hidden' : 'flex'}`} style={{ right: lib.destra + 8 }}>
        <div className="pointer-events-auto flex max-w-full gap-1 overflow-x-auto rounded-full bg-[#151922]/70 p-1 lg:flex-wrap lg:rounded-3xl ring-1 ring-white/12 backdrop-blur-xl [scrollbar-width:none]">
          <Scelta attivo={inq === 'pubblico'} onClick={() => inquadra('pubblico')}>
            <Eye className="size-4" /> Dal pubblico
          </Scelta>
          <Scelta attivo={inq === 'alto'} onClick={() => inquadra('alto')}>
            Dall’alto
          </Scelta>
          <Scelta attivo={inq === 'lato'} onClick={() => inquadra('lato')}>
            Di lato
          </Scelta>
          <Scelta attivo={false} onClick={parti}>
            <Footprints className="size-4" /> Cammina
          </Scelta>
          <span className="mx-1 my-1.5 w-px shrink-0 bg-white/20" />
          <Scelta attivo={opz.fasci} onClick={() => setOpz({ ...opz, fasci: !opz.fasci })}>
            <Lightbulb className="size-4" /> Fasci
          </Scelta>
          <Scelta attivo={opz.sigle} onClick={() => setOpz({ ...opz, sigle: !opz.sigle })}>
            <Tag className="size-4" /> Sigle
          </Scelta>
          <Scelta attivo={opz.pezzi} onClick={() => setOpz({ ...opz, pezzi: !opz.pezzi })}>
            <Ruler className="size-4" /> Pezzi
          </Scelta>
          <Scelta attivo={opz.muri} onClick={() => setOpz({ ...opz, muri: !opz.muri })}>
            Muri pieni
          </Scelta>
          <span className="mx-1 my-1.5 w-px shrink-0 bg-white/20" />
          <Scelta attivo={false} onClick={() => void salva()}>
            <Camera className="size-4" /> Salva immagine
          </Scelta>
        </div>
        {avviso && (
          <p role="status" className="self-center rounded-full bg-[#facc15] px-3.5 py-1.5 text-[14px] font-semibold whitespace-nowrap text-[#151922] shadow-lg">
            {avviso}
          </p>
        )}
      </div>

      {/* in basso, nella parte libera: bussola, strumento in uso o legenda */}
      <div className={`pointer-events-none absolute left-0 flex-col gap-2 ${gioca ? 'hidden' : 'flex'}`} style={{ right: lib.destra, bottom: lib.basso }}>
        <div className="flex items-center justify-end gap-2 px-2">
          {[
            { f: 1.3, nome: 'Allontana', icona: <Minus className="size-5" /> },
            { f: 1 / 1.3, nome: 'Avvicina', icona: <Plus className="size-5" /> },
          ].map((b) => (
            <button key={b.nome} type="button" aria-label={b.nome} title={b.nome} onClick={() => motore.current?.zoom(b.f)} className="pointer-events-auto hidden size-11 items-center justify-center rounded-full bg-[#151922]/75 ring-1 ring-white/15 backdrop-blur lg:flex">
              {b.icona}
            </button>
          ))}
          {/* la freccia segna l’alto della pianta; un tocco rimette la pianta dritta */}
          <button
            type="button"
            onClick={() => motore.current?.nord()}
            aria-label="Rimetti la pianta dritta"
            title="Rimetti la pianta dritta"
            className="pointer-events-auto flex size-11 items-center justify-center rounded-full bg-[#151922]/75 ring-1 ring-white/15 backdrop-blur active:bg-white/15"
          >
            <span ref={bussola} className="flex">
              <Navigation2 className="size-5 fill-[#f87171] text-[#f87171]" />
            </span>
          </button>
        </div>
        {strumento ? (
          <div className="pointer-events-auto mx-2 mb-2 flex items-center gap-2 rounded-2xl bg-[#facc15] px-3 py-2 text-[14px] font-semibold text-[#151922] shadow-lg">
            <p className="min-w-0 flex-1">
              {strumento.tipo === 'traverso'
                ? strumento.primo
                  ? conMouse('Tocca il secondo punto, su un altro lato: diventa un cubo a T')
                  : `Traverso su ${inTraverso?.tipo === 'struttura' ? inTraverso.nome : 'la struttura'}: ${conMouse('tocca')} il primo punto sull’americana`
                : strumento.sola
                  ? `${conMouse('Tocca')} l’americana dove va ${strumento.sigla}, o un punto a terra per metterla da sola`
                  : `${conMouse('Tocca')} l’americana dove va ${strumento.sigla}`}
            </p>
            <button type="button" onClick={() => props.fine?.()} className="h-11 shrink-0 rounded-full bg-[#151922] px-4 text-white">
              Fine
            </button>
          </div>
        ) : (
          <div className="relative pt-4">
            {/* sfumatura fino al bordo dello schermo, anche sotto la colonna dei pannelli */}
            <div aria-hidden className="absolute inset-y-0 left-0 -z-10 w-screen bg-gradient-to-t from-[#151922]/90 to-transparent" />
            {usate.length > 0 && (
              <div className="pointer-events-auto flex gap-2 overflow-x-auto px-3 [scrollbar-width:none] lg:flex-wrap lg:gap-1.5" aria-label="Legenda">
                {usate.map((v) => (
                  <span key={v.id} title={v.nome} className="flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-2 py-1 text-nota font-semibold text-[#151922]">
                    <IconaVoce voce={v} dim={20} />
                    {v.sigla}
                    <span className={usate.length > 8 ? 'lg:hidden' : undefined}>· {v.nome}</span>
                  </span>
                ))}
              </div>
            )}
            <p className="px-3 py-2 text-center text-mini text-white/80">
              {conMouse(props.modificabile ? 'Tocca per scegliere · trascina quello scelto per spostarlo · ' : 'Tocca per scegliere · ')}
              {colMouse ? 'trascina: sposta la vista · tasto destro: gira · rotella: avvicina' : 'un dito sposta · due dita: allarga, gira, scorri su o giù per inclinare · doppio tocco avvicina'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
