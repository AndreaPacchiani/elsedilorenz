import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import type { Documento } from './documento'

/**
 * PDF A4 del preventivo, creato sul telefono (niente server).
 * Questo file si scarica solo quando serve (import dinamico).
 */

const A4 = { l: 595.28, h: 841.89 }
const M = 44 // margine
const NERO = rgb(0.07, 0.09, 0.13)
const GRIGIO = rgb(0.38, 0.42, 0.48)
const LINEA = rgb(0.84, 0.86, 0.89)
const FONDO = rgb(0.96, 0.97, 0.98)
const ACCENTO = rgb(0.43, 0.16, 0.85)

type Font = { normale: PDFFont; grassetto: PDFFont }

/** I font standard del PDF hanno un set di caratteri limitato: il resto diventa simile o "?" */
export function pulitore(font: PDFFont) {
  const ammessi = new Set(font.getCharacterSet())
  const sostituti: Record<string, string> = { '\u202f': ' ', '\u00a0': ' ', '\u2212': '-', '\u2192': '->', '\u2265': '>=', '\u2264': '<=' }
  return (testo: string) =>
    [...testo]
      .map((ch) => {
        if (ammessi.has(ch.codePointAt(0)!)) return ch
        if (sostituti[ch]) return sostituti[ch]
        const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '')
        return base && [...base].every((b) => ammessi.has(b.codePointAt(0)!)) ? base : '?'
      })
      .join('')
}

function aCapo(testo: string, font: PDFFont, dim: number, larghezza: number): string[] {
  const righe: string[] = []
  for (const paragrafo of testo.split('\n')) {
    let riga = ''
    for (const parola of paragrafo.split(/\s+/).filter(Boolean)) {
      const prova = riga ? `${riga} ${parola}` : parola
      if (font.widthOfTextAtSize(prova, dim) <= larghezza) riga = prova
      else {
        if (riga) righe.push(riga)
        // parola più lunga della riga: si spezza
        let pezzo = parola
        while (font.widthOfTextAtSize(pezzo, dim) > larghezza && pezzo.length > 1) {
          let n = pezzo.length
          while (n > 1 && font.widthOfTextAtSize(pezzo.slice(0, n), dim) > larghezza) n--
          righe.push(pezzo.slice(0, n))
          pezzo = pezzo.slice(n)
        }
        riga = pezzo
      }
    }
    righe.push(riga)
  }
  return righe
}

async function immagineLogo(pdf: PDFDocument, logo?: ArrayBuffer | null): Promise<PDFImage | null> {
  if (!logo) return null
  const b = new Uint8Array(logo)
  try {
    if (b[0] === 0x89 && b[1] === 0x50) return await pdf.embedPng(b)
    if (b[0] === 0xff && b[1] === 0xd8) return await pdf.embedJpg(b)
  } catch {
    /* logo non leggibile: il preventivo esce senza */
  }
  return null
}

