import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { formatData } from '../../lib/format'
import { pulitore } from '../preventivi/pdf'
import { contaVoci, materiale, quantitaVoce, vociOrdinate, type ContoVoce } from './allestimento'
import { Disegno } from './Disegno'
import { riquadroDocumento, type Documento, type Riquadro, type Voce } from './modello'
import { SimboloNormale } from './Simboli'

/**
 * File della planimetria (PDF e PNG), creati sul telefono.
 * Il disegno diventa un'immagine nitida (circa 200 punti per pollice in
 * stampa); nel PDF va a una scala tonda (1:50, 1:100, 1:200…) con la
 * scala grafica, solo se la scala è stata verificata.
 * Con l'allestimento: legenda accanto al disegno e, nel PDF, le pagine
 * con il materiale che serve dal magazzino.
 * Questo file si scarica solo quando serve (import dinamico).
 */

export type DatiStampa = {
  nome: string
  doc: Documento
  sfondoUrl: string | null
  misure: boolean
  /** americane e apparecchi, con la legenda e il materiale */
  allestimento: boolean
  lavoro: { numero: number; nome: string; cliente: string | null; luogo: string | null; data: string | null } | null
}

export type Formato = 'A4' | 'A3'

const LATO_MAX_PX = 4000

function margini(r: Riquadro): Riquadro {
  const m = Math.max(0.8, Math.max(r.maxX - r.minX, r.maxY - r.minY) * 0.04)
  return { minX: r.minX - m, minY: r.minY - m, maxX: r.maxX + m, maxY: r.maxY + m }
}

function riquadroStampa(d: DatiStampa): Riquadro {
  const r = riquadroDocumento(d.allestimento ? d.doc : senzaAllestimento(d.doc), !!d.sfondoUrl)
  if (!r) throw new Error('La planimetria è vuota: disegna qualcosa prima di esportarla')
  return margini(r)
}

function caricaImmagine(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, ko) => {
    const img = new Image()
    img.onload = () => ok(img)
    img.onerror = () => ko(new Error('Immagine non caricata'))
    img.src = src
  })
}

async function caricaSfondo(url: string): Promise<ImageBitmap | null> {
  try {
    const r = await fetch(url)
    if (!r.ok) return null
    return await createImageBitmap(await r.blob())
  } catch {
    return null // senza rete il file esce senza immagine di riferimento
  }
}

/** Testo SVG del disegno (React in un contenitore staccato dalla pagina) */
function markup(el: ReactElement): string {
  const contenitore = document.createElement('div')
  const radice = createRoot(contenitore)
  try {
    flushSync(() => radice.render(el))
    return contenitore.innerHTML
  } finally {
    radice.unmount()
  }
}

/** Disegno (con l'immagine di riferimento sotto) su una tela di pixel */
async function rasterizza(d: DatiStampa, b: Riquadro, pxPerM: number, ui: number): Promise<{ canvas: HTMLCanvasElement; conSfondo: boolean }> {
  const L = b.maxX - b.minX
  const H = b.maxY - b.minY
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(L * pxPerM))
  canvas.height = Math.max(1, Math.round(H * pxPerM))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Il dispositivo non riesce a creare il file')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  let conSfondo = false
  const s = d.doc.sfondo
  if (s && s.visibile && d.sfondoUrl) {
    const img = await caricaSfondo(d.sfondoUrl)
    if (img) {
      ctx.globalAlpha = s.opacita
      ctx.drawImage(img, (s.x - b.minX) * pxPerM, (s.y - b.minY) * pxPerM, s.larghezzaPx * s.metriPerPixel * pxPerM, s.altezzaPx * s.metriPerPixel * pxPerM)
      ctx.globalAlpha = 1
      img.close()
      conSfondo = true
    }
  }

  const svg = markup(
    <svg xmlns="http://www.w3.org/2000/svg" width={canvas.width} height={canvas.height} viewBox={`${b.minX} ${b.minY} ${L} ${H}`}>
      <Disegno doc={d.doc} pxPerM={pxPerM} ui={ui} misure={d.misure} allestimento={d.allestimento} />
    </svg>,
  )
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    ctx.drawImage(await caricaImmagine(url), 0, 0, canvas.width, canvas.height)
  } finally {
    URL.revokeObjectURL(url)
  }
  return { canvas, conSfondo }
}

