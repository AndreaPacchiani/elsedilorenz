import { cambiaVoce, conSostegni, corda, ePiatta, eRing, giraNelloSpazio, giunti, ingombri, latiStruttura, trasforma, trattiStruttura, type MappaLati } from './allestimento'
import { orientato, type LatoMondo } from './americane/asse'
import { lunghezzaPezzo, serieDi } from './americane/catalogo'
import { conAltezze, conBase, profilo } from './americane/quote'
import { accordaSezioni, pendenza } from './americane/sezioni'
import { serieIntera, usaSenza } from './americane/tipo'
import { gradiTra, inPianta, lungo, meno, per, piu, scalare, SU, vettoriale, type V3 } from './americane/spazio'
import { formatta, type Documento, type Lato, type Nodo, type Punto, type Struttura, type Voce } from './modello'
import { aSquadra, conMontanti, monta, montabile, rimontaTipo, type Montata } from './montaggio'

/**
 * Quello che una struttura può fare in altezza: punti più alti e più bassi,
 * pendenze, archi. Niente React: solo conti. I pezzi restano quelli veri e
 * passano sempre dal montaggio.
 */

const trova = (voci: Voce[], id: string) => voci.find((v) => v.id === id) ?? null
const uguale: MappaLati = (lato, t) => ({ lato, t })
const metri = (n: number) => `${formatta(Math.round(Math.round(n * 1e4) / 100) / 100)} m`
const tondo = (g: number) => `${formatta(Math.round(g * 10) / 10)}°`
const rad = (g: number) => (g * Math.PI) / 180

/** Dopo un cambio di forma: le sezioni seguono gli angoli nuovi e i lati riprendono i pezzi veri */
function rimetti(s: Struttura, voci: Voce[], ancora = 0): Montata {
  const x = accordaSezioni(s)
  return montabile(x, voci) ? monta(x, voci, { ancora }) : { struttura: x, mappa: uguale, chiude: true }
}

// ---------------------------------------------------------------------
// Altezze e pendenze
// ---------------------------------------------------------------------

/** Altezza da terra del fondo dell'americana su un punto */
export const altezzaNodo = (s: Struttura, voci: Voce[], n: number) => Math.round(profilo(s, trova(voci, s.voce)).nodo(n) * 1000) / 1000

/**
 * Alzando un capo l'americana s'inclina con gli stessi pezzi: in pianta si accorcia.
 * Vale se i punti alzati pendono tutti dalla stessa parte (un'americana sola, il lato
 * di un anello); se no restano dov'erano in pianta e cambiano le lunghezze.
 */
function stessiPezzi(prima: Struttura, dopo: Struttura, nodi: readonly number[]): Struttura {
  let passo: Punto | null = null
  for (const l of prima.lati) {
    if (nodi.includes(l.a) === nodi.includes(l.b)) continue
    const [f, m] = nodi.includes(l.a) ? [l.b, l.a] : [l.a, l.b]
    const di = (s: Struttura) => [s.nodi[m].x - s.nodi[f].x, s.nodi[m].y - s.nodi[f].y, (s.nodi[m].z ?? 0) - (s.nodi[f].z ?? 0)]
    const L = Math.hypot(...di(prima))
    const [x, y, z] = di(dopo)
    const piano = Math.hypot(x, y)
    if (l.curva || piano < 0.02 || Math.abs(z) > L * 0.97) return dopo
    const k = Math.sqrt(L * L - z * z) / piano - 1
    const p = { x: x * k, y: y * k }
    if (passo && Math.hypot(passo.x - p.x, passo.y - p.y) > 0.005) return dopo
    passo = p
  }
  return passo ? { ...dopo, nodi: dopo.nodi.map((q, n) => (nodi.includes(n) ? { ...q, x: q.x + passo.x, y: q.y + passo.y } : q)) } : dopo
}

