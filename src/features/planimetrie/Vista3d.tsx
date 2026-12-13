import { Camera, Eye, Lightbulb, Tag, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import {
  AdditiveBlending,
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
  LineBasicMaterial,
  LineSegments,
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
  type Material,
  type Object3D,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { appesiA, giunti, lati, latiStruttura, moduli, puntoSostegno, SOPRA_QUOTA } from './allestimento'
import { APERTURE, DAVANZALE, distanza, eOggetto, puntiLato, puntoLato, riquadroDocumento, trovaVoce, ZONE, type Apparecchio, type Documento, type Oggetto, type Punto, type Simbolo, type Voce } from './modello'
import { IconaVoce } from './Simboli'

/**
 * Vista 3D della planimetria (three.js, caricato solo quando serve).
 * Pianta (x, y) in metri → scena (x, altezza, y); la rotazione in pianta
 * (gradi, senso orario con la y in basso) diventa rotation.y = -θ.
 * Si disegna solo mentre la vista si muove (dito, inerzia, passaggi
 * animati): da ferma niente animazione continua, sul telefono non scalda.
 */

type Opzioni = { fasci: boolean; sigle: boolean; muri: boolean }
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

type Costruita = { radice: Group; fasci: Group; sigle: Group; muri: MeshStandardMaterial[] }

function costruisci(doc: Documento): Costruita {
  const radice = new Group()
  const fasci = new Group()
  const sigle = new Group()
  radice.add(fasci, sigle)

  const scatola = new BoxGeometry(1, 1, 1)
  const geo = {
    box: scatola,
    cil: new CylinderGeometry(0.5, 0.5, 1, 18),
    sfera: new SphereGeometry(0.5, 18, 12),
    spigoli: new EdgesGeometry(scatola),
    cono: new ConeGeometry(0.5, 1, 24, 1, true),
  }
  const materiali = new Map<string, Material>()
  const mat = (colore: string, o: { metallo?: number; ruvido?: number } = {}) => {
    const k = `s${colore}${o.metallo ?? 0}${o.ruvido ?? 0.6}`
    let m = materiali.get(k)
    if (!m) {
      m = new MeshStandardMaterial({ color: colore, metalness: o.metallo ?? 0.1, roughness: o.ruvido ?? 0.6 })
      materiali.set(k, m)
    }
    return m
  }
  const piatto = (colore: string) => {
    let m = materiali.get(`b${colore}`)
    if (!m) {
      m = new MeshBasicMaterial({ color: colore })
      materiali.set(`b${colore}`, m)
    }
    return m
  }
  const tratto = (colore: string) => {
    let m = materiali.get(`l${colore}`)
    if (!m) {
      m = new LineBasicMaterial({ color: colore })
      materiali.set(`l${colore}`, m)
    }
    return m
  }
  const scuro = mat('#2a2f38')
  const metallo = mat('#cfd5dd', { metallo: 0.6, ruvido: 0.35 })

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

  // ----- pavimento e griglia -----
  const r = riquadroDocumento(doc, false) ?? { minX: 0, minY: 0, maxX: 20, maxY: 14 }
  const cx = (r.minX + r.maxX) / 2
  const cz = (r.minY + r.maxY) / 2
  const lato = Math.ceil(Math.max(r.maxX - r.minX, r.maxY - r.minY, 10)) + 10
  cubo(radice, mat(PAVIMENTO, { ruvido: 0.95 }), lato, 0.02, lato, cx, -0.011, cz)
  const griglia = new GridHelper(lato, lato, '#3a4352', '#303744')
  griglia.position.set(cx, 0.001, cz)
  radice.add(griglia)

  // ----- zone sul pavimento -----
  for (const e of doc.elementi) {
    if (e.tipo !== 'zona' || e.punti.length < 3) continue
    const forma = new Shape(e.punti.map((p) => new Vector3(p.x, p.y, 0)) as never)
    const m = new MeshBasicMaterial({ color: ZONE[e.genere].colore, transparent: true, opacity: 0.28, side: DoubleSide, depthWrite: false })
    const me = new Mesh(new ShapeGeometry(forma), m)
    me.rotation.x = Math.PI / 2
    me.position.y = 0.004
    radice.add(me)
  }

  // ----- muri, con i vani di porte e finestre -----
  const muro = new MeshStandardMaterial({ color: '#b9c2cf', roughness: 0.85, transparent: true, opacity: 0.28, depthWrite: false })
  const aperture = doc.elementi.filter((e): e is Oggetto => eOggetto(e) && APERTURE.has(e.tipo))
  for (const e of doc.elementi) {
    if (e.tipo !== 'parete' || e.punti.length < 2) continue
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
      const pezzo = (t0: number, t1: number, h0: number, h1: number) => {
        if (t1 - t0 < 1e-3 || h1 - h0 < 1e-3) return
        const me = cubo(radice, muro, t1 - t0, h1 - h0, sp, a.x + (ux * (t0 + t1)) / 2, (h0 + h1) / 2, a.y + (uy * (t0 + t1)) / 2)
        me.rotation.y = -ang
      }
      let t = 0
      for (const v of vani) {
        if (v.t0 > t) pezzo(t, v.t0, 0, H)
        const da = Math.max(t, v.t0)
        pezzo(da, v.t1, 0, v.h0)
        pezzo(da, v.t1, v.h1, H)
        t = Math.max(t, v.t1)
      }
      pezzo(t, L, 0, H)
    }
    // angoli pieni dove due lati si incontrano
    const n = e.punti.length
    for (let i = 0; i < n; i++) {
      if (!e.chiusa && (i === 0 || i === n - 1)) continue
      const p = e.punti[i]
      const me = new Mesh(geo.cil, muro)
      me.scale.set(sp, H, sp)
      me.position.set(p.x, H / 2, p.y)
      radice.add(me)
    }
  }

  // ----- oggetti dell'ambiente -----
  for (const e of doc.elementi) {
    if (!eOggetto(e) || APERTURE.has(e.tipo)) continue
    const g = new Group()
    g.position.set(e.x, 0, e.y)
    g.rotation.y = -e.rotazione * RAD
    radice.add(g)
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
  }

  // ----- strutture: americane, torri, torri elevatrici, motori -----
  const sigla = (testo: string, colore: string, x: number, y: number, z: number) => {
    const s = etichetta(testo, colore)
    s.position.set(x, y, z)
    sigle.add(s)
  }
  /** Tralicci a sezione quadrata lungo l'asse x locale, centrati nell'origine */
  const traliccio = (g: Object3D, L: number, s: number, colore: string) => {
    const h = (s / 2) * 0.9
    const d = Math.max(0.03, s * 0.16)
    for (const [y, z] of [
      [h, h],
      [h, -h],
      [-h, h],
      [-h, -h],
    ]) {
      const me = new Mesh(geo.cil, metallo)
      me.scale.set(d, L, d)
      me.rotation.z = Math.PI / 2
      me.position.set(0, y, z)
      g.add(me)
    }
    const pos: number[] = []
    const n = Math.max(1, Math.round(L / s))
    const passo = L / n
    for (let i = 0; i < n; i++) {
      const x0 = -L / 2 + i * passo
      const x1 = x0 + passo
      const alterna = i % 2 === 0 ? 1 : -1
      // quattro facce: sopra, sotto, davanti, dietro
      pos.push(x0, h, -h * alterna, x1, h, h * alterna)
      pos.push(x0, -h, -h * alterna, x1, -h, h * alterna)
      pos.push(x0, -h * alterna, h, x1, h * alterna, h)
      pos.push(x0, -h * alterna, -h, x1, h * alterna, -h)
    }
    const bg = new BufferGeometry()
    bg.setAttribute('position', new Float32BufferAttribute(pos, 3))
    g.add(new LineSegments(bg, tratto(colore)))
  }
  const grigioCubo = mat('#9aa3af', { metallo: 0.5, ruvido: 0.4 })
  const grigioBase = mat('#4b5563', { metallo: 0.3 })
  for (const e of doc.elementi) {
    if (e.tipo !== 'struttura' || !e.lati.length) continue
    const voce = trovaVoce(doc, e.voce)
    const colore = voce?.colore ?? GRIGIO
    const s = voce?.larghezza ?? 0.29
    const y = e.quota + s / 2
    let lungo: { m: Punto; l: number } | null = null
    for (const l of latiStruttura(e)) {
      if (l.lunghezza < 1e-3) continue
      // un lato curvo si fa a tratti diritti lungo l'arco
      const punti = puntiLato(l.a, l.b, l.curva)
      for (let k = 0; k < punti.length - 1; k++) {
        const a = punti[k]
        const b = punti[k + 1]
        const L = distanza(a, b)
        if (L < 1e-3) continue
        const g = new Group()
        g.position.set((a.x + b.x) / 2, y, (a.y + b.y) / 2)
        g.rotation.y = -Math.atan2(b.y - a.y, b.x - a.x)
        traliccio(g, L, s, colore)
        radice.add(g)
      }
      if (!lungo || l.lunghezza > lungo.l) lungo = { m: puntoLato(l.a, l.b, l.curva, 0.5), l: l.lunghezza }
    }
    // cubi e angoli sui nodi
    giunti(e, voce, doc.voci).forEach((gi, i) => {
      if (gi) cubo(radice, grigioCubo, s * 1.06, s * 1.06, s * 1.06, e.nodi[i].x, y, e.nodi[i].y)
    })
    // sostegni
    for (const x of e.sostegni) {
      const t = trovaVoce(doc, x.voce)
      if (!t) continue
      const p = puntoSostegno(e, x)
      const ct = t.colore
      let alto = e.quota + s + 0.35
      if (t.simbolo === 'torre') {
        const st = t.larghezza || s
        const H = e.quota + SOPRA_QUOTA
        const g = new Group()
        g.position.set(p.x, H / 2, p.y)
        g.rotation.z = Math.PI / 2
        traliccio(g, H, st, ct)
        radice.add(g)
        cubo(radice, grigioBase, 0.8, 0.03, 0.8, p.x, 0.015, p.y)
        // sleeve block attorno alla torre, all'altezza dell'americana; top section in cima
        cubo(radice, mat(ct, { metallo: 0.3 }), st * 1.35, s * 1.15, st * 1.35, p.x, y, p.y)
        cubo(radice, grigioCubo, st * 1.08, 0.12, st * 1.08, p.x, H + 0.06, p.y)
        alto = H + 0.45
      } else if (t.simbolo === 'elevatrice') {
        const lx = Math.max(0.5, t.larghezza)
        const lz = Math.max(0.5, t.profondita)
        cubo(radice, grigioBase, 0.45, 0.35, 0.45, p.x, 0.32, p.y)
        cubo(radice, mat(ct), lx, 0.07, 0.1, p.x, 0.12, p.y)
        cubo(radice, mat(ct), 0.1, 0.07, lz, p.x, 0.12, p.y)
        for (const [dx, dz] of [[lx / 2, 0], [-lx / 2, 0], [0, lz / 2], [0, -lz / 2]]) cubo(radice, scuro, 0.14, 0.04, 0.14, p.x + dx, 0.02, p.y + dz)
        if (e.quota > 0.5) cubo(radice, metallo, 0.16, e.quota - 0.5, 0.16, p.x, 0.5 + (e.quota - 0.5) / 2, p.y)
        cubo(radice, mat(ct, { metallo: 0.3 }), 0.45, 0.05, 0.45, p.x, e.quota - 0.025, p.y)
        alto = e.quota + s + 0.55
      } else {
        // motore a catena: corpo sopra l'americana, catena verso l'alto
        const sopra = e.quota + s
        cubo(radice, mat(ct, { metallo: 0.3 }), 0.3, 0.42, 0.3, p.x, sopra + 0.32, p.y)
        cubo(radice, scuro, 0.06, 0.1, 0.06, p.x, sopra + 0.06, p.y)
        cubo(radice, metallo, 0.025, 1.4, 0.025, p.x, sopra + 0.53 + 0.7, p.y)
        alto = sopra + 0.8
      }
      sigla(`${t.sigla}.${x.numero}`, ct, p.x, alto, p.y)
    }
    if (lungo) sigla(e.nome || voce?.sigla || 'Struttura', colore, lungo.m.x, e.quota + s + 0.35, lungo.m.y)
  }

  // ----- apparecchi -----
  // i fasci si fermano sul primo muro che incontrano (in pianta)
  const latiMuri: [Punto, Punto, number][] = doc.elementi.flatMap((e) => (e.tipo === 'parete' ? lati(e.punti, e.chiusa).map(([a, b]): [Punto, Punto, number] => [a, b, e.altezza]) : []))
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
  const appesi = new Set<string>()
  for (const e of doc.elementi) if (e.tipo === 'struttura') for (const a of appesiA(doc, e)) appesi.add(a.id)

  for (const e of doc.elementi) {
    if (e.tipo !== 'apparecchio') continue
    const voce = trovaVoce(doc, e.voce)
    const simbolo: Simbolo = voce?.simbolo ?? 'generico'
    const colore = voce?.colore ?? GRIGIO
    const appeso = appesi.has(e.id)
    const g = new Group()
    g.position.set(e.x, e.quota, e.y)
    g.rotation.y = -e.rotazione * RAD
    radice.add(g)
    const corpo = new Group()
    g.add(corpo)
    // le luci appese stanno a testa in giù (il fronte resta lo stesso)
    const capovolta = appeso && LUCI.has(simbolo)
    if (capovolta) {
      corpo.rotation.z = Math.PI
      corpo.position.y = e.alto
    }
    const altezzaTotale = forma(corpo, simbolo, e, voce, colore)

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
      const f = new Group()
      f.position.copy(g.position)
      f.rotation.copy(g.rotation)
      const perno = new Group()
      perno.position.set(0, yLente, 0)
      perno.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), dir)
      const cono = new Mesh(geo.cono, new MeshBasicMaterial({ color: colore, transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }))
      const raggio = Math.max(0.05, L * Math.tan(apertura * RAD))
      cono.scale.set(raggio * 2, L, raggio * 2)
      cono.position.y = -L / 2
      perno.add(cono)
      f.add(perno)
      fasci.add(f)
    }

    if (voce) {
      const testo = `${voce.sigla}.${e.numero}`
      const y = appeso ? e.quota + e.alto - altezzaTotale - 0.3 : e.quota + altezzaTotale + 0.3
      sigla(testo, colore, e.x, Math.max(0.25, y), e.y)
    }
  }

  return { radice, fasci, sigle, muri: [muro] }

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