/** Lunghezza tonda della scala grafica: tra min e max (in metri) */
function lunghezzaScala(minM: number, maxM: number): number {
  const tonde = [0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000]
  return tonde.find((l) => l >= minM && l <= maxM) ?? tonde.find((l) => l >= minM) ?? maxM
}

const numero = (n: number) => new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 }).format(n)

function righeLavoro(d: DatiStampa): [string, string] {
  const l = d.lavoro
  if (!l) return ['', '']
  const altre = [l.cliente, l.luogo, l.data ? formatData(l.data) : null].filter(Boolean).join(' · ')
  return [`Lavoro #${l.numero} · ${l.nome}`, altre]
}

const oggi = () => new Date().toLocaleDateString('it-IT')

function senzaAllestimento(doc: Documento): Documento {
  return { ...doc, elementi: doc.elementi.filter((e) => e.livello !== 'allestimento') }
}

/** Righe della legenda: i tipi usati sulla pianta, nell'ordine della legenda */
function righeLegenda(d: DatiStampa): ContoVoce[] {
  if (!d.allestimento) return []
  const conti = new Map(contaVoci(d.doc).map((c) => [c.voce.id, c]))
  return vociOrdinate(d.doc.voci)
    .map((v) => conti.get(v.id))
    .filter((c): c is ContoVoce => !!c && c.elementi > 0)
}

/** Simbolo del tipo come immagine quadrata di lato px */
async function iconaVoce(voce: Voce, px: number): Promise<HTMLImageElement> {
  const svg = markup(
    <svg xmlns="http://www.w3.org/2000/svg" width={px} height={px} viewBox="-0.6 -0.6 1.2 1.2">
      <SimboloNormale voce={voce} u={1.2 / px} />
    </svg>,
  )
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    return await caricaImmagine(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}

// ---------------------------------------------------------------------
// PNG
// ---------------------------------------------------------------------

export async function creaPng(d: DatiStampa): Promise<Blob> {
  const b = riquadroStampa(d)
  const L = b.maxX - b.minX
  const H = b.maxY - b.minY
  let pxPerM = 3000 / Math.max(L, H)
  if (L * H * pxPerM * pxPerM > 12e6) pxPerM = Math.sqrt(12e6 / (L * H))
  const ui = (Math.max(L, H) * pxPerM) / 1200
  const { canvas: disegno } = await rasterizza(d, b, pxPerM, ui)
  const legenda = righeLegenda(d)

  // fascia in basso con nome, lavoro e scala; legenda a destra
  const fascia = Math.round(70 * ui)
  const riga = 26 * ui
  const colonna = legenda.length ? Math.round(330 * ui) : 0
  const canvas = document.createElement('canvas')
  canvas.width = disegno.width + colonna
  canvas.height = Math.max(disegno.height, Math.round(48 * ui + legenda.length * riga)) + fascia
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(disegno, 0, 0)
  const y0 = canvas.height - fascia
  ctx.fillStyle = '#e5e7eb'
  ctx.fillRect(0, y0, canvas.width, Math.max(1, ui))

  const m = 16 * ui
  const font = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'
  if (legenda.length) {
    const x0 = disegno.width
    ctx.fillRect(x0, 0, Math.max(1, ui), y0)
    ctx.fillStyle = '#111827'
    ctx.font = `700 ${14 * ui}px ${font}`
    ctx.fillText('Legenda', x0 + m, 28 * ui)
    const icona = Math.round(20 * ui)
    for (const [i, c] of legenda.entries()) {
      const y = 48 * ui + i * riga
      ctx.drawImage(await iconaVoce(c.voce, icona), x0 + m, y, icona, icona)
      ctx.fillStyle = c.voce.colore
      ctx.font = `700 ${11 * ui}px ${font}`
      const ls = ctx.measureText(c.voce.sigla).width + 10 * ui
      ctx.beginPath()
      ctx.roundRect(x0 + m + icona + 6 * ui, y + 2 * ui, ls, 16 * ui, 3 * ui)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.textBaseline = 'middle'
      ctx.fillText(c.voce.sigla, x0 + m + icona + 11 * ui, y + 10.5 * ui)
      ctx.fillStyle = '#111827'
      ctx.font = `500 ${11 * ui}px ${font}`
      const xn = x0 + m + icona + ls + 12 * ui
      const q = quantitaVoce(c.voce, c.quantita)
      ctx.textAlign = 'right'
      ctx.fillText(q, canvas.width - m, y + 10.5 * ui)
      ctx.textAlign = 'left'
      ctx.fillText(c.voce.nome, xn, y + 10.5 * ui, canvas.width - m - xn - ctx.measureText(q).width - 8 * ui)
      ctx.textBaseline = 'alphabetic'
    }
  }
  const [riga1, riga2] = righeLavoro(d)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#111827'
  ctx.font = `700 ${17 * ui}px ${font}`
  ctx.fillText(d.nome, m, y0 + 26 * ui, canvas.width * 0.6)
  ctx.fillStyle = '#4b5563'
  ctx.font = `500 ${12 * ui}px ${font}`
  if (riga1) ctx.fillText(riga1, m, y0 + 44 * ui, canvas.width * 0.6)
  if (riga2) ctx.fillText(riga2, m, y0 + 60 * ui, canvas.width * 0.6)

  ctx.textAlign = 'right'
  const destra = canvas.width - m
  if (d.doc.scalaVerificata) {
    const lm = lunghezzaScala((60 * ui) / pxPerM, (220 * ui) / pxPerM)
    const lpx = lm * pxPerM
    const h = 7 * ui
    const yb = y0 + 40 * ui
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#111827'
      ctx.fillRect(destra - lpx + (lpx / 4) * i, yb, lpx / 4, h)
    }
    ctx.strokeStyle = '#111827'
    ctx.lineWidth = Math.max(1, ui)
    ctx.strokeRect(destra - lpx, yb, lpx, h)
    ctx.fillStyle = '#111827'
    ctx.font = `600 ${11 * ui}px ${font}`
    ctx.fillText(`${numero(lm)} m`, destra, yb - 6 * ui)
    ctx.textAlign = 'left'
    ctx.fillText('0', destra - lpx, yb - 6 * ui)
  } else {
    ctx.fillStyle = '#b45309'
    ctx.font = `700 ${12 * ui}px ${font}`
    ctx.fillText('Scala non verificata: misure indicative', destra, y0 + 30 * ui)
  }
  ctx.textAlign = 'right'
  ctx.fillStyle = '#6b7280'
  ctx.font = `500 ${10 * ui}px ${font}`
  ctx.fillText(`Creata il ${oggi()}`, destra, y0 + 62 * ui)

  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
  if (!blob) throw new Error('Il dispositivo non riesce a creare l’immagine')
  return blob
}