/** Porta quei punti a quell'altezza; gli altri restano dove sono */
export function alzaNodi(s: Struttura, voci: Voce[], nodi: readonly number[], h: number): Montata {
  const voce = trova(voci, s.voce)
  const usati = [...new Set(s.lati.flatMap((l) => [l.a, l.b]))]
  const fermi = usati.filter((n) => !nodi.includes(n))
  // tutti insieme: sale o scende la struttura intera
  if (!fermi.length && ePiatta(s)) return { struttura: { ...s, quota: h }, mappa: uguale, chiude: true }
  const altezze = new Map(nodi.map((n) => [n, h]))
  let alzata: Struttura = conAltezze({ ...s, modello: null }, voce, altezze)
  // accorciandosi in pianta cambia la pendenza, e con lei di poco il fondo: si ripassa
  for (let giro = 0; giro < 4; giro++) alzata = conAltezze(stessiPezzi(s, alzata, nodi), voce, altezze)
  const q = s.nodi[nodi[0]]
  const lontano = (n: number) => Math.hypot(s.nodi[n].x - q.x, s.nodi[n].y - q.y, (s.nodi[n].z ?? 0) - (q.z ?? 0))
  return rimetti(alzata, voci, fermi.reduce((best, n) => (lontano(n) > lontano(best) ? n : best), fermi[0] ?? 0))
}

/**
 * I punti che salgono con quello quando se ne scrive l'altezza: in un anello a
 * squadra e in un portale i lati in piano restano in piano. Null = l'anello è
 * tutto in piano e un angolo da solo non sale (si storcerebbe): s'inclina da un lato.
 */
export function saleCon(s: Struttura, n: number): number[] | null {
  if (!(eRing(s) && aSquadra(s)) && !conMontanti(s)) return [n]
  const con = new Set([n])
  for (let prima = 0; prima < con.size; ) {
    prima = con.size
    for (const l of s.lati) {
      if (con.has(l.a) === con.has(l.b) || Math.abs((s.nodi[l.a].z ?? 0) - (s.nodi[l.b].z ?? 0)) > 1e-3) continue
      con.add(l.a).add(l.b)
    }
  }
  return s.lati.every((l) => con.has(l.a) && con.has(l.b)) ? null : [...con].sort((a, b) => a - b)
}

/** «punto 3», «punti 1 e 2» */
export const nomePunti = (nodi: readonly number[]) => (nodi.length === 1 ? `punto ${nodi[0] + 1}` : `punti ${nodi.slice(0, -1).map((n) => n + 1).join(', ')} e ${nodi[nodi.length - 1] + 1}`)

/** Tutta la struttura in piano, all'altezza del punto più basso */
export function inPianoTutta(s: Struttura, voci: Voce[]): Montata {
  const lati = s.lati.map((l): Lato => {
    const { piano: _, giro, ...r } = l
    const g = (Math.round((giro ?? 0) / 90) * 90) % 360
    return g ? { ...r, giro: g } : r
  })
  return rimetti({ ...s, nodi: s.nodi.map(({ x, y, giunto }): Nodo => (giunto ? { x, y, giunto } : { x, y })), lati, modello: null }, voci)
}

/**
 * Inclina tutta la struttura di «gradi», in salita verso «verso» (in pianta). Parte
 * da com'è in piano: scrivere 10° e poi 15° dà 15°, non 25. Null se i punti non
 * stanno tutti su un piano.
 */
export function conPendenza(s: Struttura, voci: Voce[], gradi: number, verso: Punto): Struttura | null {
  const voce = trova(voci, s.voce)
  const ora = pendenza(s)
  if (!ora) return null
  const asse = (v: V3): V3 => vettoriale(v, SU)
  const piana = ora.gradi > 0.001 ? giraNelloSpazio(s, voce, asse(ora.verso), -ora.gradi) : s
  if (Math.abs(gradi) < 0.001) return piana
  const l = Math.hypot(verso.x, verso.y) || 1
  return giraNelloSpazio(piana, voce, asse([verso.x / l, -verso.y / l, 0]), gradi)
}

// ---------------------------------------------------------------------
// Archi
// ---------------------------------------------------------------------

export type FormaArco = 'dritto' | 'piano' | 'alto' | 'basso' | 'inclinato'
export const FORME_ARCO: { valore: FormaArco; etichetta: string }[] = [
  { valore: 'dritto', etichetta: 'Dritto' },
  { valore: 'piano', etichetta: 'Curvo in piano' },
  { valore: 'alto', etichetta: 'Arco in alto' },
  { valore: 'basso', etichetta: 'Arco in basso' },
  { valore: 'inclinato', etichetta: 'Arco inclinato' },
]