export async function creaPdf(doc: Documento, logo?: ArrayBuffer | null): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.setTitle(doc.titolo)
  pdf.setAuthor(doc.azienda.nome)
  pdf.setCreator('Magazzino Service')
  const f: Font = { normale: await pdf.embedFont(StandardFonts.Helvetica), grassetto: await pdf.embedFont(StandardFonts.HelveticaBold) }
  const t = pulitore(f.normale)
  const img = await immagineLogo(pdf, logo)

  const pagine: PDFPage[] = []
  let pagina!: PDFPage
  let y = 0

  function nuovaPagina() {
    pagina = pdf.addPage([A4.l, A4.h])
    pagine.push(pagina)
    y = A4.h - M
  }
  function scrivi(testo: string, x: number, yy: number, dim: number, opz: { grassetto?: boolean; colore?: typeof NERO; destra?: boolean } = {}) {
    const font = opz.grassetto ? f.grassetto : f.normale
    const s = t(testo)
    const xx = opz.destra ? x - font.widthOfTextAtSize(s, dim) : x
    pagina.drawText(s, { x: xx, y: yy, size: dim, font, color: opz.colore ?? NERO })
  }
  /** Paragrafo a capo automatico; restituisce la y dopo l'ultima riga */
  function paragrafo(testo: string, x: number, larghezza: number, dim: number, opz: { grassetto?: boolean; colore?: typeof NERO } = {}) {
    const font = opz.grassetto ? f.grassetto : f.normale
    for (const r of aCapo(t(testo), font, dim, larghezza)) {
      if (y - dim < M + 20) nuovaPagina()
      scrivi(r, x, y - dim, dim, opz)
      y -= dim * 1.35
    }
  }

  nuovaPagina()
  const larghezza = A4.l - 2 * M

  // --- Intestazione: logo a sinistra, dati azienda a destra
  let altoLogo = 0
  if (img) {
    const s = Math.min(150 / img.width, 64 / img.height)
    altoLogo = img.height * s
    pagina.drawImage(img, { x: M, y: y - altoLogo, width: img.width * s, height: altoLogo })
  } else {
    scrivi(doc.azienda.nome, M, y - 16, 16, { grassetto: true, colore: ACCENTO })
    altoLogo = 20
  }
  let yAz = y
  scrivi(doc.azienda.nome, A4.l - M, yAz - 10, 10, { grassetto: true, destra: true })
  yAz -= 14
  for (const r of doc.azienda.righe) {
    scrivi(r, A4.l - M, yAz - 8.5, 8.5, { colore: GRIGIO, destra: true })
    yAz -= 11.5
  }
  y = Math.min(y - altoLogo, yAz) - 26

  // --- Titolo
  scrivi(doc.titolo.toUpperCase(), M, y - 18, 18, { grassetto: true })
  y -= 32
  scrivi(doc.dataEValidita, M, y - 9.5, 9.5, { colore: GRIGIO })
  y -= 26

  // --- Evento (sinistra) e cliente (destra)
  const meta = (larghezza - 20) / 2
  const xCliente = M + meta + 20
  const yBlocchi = y
  scrivi('EVENTO', M, y - 8, 8, { grassetto: true, colore: GRIGIO })
  y -= 14
  doc.evento.forEach((r, i) => paragrafo(r, M, meta, i === 0 ? 10.5 : 9.5, { grassetto: i === 0 }))
  const yDopoEvento = y
  y = yBlocchi
  if (doc.cliente) {
    scrivi('SPETT.LE', xCliente, y - 8, 8, { grassetto: true, colore: GRIGIO })
    y -= 14
    paragrafo(doc.cliente.nome, xCliente, meta, 10.5, { grassetto: true })
    for (const r of doc.cliente.righe) paragrafo(r, xCliente, meta, 9.5)
  }
  y = Math.min(y, yDopoEvento) - 20

  // --- Tabella del materiale
  const col = { q: M + larghezza - 200, p: M + larghezza - 95, i: M + larghezza - 8 }
  const larghezzaDesc = col.q - M - 40
  function intestazioneTabella() {
    pagina.drawRectangle({ x: M, y: y - 20, width: larghezza, height: 20, color: FONDO })
    scrivi('Descrizione', M + 8, y - 13.5, 8.5, { grassetto: true, colore: GRIGIO })
    scrivi('Q.tà', col.q, y - 13.5, 8.5, { grassetto: true, colore: GRIGIO, destra: true })
    scrivi('€/giorno', col.p, y - 13.5, 8.5, { grassetto: true, colore: GRIGIO, destra: true })
    scrivi(doc.intestazioneImporto, col.i, y - 13.5, 8.5, { grassetto: true, colore: GRIGIO, destra: true })
    y -= 26
  }
  intestazioneTabella()
  for (const r of doc.righe) {
    const righeDesc = aCapo(t(r.descrizione), f.normale, 9.5, larghezzaDesc)
    const alto = righeDesc.length * 12.5 + 7
    if (y - alto < M + 24) {
      nuovaPagina()
      intestazioneTabella()
    }
    righeDesc.forEach((d, i) => scrivi(d, M + 8, y - 9.5 - i * 12.5, 9.5))
    scrivi(r.quantita, col.q, y - 9.5, 9.5, { destra: true })
    scrivi(r.prezzo, col.p, y - 9.5, 9.5, { destra: true })
    scrivi(r.importo, col.i, y - 9.5, 9.5, { destra: true })
    y -= alto
    pagina.drawLine({ start: { x: M, y: y + 3 }, end: { x: M + larghezza, y: y + 3 }, thickness: 0.5, color: LINEA })
  }
  y -= 8
  paragrafo(doc.durata, M + 8, larghezza - 16, 9, { colore: GRIGIO })

  // --- Totali (a destra)
  const altoTotali = doc.totali.length * 17 + 16
  if (y - altoTotali < M + 20) nuovaPagina()
  y -= 10
  const xTot = M + larghezza - 230
  for (const r of doc.totali) {
    if (r.forte) {
      pagina.drawRectangle({ x: xTot - 8, y: y - 22, width: 238, height: 24, color: FONDO })
      scrivi(r.etichetta.toUpperCase(), xTot, y - 15, 11, { grassetto: true })
      scrivi(r.valore, col.i, y - 15, 12, { grassetto: true, destra: true })
      y -= 28
    } else {
      scrivi(r.etichetta, xTot, y - 10, 9.5, { colore: GRIGIO })
      scrivi(r.valore, col.i, y - 10, 9.5, { destra: true })
      y -= 17
    }
  }
  y -= 14

  // --- Note, pagamento e condizioni
  if (doc.note) {
    paragrafo('NOTE', M, larghezza, 8, { grassetto: true, colore: GRIGIO })
    paragrafo(doc.note, M, larghezza, 9.5)
    y -= 8
  }
  if (doc.pagamento) {
    paragrafo(doc.pagamento, M, larghezza, 9.5)
    y -= 8
  }
  if (doc.condizioni) {
    paragrafo('CONDIZIONI', M, larghezza, 8, { grassetto: true, colore: GRIGIO })
    paragrafo(doc.condizioni, M, larghezza, 8.5, { colore: GRIGIO })
    y -= 8
  }
  // spazio per l'accettazione
  if (y - 50 < M + 20) nuovaPagina()
  y -= 24
  scrivi('Per accettazione (timbro e firma)', A4.l - M - 200, y, 8.5, { colore: GRIGIO })
  pagina.drawLine({ start: { x: A4.l - M - 200, y: y - 28 }, end: { x: A4.l - M, y: y - 28 }, thickness: 0.6, color: GRIGIO })

  // --- Piè di pagina con numero di pagina
  pagine.forEach((pg, i) => {
    const testo = t(`${doc.titolo} · ${doc.azienda.nome} · pagina ${i + 1} di ${pagine.length}`)
    const w = f.normale.widthOfTextAtSize(testo, 7.5)
    pg.drawText(testo, { x: (A4.l - w) / 2, y: M / 2, size: 7.5, font: f.normale, color: GRIGIO })
  })

  return pdf.save()
}