type Motore = {
  inquadra: (q: Inquadratura) => void
  opzioni: (o: Opzioni) => void
  immagine: () => Promise<Blob | null>
  distruggi: () => void
}

function creaMotore(nodo: HTMLElement, doc: Documento, mossa: () => void): Motore {
  const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(nodo.clientWidth, nodo.clientHeight)
  renderer.domElement.style.display = 'block'
  nodo.append(renderer.domElement)

  const scena = new Scene()
  scena.background = new Color(SFONDO)
  scena.add(new HemisphereLight('#ffffff', '#3b4252', 2.2))
  const sole = new DirectionalLight('#ffffff', 1.6)
  sole.position.set(-0.6, 1, 0.8)
  scena.add(sole)

  const costruita = costruisci(doc)
  scena.add(costruita.radice)

  const camera = new PerspectiveCamera(50, nodo.clientWidth / Math.max(1, nodo.clientHeight), 0.1, 3000)
  const comandi = new OrbitControls(camera, renderer.domElement)
  comandi.maxPolarAngle = Math.PI / 2 - 0.02
  comandi.screenSpacePanning = true
  // come su iOS: il movimento continua un attimo dopo che si stacca il dito e
  // rallenta piano; il pizzico avvicina verso il punto tra le dita
  comandi.enableDamping = true
  comandi.dampingFactor = 0.075
  comandi.rotateSpeed = 0.75
  comandi.panSpeed = 0.9
  comandi.zoomSpeed = 1.15
  comandi.zoomToCursor = true

  // ----- disegno a richiesta -----
  // Un solo ciclo requestAnimationFrame, acceso solo mentre qualcosa si muove
  // (dito, inerzia, passaggio animato) e spento appena la vista è ferma.
  let rinfresco = 0
  let dita = false
  let volo: { da: Vector3; a: Vector3; daT: Vector3; aT: Vector3; inizio: number; durata: number } | null = null
  const disegna = () => renderer.render(scena, camera)
  const giro = (ora: number) => {
    // rinfresco resta acceso per tutto il giro: il 'change' lanciato da
    // update() non deve chiedere un secondo ciclo in parallelo
    let ancora = dita
    if (volo) {
      const t = Math.min(1, (ora - volo.inizio) / volo.durata)
      // partenza e arrivo morbidi (ease in-out), come le animazioni di sistema
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
      camera.position.lerpVectors(volo.da, volo.a, e)
      comandi.target.lerpVectors(volo.daT, volo.aT, e)
      if (t >= 1) volo = null
      else ancora = true
    }
    if (comandi.update()) ancora = true
    disegna()
    rinfresco = ancora ? requestAnimationFrame(giro) : 0
  }
  const chiedi = () => {
    if (!rinfresco) rinfresco = requestAnimationFrame(giro)
  }
  comandi.addEventListener('change', chiedi)
  // spostata a mano: nessuna delle inquadrature pronte è più quella giusta
  comandi.addEventListener('change', () => dita && mossa())
  comandi.addEventListener('start', () => {
    dita = true
    volo = null // toccando si prende il controllo, anche a metà di un passaggio
    chiedi()
  })
  comandi.addEventListener('end', () => {
    dita = false
    chiedi() // l'inerzia finisce da sola
  })

  const vola = (posizione: Vector3, bersaglio: Vector3, durata = 650) => {
    const d = posizione.distanceTo(bersaglio)
    camera.near = Math.max(0.05, Math.min(camera.near, d / 500))
    camera.far = Math.max(camera.far, d * 10 + 200)
    camera.updateProjectionMatrix()
    volo = { da: camera.position.clone(), a: posizione, daT: comandi.target.clone(), aT: bersaglio, inizio: performance.now(), durata }
    chiedi()
  }

  const ro = new ResizeObserver(() => {
    const l = nodo.clientWidth
    const h = nodo.clientHeight
    if (!l || !h) return
    renderer.setSize(l, h)
    camera.aspect = l / h
    camera.updateProjectionMatrix()
    chiedi()
  })
  ro.observe(nodo)

  const r = riquadroDocumento(doc, false) ?? { minX: 0, minY: 0, maxX: 20, maxY: 14 }
  const inquadra = (q: Inquadratura, animata = true) => {
    const cx = (r.minX + r.maxX) / 2
    const cz = (r.minY + r.maxY) / 2
    const dim = Math.max(r.maxX - r.minX, r.maxY - r.minY, 8)
    const dist = (dim * 0.62) / (Math.tan(25 * RAD) * Math.min(camera.aspect, 1.3))
    const dir = q === 'pubblico' ? new Vector3(0, 0.42, 1) : q === 'lato' ? new Vector3(1, 0.32, 0) : new Vector3(0, 1, 0.02)
    dir.normalize().multiplyScalar(dist)
    const bersaglio = new Vector3(cx, q === 'alto' ? 0 : 1.8, cz)
    const posizione = bersaglio.clone().add(dir)
    comandi.minDistance = 0.8
    comandi.maxDistance = dist * 3
    camera.near = Math.max(0.05, dist / 500)
    camera.far = dist * 10 + 200
    camera.updateProjectionMatrix()
    if (animata) return vola(posizione, bersaglio)
    comandi.target.copy(bersaglio)
    camera.position.copy(posizione)
    comandi.update()
    chiedi()
  }
  inquadra('pubblico', false)

  // ----- doppio tocco: avvicina al punto toccato; sul vuoto torna all'inquadratura -----
  const raggio = new Raycaster()
  const pavimento = new Plane(new Vector3(0, 1, 0), 0)
  let tocco: { x: number; y: number; t: number } | null = null
  let ultimo: { x: number; y: number; t: number } | null = null
  const giu = (e: PointerEvent) => {
    tocco = e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now() } : null
  }
  const su = (e: PointerEvent) => {
    const t0 = tocco
    tocco = null
    if (!t0 || !e.isPrimary) return
    const ora = performance.now()
    // solo tocchi brevi e fermi: un trascinamento non conta
    if (ora - t0.t > 280 || Math.hypot(e.clientX - t0.x, e.clientY - t0.y) > 10) {
      ultimo = null
      return
    }
    if (ultimo && ora - ultimo.t < 320 && Math.hypot(e.clientX - ultimo.x, e.clientY - ultimo.y) < 32) {
      ultimo = null
      avvicina(e.clientX, e.clientY)
    } else ultimo = { x: e.clientX, y: e.clientY, t: ora }
  }
  const avvicina = (cx: number, cy: number) => {
    const b = renderer.domElement.getBoundingClientRect()
    raggio.setFromCamera(new Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), camera)
    const colpito = raggio
      .intersectObject(costruita.radice, true)
      .find((h) => h.object.visible && !(h.object instanceof Sprite) && !(h.object instanceof LineSegments) && !dentro(h.object, costruita.fasci))
    const punto = colpito?.point ?? raggio.ray.intersectPlane(pavimento, new Vector3())
    mossa()
    if (!punto) return inquadra('pubblico')
    // a metà strada, mantenendo l'angolo di vista
    const verso = camera.position.clone().sub(comandi.target)
    const d = Math.max(comandi.minDistance * 2, verso.length() * 0.5)
    vola(punto.clone().add(verso.setLength(d)), punto.clone(), 520)
  }
  renderer.domElement.addEventListener('pointerdown', giu)
  renderer.domElement.addEventListener('pointerup', su)

  return {
    inquadra,
    opzioni(o) {
      costruita.fasci.visible = o.fasci
      costruita.sigle.visible = o.sigle
      for (const m of costruita.muri) {
        m.transparent = !o.muri
        m.opacity = o.muri ? 1 : 0.28
        m.depthWrite = o.muri
        m.needsUpdate = true
      }
      chiedi()
    },
    immagine() {
      disegna()
      return new Promise((ok) => renderer.domElement.toBlob(ok, 'image/png'))
    },
    distruggi() {
      cancelAnimationFrame(rinfresco)
      renderer.domElement.removeEventListener('pointerdown', giu)
      renderer.domElement.removeEventListener('pointerup', su)
      ro.disconnect()
      comandi.dispose()
      const fatti = new Set<object>()
      const libera = (x: { dispose: () => void } | null | undefined) => {
        if (!x || fatti.has(x)) return
        fatti.add(x)
        x.dispose()
      }
      scena.traverse((o) => {
        const m = o as Partial<Mesh>
        libera(m.geometry)
        for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
          libera((mat as SpriteMaterial).map)
          libera(mat)
        }
      })
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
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
      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold ${attivo ? 'bg-white text-[#151922]' : 'bg-white/10 text-white'}`}
    >
      {children}
    </button>
  )
}

export default function Vista3d({ doc, nome, chiudi }: { doc: Documento; nome: string; chiudi: () => void }) {
  const contenitore = useRef<HTMLDivElement>(null)
  const motore = useRef<Motore | null>(null)
  const [supportata] = useState(webglDisponibile)
  const [opz, setOpz] = useState<Opzioni>({ fasci: true, sigle: true, muri: false })
  const [inq, setInq] = useState<Inquadratura | null>('pubblico')

  useEffect(() => {
    const nodo = contenitore.current
    if (!nodo || !supportata) return
    let m: Motore
    try {
      m = creaMotore(nodo, doc, () => setInq(null))
    } catch {
      toast.error('La vista 3D non si apre su questo dispositivo')
      chiudi()
      return
    }
    motore.current = m
    return () => {
      m.distruggi()
      motore.current = null
    }
  }, [doc, supportata, chiudi])

  useEffect(() => {
    motore.current?.opzioni(opz)
  }, [opz])

  useEffect(() => {
    const tasto = (e: KeyboardEvent) => {
      if (e.key === 'Escape') chiudi()
    }
    window.addEventListener('keydown', tasto)
    return () => window.removeEventListener('keydown', tasto)
  }, [chiudi])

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

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#151922] text-white" role="dialog" aria-label="Vista 3D">
      <div className="pt-safe z-10 bg-[#151922]/90">
        <div className="flex items-center gap-1 px-1.5 py-1.5">
          <button type="button" onClick={chiudi} aria-label="Chiudi la vista 3D" className="flex size-11 shrink-0 items-center justify-center rounded-full active:bg-white/10">
            <X className="size-6" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] leading-tight font-semibold">Vista 3D</p>
            <p className="truncate text-[12px] text-white/60">{nome}</p>
          </div>
          {supportata && (
            <button type="button" onClick={() => void salva()} className="flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold active:bg-white/10">
              <Camera className="size-5" /> Salva immagine
            </button>
          )}
        </div>
        {supportata && (
          <div className="flex gap-1.5 overflow-x-auto px-3 pb-2">
            <Scelta attivo={inq === 'pubblico'} onClick={() => inquadra('pubblico')}>
              <Eye className="size-4" /> Dal pubblico
            </Scelta>
            <Scelta attivo={inq === 'alto'} onClick={() => inquadra('alto')}>
              Dall’alto
            </Scelta>
            <Scelta attivo={inq === 'lato'} onClick={() => inquadra('lato')}>
              Di lato
            </Scelta>
            <span className="mx-1 w-px shrink-0 bg-white/20" />
            <Scelta attivo={opz.fasci} onClick={() => setOpz({ ...opz, fasci: !opz.fasci })}>
              <Lightbulb className="size-4" /> Fasci
            </Scelta>
            <Scelta attivo={opz.sigle} onClick={() => setOpz({ ...opz, sigle: !opz.sigle })}>
              <Tag className="size-4" /> Sigle
            </Scelta>
            <Scelta attivo={opz.muri} onClick={() => setOpz({ ...opz, muri: !opz.muri })}>
              Muri pieni
            </Scelta>
          </div>
        )}
      </div>

      {supportata ? (
        <div ref={contenitore} className="relative min-h-0 flex-1 touch-none" />
      ) : (
        <div className="flex flex-1 items-center justify-center p-8 text-center text-white/80">
          Questo dispositivo o browser non supporta la grafica 3D (WebGL 2). La pianta e i file PDF restano disponibili.
        </div>
      )}

      <div className="pb-safe bg-[#151922]/90">
        {usate.length > 0 && (
          <div className="flex gap-3 overflow-x-auto px-3 pt-2" aria-label="Legenda">
            {usate.map((v) => (
              <span key={v.id} className="flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-2 py-1 text-[12px] font-semibold text-[#151922]">
                <IconaVoce voce={v} dim={20} />
                {v.sigla} · {v.nome}
              </span>
            ))}
          </div>
        )}
        <p className="px-3 py-2 text-center text-[11px] text-white/55">Un dito ruota · due dita avvicinano e spostano · doppio tocco per andare lì</p>
      </div>
    </div>
  )
}