const normale = (g: number) => ((((g + 180) % 360) + 360) % 360) - 180

/** Da che parte sporge, in gradi: 0 = di lato in piano, 90 = in alto, -90 = in basso (la curva conta sempre positiva) */
export const pianoLato = (l: Lato) => normale((l.piano ?? 0) + (l.curva < 0 ? 180 : 0))

export function formaArco(l: Lato): FormaArco {
  if (l.curva === 0) return 'dritto'
  const p = Math.abs(pianoLato(l))
  if (p < 0.5 || p > 179.5) return 'piano'
  return Math.abs(p - 90) < 0.5 ? (pianoLato(l) > 0 ? 'alto' : 'basso') : 'inclinato'
}

/** Misure di un arco: si scrive quella che si conosce, le altre vengono da sole */
export type MisureArco = { corda: number; raggio: number; freccia: number; gradi: number }
export function misureArco(s: Struttura, i: number): MisureArco {
  const l = latiStruttura(s)[i]
  const c = corda(s, i)
  return { corda: c, raggio: l.raggio, freccia: Math.abs(s.lati[i].curva), gradi: l.raggio ? (l.lunghezza / l.raggio) * (180 / Math.PI) : 0 }
}
export const frecciaDaGradi = (c: number, g: number) => (c / 2) * Math.tan(rad(Math.min(350, Math.max(0, g))) / 4)
/** Arco più corto di quel raggio su quella corda (sotto metà corda: mezzo cerchio) */
export const frecciaDa = (c: number, r: number) => (r <= c / 2 ? c / 2 : r - Math.sqrt(r * r - (c * c) / 4))

/** Il lato i con un arco che sporge di «freccia» metri verso «piano» gradi (0 = torna dritto) */
export function conArco(s: Struttura, i: number, freccia: number, piano: number): Struttura {
  const { piano: _, giro, pezzi, ...l } = s.lati[i]
  const f = Math.round(freccia * 1e5) / 1e5
  // un curvo non si gira sul suo asse a piacere: solo di quarto in quarto
  const g = (Math.round((giro ?? 0) / 90) * 90) % 360
  const p = Math.round(normale(piano) * 1e3) / 1e3
  // in piano, di lato: come si è sempre scritto, con il segno
  const inPiano = Math.abs(p) < 0.5 || Math.abs(p) > 179.5
  const curva = f < 1e-3 ? 0 : inPiano && Math.abs(p) > 90 ? -f : f
  const nuovo: Lato = { ...l, curva, ...(curva || !pezzi ? {} : { pezzi }), ...(g ? { giro: g } : {}), ...(curva && !inPiano ? { piano: p } : {}) }
  return { ...s, lati: s.lati.map((x, k) => (k === i ? nuovo : x)), modello: null }
}

/** Cambia l'arco e rimonta quello che gli sta attaccato */
export const impostaArco = (s: Struttura, voci: Voce[], i: number, freccia: number, piano: number): Montata => rimetti(conArco(s, i, freccia, piano), voci, s.lati[i].a)

/** Nodi che restano attaccati al nodo b togliendo il lato i (null = è un anello: si torna ad a) */
function daQuestaParte(s: Struttura, i: number): Set<number> | null {
  const { a, b } = s.lati[i]
  const visti = new Set([b])
  const fila = [b]
  while (fila.length) {
    const n = fila.pop()!
    s.lati.forEach((l, j) => {
      if (j === i || (l.a !== n && l.b !== n)) return
      const altro = l.a === n ? l.b : l.a
      if (visti.has(altro)) return
      visti.add(altro)
      fila.push(altro)
    })
  }
  return visti.has(a) ? null : visti
}