// ---------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------

const PAGINE: Record<Formato, [number, number]> = { A4: [841.89, 595.28], A3: [1190.55, 841.89] }
const SCALE = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 25000, 50000]
const PT_PER_MM = 72 / 25.4

export async function creaPdfPlanimetria(d: DatiStampa, formato: Formato): Promise<Uint8Array> {
  const b = riquadroStampa(d)
  const L = b.maxX - b.minX
  const H = b.maxY - b.minY
  // orientamento secondo la forma del disegno
  const [lato1, lato2] = PAGINE[formato]
  const [lp, hp] = L >= H ? [lato1, lato2] : [lato2, lato1]
  const M = 28
  const CARTIGLIO = 60
  const legenda = righeLegenda(d)
  const LEGENDA = legenda.length ? (formato === 'A4' ? 170 : 220) : 0
  const areaL = lp - 2 * M - (LEGENDA ? LEGENDA + 12 : 0)
  const areaH = hp - 2 * M - CARTIGLIO - 8

  // scala: 1 m sulla carta = 1000/N mm
  const nMin = Math.max((L * 1000 * PT_PER_MM) / areaL, (H * 1000 * PT_PER_MM) / areaH)
  const verificata = d.doc.scalaVerificata
  const N = verificata ? (SCALE.find((s) => s >= nMin) ?? Math.ceil(nMin)) : nMin
  const ptPerM = (1000 / N) * PT_PER_MM
  const larghezzaPt = L * ptPerM
  const altezzaPt = H * ptPerM

  let pxPerPt = 200 / 72
  if (Math.max(larghezzaPt, altezzaPt) * pxPerPt > LATO_MAX_PX) pxPerPt = LATO_MAX_PX / Math.max(larghezzaPt, altezzaPt)
  const pxPerM = ptPerM * pxPerPt
  const { canvas, conSfondo } = await rasterizza(d, b, pxPerM, 0.75 * pxPerPt)

  const pdf = await PDFDocument.create()
  pdf.setTitle(d.nome)
  pdf.setCreator('Magazzino Service')
  const normale = await pdf.embedFont(StandardFonts.Helvetica)
  const grassetto = await pdf.embedFont(StandardFonts.HelveticaBold)
  const t = pulitore(normale)
  const pagina = pdf.addPage([lp, hp])

  const tipo = conSfondo ? 'image/jpeg' : 'image/png'
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, tipo, 0.9))
  if (!blob) throw new Error('Il dispositivo non riesce a creare il PDF')
  const byte = new Uint8Array(await blob.arrayBuffer())
  const img = conSfondo ? await pdf.embedJpg(byte) : await pdf.embedPng(byte)
  const x = M + (areaL - larghezzaPt) / 2
  const yAlto = hp - M - (areaH - altezzaPt) / 2
  pagina.drawImage(img, { x, y: yAlto - altezzaPt, width: larghezzaPt, height: altezzaPt })

  // cartiglio
  const NERO = rgb(0.07, 0.09, 0.13)
  const GRIGIO = rgb(0.38, 0.42, 0.48)
  const yC = M + CARTIGLIO
  pagina.drawLine({ start: { x: M, y: yC }, end: { x: lp - M, y: yC }, thickness: 0.6, color: rgb(0.8, 0.82, 0.85) })
  const [riga1, riga2] = righeLavoro(d)
  const taglia = (s: string, font: typeof normale, dim: number, max: number) => {
    let r = t(s)
    while (r.length > 1 && font.widthOfTextAtSize(r, dim) > max) r = r.slice(0, -2) + '…'
    return t(r)
  }
  const maxTesto = lp * 0.55
  pagina.drawText(taglia(d.nome, grassetto, 14, maxTesto), { x: M, y: yC - 20, size: 14, font: grassetto, color: NERO })
  if (riga1) pagina.drawText(taglia(riga1, normale, 9.5, maxTesto), { x: M, y: yC - 35, size: 9.5, font: normale, color: NERO })
  if (riga2) pagina.drawText(taglia(riga2, normale, 9, maxTesto), { x: M, y: yC - 48, size: 9, font: normale, color: GRIGIO })

  const destra = lp - M
  const scriviDestra = (s: string, y: number, dim: number, font = normale, colore = NERO) => {
    const testo = t(s)
    pagina.drawText(testo, { x: destra - font.widthOfTextAtSize(testo, dim), y, size: dim, font, color: colore })
  }
  if (verificata) {
    scriviDestra(`Scala 1:${numero(N)} (stampa ${formato} al 100%)`, yC - 18, 10, grassetto)
    const lm = lunghezzaScala(40 / ptPerM, 160 / ptPerM)
    const lpt = lm * ptPerM
    const yb = yC - 38
    for (let i = 0; i < 4; i++) {
      pagina.drawRectangle({ x: destra - lpt + (lpt / 4) * i, y: yb, width: lpt / 4, height: 5, color: i % 2 ? rgb(1, 1, 1) : NERO })
    }
    pagina.drawRectangle({ x: destra - lpt, y: yb, width: lpt, height: 5, borderColor: NERO, borderWidth: 0.6 })
    pagina.drawText('0', { x: destra - lpt, y: yb - 9, size: 7.5, font: normale, color: NERO })
    scriviDestra(`${numero(lm)} m`, yb - 9, 7.5)
  } else {
    scriviDestra('Scala non verificata: misure indicative', yC - 18, 10, grassetto, rgb(0.7, 0.33, 0.04))
    scriviDestra('Imposta la scala con una misura nota per avere le misure reali', yC - 31, 8, normale, GRIGIO)
  }
  scriviDestra(`Creata il ${oggi()}`, M + 2, 7.5, normale, GRIGIO)

  if (legenda.length) {
    const x0 = lp - M - LEGENDA
    pagina.drawLine({ start: { x: x0 - 6, y: hp - M }, end: { x: x0 - 6, y: yC + 8 }, thickness: 0.6, color: rgb(0.8, 0.82, 0.85) })
    await disegnaLegenda(pdf, pagina, legenda, { x: x0, yAlto: hp - M, yBasso: yC + 8, larghezza: LEGENDA, normale, grassetto, t })
    await pagineMateriale(pdf, d, formato, { normale, grassetto, t })
  }

  return pdf.save()
}

