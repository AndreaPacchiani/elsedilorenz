import { arrotonda, passoFine, riferimento, sposta, suMuro } from './aggancio'
import { appendibile, appesiA, posaApparecchio, strutturaDi, strutturaVicina, trasformaOggetto } from './allestimento'
import { APERTURE, eOggetto, nomeElemento, puntiElemento, riquadro, trovaVoce, type Documento, type Elemento, type Livello, type Punto, type Riquadro } from './modello'
import { apertureDi, bordi, scarto, trasformaParete } from './stanze'

/**
 * Più elementi scelti insieme: si spostano come un blocco solo o si tolgono.
 * Solo conti, niente React.
 */

/** Una struttura bloccata non si sposta e non si toglie: non entra nel gruppo */
export const bloccato = (e: Elemento) => e.tipo === 'struttura' && e.bloccata

/** Gli elementi che si possono scegliere (livello null = ambiente e allestimento insieme) */
export const sceglibili = (doc: Documento, livello: Livello | null) => doc.elementi.filter((e) => !bloccato(e) && (!livello || e.livello === livello))

/**
 * Quelli presi dal riquadro: oggetti, apparecchi e scritte con il centro
 * dentro; stanze, zone, quote e strutture solo se ci stanno tutte (così un
 * riquadro dentro la sala prende le sedie e non la sala).
 */
export function nelRiquadro(elementi: Elemento[], a: Punto, b: Punto): Elemento[] {
  const r = { minX: Math.min(a.x, b.x), minY: Math.min(a.y, b.y), maxX: Math.max(a.x, b.x), maxY: Math.max(a.y, b.y) }
  const dentro = (p: Punto) => p.x >= r.minX && p.x <= r.maxX && p.y >= r.minY && p.y <= r.maxY
  return elementi.filter((e) => {
    if (eOggetto(e) || e.tipo === 'apparecchio' || e.tipo === 'testo') return dentro(e)
    const punti = puntiElemento(e)
    return punti.length > 0 && punti.every(dentro)
  })
}

/** Gli scelti più quelli che vanno con loro: porte della stanza, appesi dell'americana, quello che sta sul palco */
export function conSeguito(doc: Documento, ids: ReadonlySet<string>): Set<string> {
  const tutti = new Set<string>()
  for (const e of doc.elementi) {
    if (!ids.has(e.id) || bloccato(e)) continue
    tutti.add(e.id)
    if (e.tipo === 'parete') for (const x of apertureDi(doc, e)) tutti.add(x.o.id)
    else if (e.tipo === 'struttura') for (const a of appesiA(doc, e)) tutti.add(a.id)
    else if (e.tipo === 'palco') {
      // chi cambia spostando il palco è chi ci sta sopra
      const dopo = trasformaOggetto(doc, e, { ...e, x: e.x + 1 })
      dopo.elementi.forEach((x, i) => {
        if (x !== doc.elementi[i]) tutti.add(x.id)
      })
    }
  }
  return tutti
}

/** Di quanto si sposta davvero il gruppo: accostato a muri e oggetti rimasti fermi, altrimenti a passi */
export function passoGruppo(doc: Documento, tutti: ReadonlySet<string>, dx: number, dy: number, o: { k: number; griglia: boolean }): Punto {
  const mossi = doc.elementi.filter((e) => tutti.has(e.id))
  if (!mossi.length) return { x: 0, y: 0 }
  const miei = bordi({ ...doc, elementi: mossi }, new Set())
  const fermi = bordi(doc, new Set(tutti))
  const r = riferimento(mossi[0])
  const passo = passoFine(o.k)
  const asse = (d: number, valori: number[], linee: number[], da: number) => {
    const s = scarto(valori.map((v) => v + d), linee, 9 / o.k)
    return s !== null ? d + s : o.griglia ? arrotonda(da + d, passo) - da : d
  }
  return { x: asse(dx, miei.x, fermi.x, r.x), y: asse(dy, miei.y, fermi.y, r.y) }
}

/**
 * Il gruppo spostato di (dx, dy): le distanze tra gli elementi non cambiano.
 * Una porta scelta senza il suo muro si aggancia al muro vicino; una luce
 * staccata dalla sua americana si appende a quella che trova, o va a terra.
 */
export function spostaGruppo(doc: Documento, ids: ReadonlySet<string>, dx: number, dy: number, k: number, tutti: ReadonlySet<string> = conSeguito(doc, ids)): Documento {
  if (!dx && !dy) return doc
  const portati = new Set<string>()
  for (const e of doc.elementi) if (ids.has(e.id) && (e.tipo === 'parete' || e.tipo === 'struttura' || e.tipo === 'palco')) for (const x of conSeguito(doc, new Set([e.id]))) portati.add(x)
  const mosso: Documento = { ...doc, elementi: doc.elementi.map((e) => (tutti.has(e.id) ? sposta(e, dx, dy) : e)) }
  return {
    ...mosso,
    elementi: mosso.elementi.map((e, i) => {
      if (!tutti.has(e.id) || portati.has(e.id)) return e
      if (eOggetto(e)) return APERTURE.has(e.tipo) ? suMuro(e, mosso, k) : e
      const prima = doc.elementi[i]
      if (e.tipo !== 'apparecchio' || prima.tipo !== 'apparecchio') return e
      const vicina = strutturaDi(doc, prima) && appendibile(trovaVoce(doc, e.voce)) ? strutturaVicina(mosso, e, k) : null
      return posaApparecchio(doc, prima, e, vicina?.struttura ?? null)
    }),
  }
}

/** Il disegno senza gli scelti: le stanze portano via le loro porte, quello che stava sul palco scende a terra */
export function togliGruppo(doc: Documento, ids: ReadonlySet<string>): Documento {
  let d = doc
  for (const id of ids) {
    const e = d.elementi.find((x) => x.id === id)
    if (!e || bloccato(e)) continue
    if (e.tipo === 'parete') d = trasformaParete(d, e, null)
    else if (eOggetto(e)) d = trasformaOggetto(d, e, null)
    else d = { ...d, elementi: d.elementi.filter((x) => x.id !== id) }
  }
  return d
}

/** Cosa c'è nel gruppo: «3 Auto, 1 Stanza…» */
export function riassunto(elementi: Elemento[], doc: Documento): string {
  const conta = new Map<string, number>()
  for (const e of elementi) {
    const nome = e.tipo === 'apparecchio' ? (trovaVoce(doc, e.voce)?.nome ?? 'Apparecchio') : nomeElemento(e, doc.voci)
    conta.set(nome, (conta.get(nome) ?? 0) + 1)
  }
  return [...conta].sort((a, b) => b[1] - a[1]).map(([n, q]) => (q > 1 ? `${n} × ${q}` : n)).join(', ')
}

export const riquadroGruppo = (elementi: Elemento[]): Riquadro | null => riquadro(elementi.flatMap(puntiElemento))