/** Allarga o stringe la corda del lato i: quello che sta dopo il nodo b si sposta tutto insieme */
function conCorda(s: Struttura, voce: Voce | null, i: number, c: number): Struttura | null {
  const d = c - corda(s, i)
  if (Math.abs(d) < 1e-6) return s
  const con = daQuestaParte(s, i)
  if (!con) return null
  const v = per(latiStruttura(s)[i].verso, d)
  const nodi = s.nodi.map((p, n): Nodo => (con.has(n) ? { ...p, x: p.x + v[0], y: p.y - v[1], ...(p.z || v[2] ? { z: (p.z ?? 0) + v[2] } : {}) } : p))
  const r = { ...s, nodi }
  return ePiatta(s) && !v[2] ? r : conBase(r, voce, profilo(s, voce).base)
}

type Curvo = { id: string | null; nome: string; raggio: number; gradi: number; mio: boolean }

/** I curvi con cui si può fare un arco: quelli del tipo e quelli che la serie ha nel catalogo ma il tipo no */
function curviDi(voce: Voce): Curvo[] {
  const serie = voce.serie && serieIntera(voce.serie)
  const nel = (r: number, L: number) => voce.pezzi.some((p) => p.raggio > 0 && Math.abs(p.raggio - r) < 0.006 && Math.abs(p.lunghezza - L) < 0.006)
  if (!serie) return voce.pezzi.flatMap((p) => (p.raggio > 0 ? [{ id: null, nome: p.articolo.nome, raggio: p.raggio, gradi: (p.lunghezza / p.raggio) * (180 / Math.PI), mio: true }] : []))
  return serie.pezzi.flatMap((p) => (p.tipo === 'curvo' && p.raggio && p.angolo ? [{ id: p.id, nome: p.codice || p.nome, raggio: p.raggio, gradi: p.angolo, mio: nel(p.raggio, lunghezzaPezzo(p)) }] : []))
}

/** Quanto far sporgere un lato che diventa ad arco: come un curvo vero, se ce n'è uno adatto, altrimenti un quarto della corda */
export function frecciaIniziale(voce: Voce | null, c: number): number {
  const raggi = voce ? curviDi(voce).flatMap((p) => (p.raggio >= c / 2 - 1e-3 && p.raggio <= c * 2 ? [p.raggio] : [])) : []
  return raggi.length ? frecciaDa(c, Math.min(...raggi)) : c / 4
}

/** I raggi dei curvi che ci sono (per trascinare un arco sulle misure vere) */
export const raggiCurvi = (voce: Voce | null): number[] => (voce ? [...new Set(curviDi(voce).map((p) => p.raggio))] : [])

/** Le somme di pezzi più vicine a «gradi», sotto e sopra, con meno pezzi possibile */
function sommeVicine(gradi: number, pezzi: Curvo[]): Curvo[][] {
  const P = pezzi.map((p) => Math.max(1, Math.round(p.gradi * 10)))
  const T = Math.round(gradi * 10)
  const limite = Math.min(3600, T + Math.max(...P))
  const da = new Array<number>(limite + 1).fill(-1)
  const quanti = new Array<number>(limite + 1).fill(Infinity)
  quanti[0] = 0
  for (let t = 1; t <= limite; t++) P.forEach((p, i) => {
    // a parità di pezzi quelli che si hanno già
    const n = p <= t ? quanti[t - p] + 1 + (pezzi[i].mio ? 0 : 0.01) : Infinity
    if (n < quanti[t]) [quanti[t], da[t]] = [n, i]
  })
  const lista = (t: number) => {
    const r: Curvo[] = []
    for (let x = t; x > 0; x -= P[da[x]]) r.push(pezzi[da[x]])
    return r
  }
  let sotto = Math.min(T, limite)
  while (sotto > 0 && !Number.isFinite(quanti[sotto])) sotto--
  let sopra = T + 1
  while (sopra <= limite && !Number.isFinite(quanti[sopra])) sopra++
  return [...(sotto > 0 ? [lista(sotto)] : []), ...(sotto !== T && sopra <= limite ? [lista(sopra)] : [])]
}

export type PropostaArco = {
  tipo: 'curvi' | 'dritti'
  struttura: Struttura
  mappa: MappaLati
  /** «4 × F34R45-45» */
  titolo: string
  /** «curvi da 45°, raggio 4,36 m sull'asse» */
  nota: string
  /** cosa cambia rispetto a com'è disegnato */
  cambia: string[]
  /** pezzi del catalogo che non ci sono nel magazzino: vanno aggiunti al tipo */
  daAggiungere: string[]
}

