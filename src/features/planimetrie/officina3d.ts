import { ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Material, type Object3D } from 'three'

/** Gli attrezzi per costruire le forme 3D degli oggetti. Misure in metri. */

export type Opz = { metallo?: number; ruvido?: number; opaco?: number }
export type Base = { geo: { box: BufferGeometry; cil: BufferGeometry; asta: BufferGeometry; sfera: BufferGeometry }; mat: (colore: string, o?: Opz) => Material }
export type P3 = [number, number, number]

/** Attrezzi per costruire dentro un gruppo */
export function officina(base: Base, g: Object3D) {
  const { geo, mat } = base
  const metti = (forma: BufferGeometry, m: Material, s: P3, p: P3, giro = 0) => {
    const me = new Mesh(forma, m)
    me.scale.set(...s)
    me.position.set(...p)
    me.rotation.y = giro
    g.add(me)
    return me
  }
  return {
    base,
    g,
    mat,
    /** scatola: larga, alta, profonda; centro x, z e base a y */
    box: (m: Material, l: number, h: number, p: number, x = 0, y = 0, z = 0, giro = 0) => metti(geo.box, m, [l, h, p], [x, y + h / 2, z], giro),
    /** cilindro in piedi, base a y */
    cil: (m: Material, d: number, h: number, x = 0, y = 0, z = 0, d2 = d) => metti(geo.cil, m, [d, h, d2], [x, y + h / 2, z]),
    palla: (m: Material, l: number, h: number, p: number, x = 0, y = 0, z = 0) => metti(geo.sfera, m, [l, h, p], [x, y, z]),
    /** palla con pochi triangoli, per le cose ripetute centinaia di volte */
    pallina: (m: Material, l: number, h: number, p: number, x = 0, y = 0, z = 0) => metti(new SphereGeometry(0.5, 10, 6), m, [l, h, p], [x, y, z]),
    /** ruota con l'asse lungo x */
    ruota: (m: Material, d: number, largo: number, x: number, z: number) => {
      metti(geo.cil, m, [d, largo, d], [x, d / 2, z]).rotation.z = Math.PI / 2
    },
    /** tubo da a a b */
    tubo: (m: Material, d: number, a: P3, b: P3) => {
      const va = new Vector3(...a)
      const v = new Vector3(...b).sub(va)
      const me = metti(geo.asta, m, [d, v.length(), d], [a[0] + v.x / 2, a[1] + v.y / 2, a[2] + v.z / 2])
      me.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), v.normalize()))
    },
    /** profilo disegnato di fianco (z, y) e tirato in larghezza */
    profilo: (m: Material, punti: [number, number][], largo: number, x = 0, y = 0, z = 0) => {
      const forma = new ExtrudeGeometry(new Shape(punti.map(([a, b]) => new Vector3(a, b, 0)) as never), { depth: largo, bevelEnabled: false })
      // da (z, y, fuori) a (x, y, z)
      forma.rotateY(-Math.PI / 2)
      return metti(forma, m, [1, 1, 1], [x + largo / 2, y, z])
    },
    /** sagoma disegnata di fronte (x, y) e tirata in profondità, da z in avanti */
    sagoma: (m: Material, punti: [number, number][], spesso: number, z = 0) =>
      metti(new ExtrudeGeometry(new Shape(punti.map(([a, b]) => new Vector3(a, b, 0)) as never), { depth: spesso, bevelEnabled: false }), m, [1, 1, 1], [0, 0, z]),
    /** tronco di cono, base a y: largo «sopra» in cima e «sotto» in fondo */
    tronco: (m: Material, sopra: number, sotto: number, h: number, x = 0, y = 0, z = 0) => metti(new CylinderGeometry(sopra / 2, sotto / 2, h, 20), m, [1, 1, 1], [x, y + h / 2, z]),
    /** cerchio con l'asse lungo x (la ruota di una carrozzina), centro in p */
    anello: (m: Material, d: number, filo: number, p: P3) => metti(new TorusGeometry(d / 2 - filo / 2, filo / 2, 8, 28), m, [1, 1, 1], p, Math.PI / 2),
    /** cono o piramide: lati = 4 per il tetto di un gazebo */
    cono: (m: Material, l: number, h: number, p: number, y: number, lati = 24, sopra = 0) => {
      const forma = lati === 4 ? new CylinderGeometry(sopra, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4) : new ConeGeometry(0.5, 1, lati)
      return metti(forma, m, [l, h, p], [0, y + h / 2, 0])
    },
  }
}
export type Officina = ReturnType<typeof officina>

/** Officina in un gruppo spostato e girato (radianti), per i pezzi inclinati */
export function dentro(k: Officina, p: P3, giro: P3 = [0, 0, 0]): Officina {
  const s = new Group()
  s.position.set(...p)
  s.rotation.set(...giro)
  k.g.add(s)
  return officina(k.base, s)
}