const colore = (hex: string) => {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  return Number.isFinite(n) ? rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255) : rgb(0.4, 0.45, 0.5)
}

type Caratteri = { normale: PDFFont; grassetto: PDFFont; t: (s: string) => string }

function taglia(c: Caratteri, s: string, font: PDFFont, dim: number, max: number): string {
  let r = c.t(s)
  while (r.length > 1 && font.widthOfTextAtSize(r, dim) > max) r = r.slice(0, -2) + '…'
  return c.t(r)
}

async function pngIcona(pdf: PDFDocument, voce: Voce): Promise<PDFImage> {
  const px = 72
  const img = await iconaVoce(voce, px)
  const canvas = document.createElement('canvas')
  canvas.width = px
  canvas.height = px
  canvas.getContext('2d')!.drawImage(img, 0, 0, px, px)
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
  if (!blob) throw new Error('Il dispositivo non riesce a creare il PDF')
  return pdf.embedPng(new Uint8Array(await blob.arrayBuffer()))
}

/** Colonna della legenda accanto al disegno (si stringe se i tipi sono tanti) */
async function disegnaLegenda(
  pdf: PDFDocument,
  pagina: PDFPage,
  legenda: ContoVoce[],
  o: Caratteri & { x: number; yAlto: number; yBasso: number; larghezza: number },
) {
  const NERO = rgb(0.07, 0.09, 0.13)
  pagina.drawText('Legenda', { x: o.x, y: o.yAlto - 11, size: 11, font: o.grassetto, color: NERO })
  const spazio = o.yAlto - 22 - o.yBasso
  const riga = Math.max(11, Math.min(20, spazio / legenda.length))
  const entrano = Math.min(legenda.length, Math.floor(spazio / riga))
  const visibili = entrano < legenda.length ? legenda.slice(0, Math.max(0, entrano - 1)) : legenda
  const dim = Math.min(8.5, riga * 0.5)
  for (const [i, c] of visibili.entries()) {
    const y = o.yAlto - 22 - (i + 1) * riga
    const lato = riga * 0.8
    pagina.drawImage(await pngIcona(pdf, c.voce), { x: o.x, y: y + (riga - lato) / 2, width: lato, height: lato })
    const sigla = o.t(c.voce.sigla)
    const ls = o.grassetto.widthOfTextAtSize(sigla, dim) + 6
    const xs = o.x + lato + 4
    pagina.drawRectangle({ x: xs, y: y + riga / 2 - dim * 0.75, width: ls, height: dim * 1.5, color: colore(c.voce.colore) })
    pagina.drawText(sigla, { x: xs + 3, y: y + riga / 2 - dim * 0.35, size: dim, font: o.grassetto, color: rgb(1, 1, 1) })
    const q = o.t(quantitaVoce(c.voce, c.quantita))
    const lq = o.normale.widthOfTextAtSize(q, dim)
    pagina.drawText(q, { x: o.x + o.larghezza - lq, y: y + riga / 2 - dim * 0.35, size: dim, font: o.normale, color: NERO })
    const xn = xs + ls + 4
    pagina.drawText(taglia(o, c.voce.nome, o.normale, dim, o.x + o.larghezza - lq - 6 - xn), { x: xn, y: y + riga / 2 - dim * 0.35, size: dim, font: o.normale, color: NERO })
  }
  if (visibili.length < legenda.length) {
    const y = o.yAlto - 22 - (visibili.length + 1) * riga
    pagina.drawText(o.t(`…e altri ${legenda.length - visibili.length} tipi: vedi il materiale`), { x: o.x, y: y + riga / 2 - dim * 0.35, size: dim, font: o.normale, color: rgb(0.38, 0.42, 0.48) })
  }
}