const quantiMancano = (s: Struttura, voci: Voce[]) => giunti(s, trova(voci, s.voce), voci).filter((g) => g?.tipo === 'manca').length

/** Il disegno con la proposta scelta; i curvi che il tipo non aveva gli si aggiungono */
export function usaProposta(doc: Documento, id: string, p: PropostaArco): Documento {
  const prima = doc.elementi.find((e) => e.id === id)
  if (prima?.tipo !== 'struttura') return doc
  const dopo = trasforma(doc, prima, p.struttura, p.mappa)
  const voce = trova(doc.voci, prima.voce)
  if (!voce || !p.daAggiungere.length) return dopo
  return rimontaTipo(dopo, cambiaVoce(dopo, p.daAggiungere.reduce((v, x) => usaSenza(v, x, true), voce)), voce.id)
}

/** Conta uguali: «3 × da 30°» */
const raggruppa = (nomi: string[]) => [...new Set(nomi)].map((n) => `${nomi.filter((x) => x === n).length} × ${n}`).join(' + ')

/** L'arco del lato i si fa con i pezzi che ci sono? */
export function arcoEsatto(s: Struttura, voci: Voce[], i: number): boolean {
  const t = trattiStruttura(s, voci)[i]
  return t.tratti.length > 0 && t.tratti.every((x) => x.esatto && x.pezzi.length > 0)
}

/**
 * Come si può fare davvero l'arco del lato i: con i curvi della serie (il raggio
 * giusto, o il più vicino) oppure con pezzi dritti e angoli. Ogni proposta dice
 * cosa cambia; niente si tocca finché non la si sceglie.
 */
export function proposteArco(s: Struttura, voci: Voce[], i: number): PropostaArco[] {
  const voce = trova(voci, s.voce)
  const l = latiStruttura(s)[i]
  if (!voce || !s.lati[i].curva) return []
  const ora = misureArco(s, i)
  const mancano = quantiMancano(s, voci)
  type Candidata = PropostaArco & { costo: number; raggio: number }
  const misura = (nome: string, prima: number, dopo: number) => (Math.abs(prima - dopo) < 0.006 ? [] : [`${nome} da ${metri(prima)} a ${metri(dopo)}`])
  const diMeno = (x: Struttura) => {
    const n = quantiMancano(x, voci) - mancano
    return n > 0 ? [n === 1 ? 'un giunto in più senza il suo pezzo' : `${n} giunti in più senza il loro pezzo`] : []
  }
  const proposte: Candidata[] = []

  // ----- con i curvi -----
  const perRaggio = new Map<number, Curvo[]>()
  for (const c of curviDi(voce)) {
    const r = [...perRaggio.keys()].find((x) => Math.abs(x - c.raggio) < 0.006) ?? c.raggio
    perRaggio.set(r, [...(perRaggio.get(r) ?? []), c])
  }
  for (const [R, pezzi] of perRaggio) {
    // un raggio troppo lontano è un'altra forma: non serve proporlo
    if (R < ora.raggio * 0.5 || R > ora.raggio * 2) continue
    const voglio = new Set([Math.round(ora.gradi * 10) / 10])
    if (ora.corda <= 2 * R) {
      const g = (2 * Math.asin(ora.corda / 2 / R) * 180) / Math.PI
      voglio.add(Math.round((ora.gradi > 180 ? 360 - g : g) * 10) / 10)
    }
    for (const g of voglio) {
      const ing = ingombri(s, voci)
      const bordi = ((ing.a[i] + ing.b[i]) / R) * (180 / Math.PI)
      for (const lista of sommeVicine(Math.max(0, g - bordi), pezzi)) {
        let x: Struttura | null = null
        let estremi = bordi
        // i giunti ai capi cambiano con l'inclinazione dell'arco: si ripassa con i loro
        for (let giro = 0; giro < 2; giro++) {
          const tot = lista.reduce((n, p) => n + p.gradi, 0) + estremi
          if (tot >= 340) break
          const largo = conCorda(s, voce, i, 2 * R * Math.sin(rad(tot / 2)))
          const base = largo ?? s
          x = conArco(base, i, largo ? R * (1 - Math.cos(rad(tot / 2))) : frecciaDa(ora.corda, R), pianoLato(s.lati[i]))
          const nuovi = ingombri(x, voci)
          const e = ((nuovi.a[i] + nuovi.b[i]) / R) * (180 / Math.PI)
          if (Math.abs(e - estremi) < 0.01) break
          estremi = e
        }
        if (!x) continue
        const r = rimetti(x, voci, x.lati[i].a)
        if (!r.chiude) continue
        const dopo = misureArco(r.struttura, i)
        const cambia = [...misura('raggio', ora.raggio, dopo.raggio), ...misura('larghezza', ora.corda, dopo.corda), ...misura('altezza dell’arco', ora.freccia, dopo.freccia), ...diMeno(r.struttura)]
        proposte.push({
          tipo: 'curvi',
          struttura: r.struttura,
          mappa: r.mappa,
          titolo: raggruppa(lista.map((p) => p.nome)),
          nota: `${lista.length === 1 ? 'curvo' : 'curvi'} da ${[...new Set(lista.map((p) => tondo(p.gradi)))].join(' e ')}, raggio ${metri(R)} sull’asse`,
          cambia,
          daAggiungere: [...new Set(lista.flatMap((p) => (p.mio || !p.id ? [] : [p.id])))],
          raggio: R,
          costo: Math.abs(dopo.corda - ora.corda) + Math.abs(dopo.freccia - ora.freccia) + 3 * Math.max(0, quantiMancano(r.struttura, voci) - mancano) + (lista.every((p) => p.mio) ? 0 : 0.15) + lista.length * 0.01,
        })
      }
    }
  }

  // ----- con pezzi dritti e angoli -----
  const serie = serieDi(voce)
  const pieghe = new Set<number>()
  for (const p of serie.pezzi) {
    if (p.tipo === 'cubo') pieghe.add(90)
    else if (p.tipo === 'angolo' && p.attacchi?.length === 2) pieghe.add(Math.round((180 - gradiTra(p.attacchi[0].d, p.attacchi[1].d)) * 10) / 10)
  }
  for (const piega of pieghe) {
    if (piega < 5 || piega > 90 || !montabile(s, voci)) continue
    const k = Math.round(ora.gradi / piega)
    if (k < 1 || k > 24 || Math.abs(k * piega - ora.gradi) > 46) continue
    const r = aSpezzata(s, voci, i, l, piega, k)
    if (!r) continue
    const mancanti = quantiMancano(r.struttura, voci) - mancano
    if (mancanti > 0 && k * piega !== ora.gradi && proposte.length) continue
    proposte.push({
      tipo: 'dritti',
      struttura: r.struttura,
      mappa: r.mappa,
      titolo: `Pezzi dritti con ${k} ${k === 1 ? 'angolo' : 'angoli'} da ${tondo(180 - piega)}`,
      nota: 'al posto della curva una spezzata',
      cambia: [...misura('larghezza', ora.corda, r.corda), ...misura('altezza', ora.freccia, r.freccia), ...diMeno(r.struttura)],
      daAggiungere: [],
      raggio: 0,
      // quanto gli spigoli escono dalla curva: con due angoli da 90° non è più un arco
      costo: Math.abs(r.corda - ora.corda) + Math.abs(r.freccia - ora.freccia) + ora.raggio * (1 / Math.cos(rad(piega / 2)) - 1) + 3 * Math.max(0, mancanti) + k * 0.02,
    })
  }

  // le migliori: fino a tre con i curvi (raggi diversi, se si può) e una con i dritti
  const scelte: Candidata[] = []
  for (const p of proposte.filter((x) => x.tipo === 'curvi').sort((x, y) => x.costo - y.costo)) {
    if (scelte.length >= 3) break
    if (scelte.filter((x) => x.raggio === p.raggio).length >= 2 || scelte.some((x) => x.titolo === p.titolo)) continue
    scelte.push(p)
  }
  const dritti = proposte.filter((x) => x.tipo === 'dritti').sort((x, y) => x.costo - y.costo)[0]
  return [...scelte, ...(dritti ? [dritti] : [])].map((p): PropostaArco => ({ tipo: p.tipo, struttura: p.struttura, mappa: p.mappa, titolo: p.titolo, nota: p.nota, cambia: p.cambia, daAggiungere: p.daAggiungere }))
}