/** Pagine con il materiale dell'allestimento, per articolo del magazzino */
async function pagineMateriale(pdf: PDFDocument, d: DatiStampa, formato: Formato, c: Caratteri) {
  const [lp, hp] = [PAGINE[formato][1], PAGINE[formato][0]]
  const M = 40
  const NERO = rgb(0.07, 0.09, 0.13)
  const GRIGIO = rgb(0.38, 0.42, 0.48)
  const LINEA = rgb(0.85, 0.87, 0.9)
  const righe = materiale(d.doc)
  const mancanti = righeLegenda(d).filter((x) => x.senzaArticolo)
  const colonne = { articolo: M, codice: lp - M - 230, quantita: lp - M - 120, tipi: lp - M - 80 }
  let pagina = pdf.addPage([lp, hp])
  let y = hp - M

  const intestazione = (continua: boolean) => {
    pagina.drawText(c.t(continua ? 'Materiale dell’allestimento (continua)' : 'Materiale dell’allestimento'), { x: M, y: y - 16, size: 16, font: c.grassetto, color: NERO })
    y -= 24
    pagina.drawText(taglia(c, [d.nome, ...righeLavoro(d).filter(Boolean)].join(' · '), c.normale, 9, lp - 2 * M), { x: M, y: y - 10, size: 9, font: c.normale, color: GRIGIO })
    y -= 30
    for (const [k, testo] of [
      ['articolo', 'Articolo'],
      ['codice', 'Codice'],
      ['quantita', 'Q.tà'],
      ['tipi', 'Tipi'],
    ] as const) {
      pagina.drawText(testo, { x: colonne[k], y, size: 8.5, font: c.grassetto, color: GRIGIO })
    }
    y -= 6
    pagina.drawLine({ start: { x: M, y }, end: { x: lp - M, y }, thickness: 0.8, color: NERO })
    y -= 14
  }
  intestazione(false)
  for (const r of righe) {
    if (y < M + 20) {
      pagina = pdf.addPage([lp, hp])
      y = hp - M
      intestazione(true)
    }
    pagina.drawText(taglia(c, r.articolo.nome, c.normale, 9.5, colonne.codice - colonne.articolo - 8), { x: colonne.articolo, y, size: 9.5, font: c.normale, color: NERO })
    pagina.drawText(taglia(c, r.articolo.codice ?? '', c.normale, 9, colonne.quantita - colonne.codice - 8), { x: colonne.codice, y, size: 9, font: c.normale, color: GRIGIO })
    const q = c.t(String(r.quantita))
    pagina.drawText(q, { x: colonne.tipi - 14 - c.grassetto.widthOfTextAtSize(q, 10), y, size: 10, font: c.grassetto, color: NERO })
    pagina.drawText(taglia(c, r.voci.join(', '), c.normale, 9, lp - M - colonne.tipi), { x: colonne.tipi, y, size: 9, font: c.normale, color: NERO })
    y -= 6
    pagina.drawLine({ start: { x: M, y }, end: { x: lp - M, y }, thickness: 0.4, color: LINEA })
    y -= 13
  }
  if (!righe.length) {
    pagina.drawText(c.t('Nessun tipo è collegato a un articolo del magazzino.'), { x: M, y, size: 9.5, font: c.normale, color: GRIGIO })
    y -= 19
  }
  if (mancanti.length) {
    y -= 10
    if (y < M + 40) {
      pagina = pdf.addPage([lp, hp])
      y = hp - M
    }
    pagina.drawText(c.t('Da scegliere (tipi senza articolo del magazzino)'), { x: M, y, size: 10, font: c.grassetto, color: rgb(0.7, 0.33, 0.04) })
    y -= 16
    for (const x of mancanti) {
      if (y < M) {
        pagina = pdf.addPage([lp, hp])
        y = hp - M
      }
      pagina.drawText(taglia(c, `${x.voce.sigla} · ${x.voce.nome} · ${quantitaVoce(x.voce, x.quantita)}`, c.normale, 9.5, lp - 2 * M), { x: M, y, size: 9.5, font: c.normale, color: NERO })
      y -= 15
    }
  }
  const pagine = pdf.getPageCount()
  pdf.getPages().forEach((p, i) => {
    if (i === 0) return
    const testo = `Pagina ${i + 1} di ${pagine}`
    p.drawText(testo, { x: p.getWidth() - 40 - c.normale.widthOfTextAtSize(testo, 7.5), y: 20, size: 7.5, font: c.normale, color: GRIGIO })
  })
}

export function nomeFile(d: DatiStampa, estensione: 'pdf' | 'png'): string {
  const base = ['Planimetria', d.nome, d.lavoro ? `#${d.lavoro.numero}` : null].filter(Boolean).join(' - ')
  return `${base.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)}.${estensione}`
}