/**
 * Il lato curvo i rifatto con k angoli uguali e tratti dritti, sullo stesso piano
 * dell'arco. I due tratti in fondo sono lunghi la metà: così la spezzata gira
 * attorno alla curva e viene larga e alta quasi uguale.
 */
function aSpezzata(s: Struttura, voci: Voce[], i: number, l: LatoMondo, piega: number, k: number): (Montata & { corda: number; freccia: number }) | null {
  const d = l.verso
  const e = l.sporge!
  const n = vettoriale(d, e)
  const versi = Array.from({ length: k + 1 }, (_, j): V3 => {
    const g = rad((k / 2 - j) * piega)
    return piu(per(d, Math.cos(g)), per(e, Math.sin(g)))
  })
  const quanto = (j: number) => (j === 0 || j === k ? 0.5 : 1)
  const somma = versi.reduce((t, v, j) => t + scalare(v, d) * quanto(j), 0)
  const c = corda(s, i)
  if (somma < 0.2) return null
  const tratto = c / somma
  // da che parte guarda la sezione rispetto al piano dell'arco: resta la stessa su ogni tratto
  const su0 = l.su(0.5)
  const [su1, su2] = [scalare(su0, e), scalare(su0, n)]
  const { a, b, giro: _, piano: _p, curva: _c, pezzi: _z, ...resto } = s.lati[i]
  const nodi: Nodo[] = [...s.nodi]
  const lati: Lato[] = [...s.lati]
  let p: V3 = [s.nodi[a].x, -s.nodi[a].y, s.nodi[a].z ?? 0]
  let prima = a
  const miei: number[] = []
  versi.forEach((v, j) => {
    p = piu(p, per(v, tratto * quanto(j)))
    const fine = j === k ? b : nodi.length
    if (j < k) nodi.push({ ...inPianta(p), ...(Math.abs(p[2]) > 1e-9 ? { z: p[2] } : {}) })
    const nuovo: Lato = { ...resto, a: prima, b: fine, curva: 0 }
    const dove = j === 0 ? i : lati.length
    lati[dove] = nuovo
    miei.push(dove)
    prima = fine
  })
  miei.forEach((q, j) => {
    const v = versi[j]
    lati[q] = orientato({ nodi, lati }, q, null, piu(per(vettoriale(n, v), su1), per(n, su2)))
  })
  const mappa: MappaLati = (lato, t) => {
    if (lato !== i) return { lato, t }
    // metà, uno, uno… metà: k in tutto
    const x = t * k + 0.5
    const j = Math.min(k, Math.floor(x))
    return { lato: miei[j], t: j === 0 ? (x - 0.5) * 2 : j === k ? Math.min(1, (x - k) * 2) : x - j }
  }
  const voce = trova(voci, s.voce)
  const grezza = conSostegni(s, lati, nodi, mappa)
  const r = monta(ePiatta(grezza) ? grezza : conBase(grezza, voce, profilo(s, voce).base), voci, { ancora: a })
  if (!r.chiude) return null
  // quanto è largo e quanto sporge davvero, con i pezzi veri (un capo in linea col vicino si è unito a lui)
  const assi = latiStruttura(r.struttura)
  const dove = [0, ...miei.map((_, j) => j + 1)].flatMap((j) => {
    const x = r.mappa(miei[Math.max(0, j - 1)], j ? 1 : 0)
    return x ? [assi[x.lato].p(x.t)] : []
  })
  if (dove.length !== k + 2) return null
  return {
    ...r,
    mappa: (lato, t) => {
      const x = mappa(lato, t)
      return x && r.mappa(x.lato, x.t)
    },
    corda: lungo(meno(dove[k + 1], dove[0])),
    freccia: Math.max(...dove.map((x) => scalare(meno(x, dove[0]), e))),
  }
}
