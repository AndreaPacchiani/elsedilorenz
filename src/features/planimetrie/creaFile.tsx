import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { formatData } from '../../lib/format'
import { pulitore } from '../preventivi/pdf'
import { contaVoci, dettaglioStruttura, ePiatta, materiale, problemiGiunti, quantitaVoce, testoAltezze, vociOrdinate, type ContoVoce } from './allestimento'
import { Disegno } from './Disegno'
import { FiancoFermo } from './DisegnoLato'
import { puntiElemento, riquadro, riquadroDocumento, trovaVoce, type Documento, type Riquadro, type Struttura, type Voce } from './modello'
import { SimboloNormale } from './Simboli'
import type { V3 } from './americane/spazio'
import { asseVista, misureVista, type Fianco } from './vistaDiLato'

/**
 * File della planimetria (PDF e PNG), creati sul telefono.
 * Il disegno diventa un'immagine nitida: nel PDF almeno 150 pixel per metro
 * (in tessere, così si può ingrandire anche una pianta di 50 × 40 m) e
 * pagine di dettaglio della zona dell'allestimento. Va a una scala tonda
 * (1:50, 1:100, 1:200…) con la
 * scala grafica, solo se la scala è stata verificata.
 * Con l'allestimento: legenda accanto al disegno e, nel PDF, le pagine con
 * le strutture che salgono viste di lato (dall'alto sono solo una riga) e
 * quelle con il materiale che serve dal magazzino.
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

/** Testo SVG di tutto il disegno nel riquadro b, largo W × H pixel */
function svgDisegno(d: DatiStampa, b: Riquadro, W: number, H: number, pxPerM: number, ui: number): string {
  return markup(
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`${b.minX} ${b.minY} ${b.maxX - b.minX} ${b.maxY - b.minY}`}>
      <Disegno doc={d.doc} pxPerM={pxPerM} ui={ui} misure={d.misure} allestimento={d.allestimento} />
    </svg>,
  )
}

/**
 * Un pezzo (tessera) del disegno su una tela: i pixel da (px, py), larghezza
 * w × h, alla densità pxPerM. Lo stesso SVG per tutte le tessere: cambia solo
 * la finestra. Così il disegno può avere molti più pixel di quanti ne regge
 * una tela sola (sul telefono ~16 milioni).
 */
async function tessera(svg: string, b: Riquadro, pxPerM: number, sfondo: Sfondo | null, px: number, py: number, w: number, h: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, w)
  canvas.height = Math.max(1, h)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Il dispositivo non riesce a creare il file')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  if (sfondo) {
    const s = sfondo.s
    ctx.globalAlpha = s.opacita
    ctx.drawImage(sfondo.img, (s.x - b.minX) * pxPerM - px, (s.y - b.minY) * pxPerM - py, s.larghezzaPx * s.metriPerPixel * pxPerM, s.altezzaPx * s.metriPerPixel * pxPerM)
    ctx.globalAlpha = 1
  }
  const finestra = `${b.minX + px / pxPerM} ${b.minY + py / pxPerM} ${w / pxPerM} ${h / pxPerM}`
  const testo = svg.replace(/^<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${finestra}">`)
  const url = URL.createObjectURL(new Blob([testo], { type: 'image/svg+xml' }))
  try {
    ctx.drawImage(await caricaImmagine(url), 0, 0, canvas.width, canvas.height)
  } finally {
    URL.revokeObjectURL(url)
  }
  return canvas
}

type Sfondo = { img: ImageBitmap; s: NonNullable<Documento['sfondo']> }

async function sfondoDa(d: DatiStampa): Promise<Sfondo | null> {
  const s = d.doc.sfondo
  if (!s || !s.visibile || !d.sfondoUrl) return null
  const img = await caricaSfondo(d.sfondoUrl)
  return img ? { img, s } : null
}

/** Disegno (con l'immagine di riferimento sotto) su una tela di pixel */
async function rasterizza(d: DatiStampa, b: Riquadro, pxPerM: number, ui: number): Promise<{ canvas: HTMLCanvasElement; conSfondo: boolean }> {
  const W = Math.max(1, Math.round((b.maxX - b.minX) * pxPerM))
  const H = Math.max(1, Math.round((b.maxY - b.minY) * pxPerM))
  const sfondo = await sfondoDa(d)
  try {
    const canvas = await tessera(svgDisegno(d, b, W, H, pxPerM, ui), b, pxPerM, sfondo, 0, 0, W, H)
    return { canvas, conSfondo: !!sfondo }
  } finally {
    sfondo?.img.close()
  }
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
  // più pixel che si può su una tela sola (sul telefono il limite è ~16 milioni,
  // con la legenda e il cartiglio): per ingrandire molto è meglio il PDF
  const pxPerM = Math.min(400, Math.sqrt(12e6 / (L * H)))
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
/**
 * Pixel per metro del disegno nel PDF: almeno 150 (un pixel ≈ 7 mm), anche
 * quando sulla carta la pianta è piccola (1:250…): ingrandendo il PDF le
 * sigle e i simboli restano leggibili. Il disegno va in tessere da 4000 px,
 * al massimo 48 milioni di pixel per pagina.
 */
const PX_PER_M_PDF = 150
const PX_PAGINA = 48e6
const TESSERA = 4000
/** Le pagine di dettaglio non vanno oltre 1:100 (se serve, più pagine) */
const SCALA_DETTAGLIO = 100
const MARGINE = 28
const CARTIGLIO = 60

type Impaginazione = { formato: Formato; lp: number; hp: number; areaL: number; areaH: number; legenda: number }

/** Pagina orientata come il disegno, con lo spazio per il disegno (e la legenda) */
function impagina(formato: Formato, L: number, H: number, legenda: number): Impaginazione {
  const [lato1, lato2] = PAGINE[formato]
  const [lp, hp] = L >= H ? [lato1, lato2] : [lato2, lato1]
  return { formato, lp, hp, areaL: lp - 2 * MARGINE - (legenda ? legenda + 12 : 0), areaH: hp - 2 * MARGINE - CARTIGLIO - 8, legenda }
}

/** Il denominatore di scala più piccolo con cui L × H metri stanno nell'area */
const scalaMinima = (L: number, H: number, p: Impaginazione) => Math.max((L * 1000 * PT_PER_MM) / p.areaL, (H * 1000 * PT_PER_MM) / p.areaH)
const scalaTonda = (n: number) => SCALE.find((s) => s >= n - 1e-6) ?? Math.ceil(n)

export async function creaPdfPlanimetria(d: DatiStampa, formato: Formato): Promise<Uint8Array> {
  const b = riquadroStampa(d)
  const L = b.maxX - b.minX
  const H = b.maxY - b.minY
  const legenda = righeLegenda(d)
  const pag = impagina(formato, L, H, legenda.length ? (formato === 'A4' ? 170 : 220) : 0)
  // scala: 1 m sulla carta = 1000/N mm
  const nMin = scalaMinima(L, H, pag)
  const N = d.doc.scalaVerificata ? scalaTonda(nMin) : nMin

  const pdf = await PDFDocument.create()
  pdf.setTitle(d.nome)
  pdf.setCreator('Magazzino Service')
  const normale = await pdf.embedFont(StandardFonts.Helvetica)
  const grassetto = await pdf.embedFont(StandardFonts.HelveticaBold)
  const c: Caratteri = { normale, grassetto, t: pulitore(normale) }

  const sfondo = await sfondoDa(d)
  try {
    const dett = dettagli(d, formato, N)
    const vista = await paginaDisegno(pdf, d, b, N, pag, sfondo, c, d.nome)
    if (dett.riquadri.length) cornici(vista, b, dett.riquadri, c)
    if (legenda.length) {
      const x0 = pag.lp - MARGINE - pag.legenda
      const yC = MARGINE + CARTIGLIO
      vista.pagina.drawLine({ start: { x: x0 - 6, y: pag.hp - MARGINE }, end: { x: x0 - 6, y: yC + 8 }, thickness: 0.6, color: rgb(0.8, 0.82, 0.85) })
      await disegnaLegenda(pdf, vista.pagina, legenda, { x: x0, yAlto: pag.hp - MARGINE, yBasso: yC + 8, larghezza: pag.legenda, ...c })
    }
    for (const [i, r] of dett.riquadri.entries()) {
      const pd = impagina(formato, r.maxX - r.minX, r.maxY - r.minY, 0)
      await paginaDisegno(pdf, d, r, dett.N, pd, sfondo, c, `${d.nome} · Dettaglio ${i + 1} di ${dett.riquadri.length}`)
    }
    if (d.allestimento) await pagineFianchi(pdf, d, formato, c)
    if (legenda.length) await pagineMateriale(pdf, d, formato, c)
  } finally {
    sfondo?.img.close()
  }

  const pagine = pdf.getPageCount()
  pdf.getPages().forEach((p, i) => {
    if (i === 0) return
    const testo = `Pagina ${i + 1} di ${pagine}`
    p.drawText(testo, { x: p.getWidth() - 40 - normale.widthOfTextAtSize(testo, 7.5), y: 20, size: 7.5, font: normale, color: rgb(0.38, 0.42, 0.48) })
  })
  return pdf.save()
}

type Vista = { pagina: PDFPage; x: number; yAlto: number; ptPerM: number }

/** Una pagina col disegno del riquadro b alla scala 1:N, e il cartiglio */
async function paginaDisegno(pdf: PDFDocument, d: DatiStampa, b: Riquadro, N: number, pag: Impaginazione, sfondo: Sfondo | null, c: Caratteri, titolo: string): Promise<Vista> {
  const L = b.maxX - b.minX
  const H = b.maxY - b.minY
  const ptPerM = (1000 / N) * PT_PER_MM
  const pagina = pdf.addPage([pag.lp, pag.hp])
  const x = MARGINE + (pag.areaL - L * ptPerM) / 2
  const yAlto = pag.hp - MARGINE - (pag.areaH - H * ptPerM) / 2

  // densità: quella della stampa a 200 dpi, ma almeno PX_PER_M_PDF (per ingrandire)
  let pxPerM = Math.max((ptPerM * 200) / 72, PX_PER_M_PDF)
  if (L * H * pxPerM * pxPerM > PX_PAGINA) pxPerM = Math.sqrt(PX_PAGINA / (L * H))
  const pxPerPt = pxPerM / ptPerM
  const W = Math.max(1, Math.round(L * pxPerM))
  const Hpx = Math.max(1, Math.round(H * pxPerM))
  const svg = svgDisegno(d, b, W, Hpx, pxPerM, 0.75 * pxPerPt)
  for (let py = 0; py < Hpx; py += TESSERA) {
    for (let px = 0; px < W; px += TESSERA) {
      // un pixel in più che si sovrappone alla tessera accanto: niente righe bianche tra i pezzi
      const w = Math.min(TESSERA + 1, W - px)
      const h = Math.min(TESSERA + 1, Hpx - py)
      const tela = await tessera(svg, b, pxPerM, sfondo, px, py, w, h)
      const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', 0.92))
      // la tela si libera subito (sul telefono la memoria per le tele è poca)
      tela.width = 0
      tela.height = 0
      if (!blob) throw new Error('Il dispositivo non riesce a creare il PDF')
      const byte = new Uint8Array(await blob.arrayBuffer())
      // JPEG: pdf-lib lo mette così com'è (un PNG lo decodifica in JavaScript, lento sul telefono)
      const img = await pdf.embedJpg(byte)
      pagina.drawImage(img, { x: x + px / pxPerPt, y: yAlto - (py + h) / pxPerPt, width: w / pxPerPt, height: h / pxPerPt })
    }
  }
  cartiglio(pagina, d, pag, N, ptPerM, c, titolo)
  return { pagina, x, yAlto, ptPerM }
}

function cartiglio(pagina: PDFPage, d: DatiStampa, pag: Impaginazione, N: number, ptPerM: number, c: Caratteri, titolo: string) {
  const NERO = rgb(0.07, 0.09, 0.13)
  const GRIGIO = rgb(0.38, 0.42, 0.48)
  const { lp } = pag
  const yC = MARGINE + CARTIGLIO
  pagina.drawLine({ start: { x: MARGINE, y: yC }, end: { x: lp - MARGINE, y: yC }, thickness: 0.6, color: rgb(0.8, 0.82, 0.85) })
  const [riga1, riga2] = righeLavoro(d)
  const maxTesto = lp * 0.55
  pagina.drawText(taglia(c, titolo, c.grassetto, 14, maxTesto), { x: MARGINE, y: yC - 20, size: 14, font: c.grassetto, color: NERO })
  if (riga1) pagina.drawText(taglia(c, riga1, c.normale, 9.5, maxTesto), { x: MARGINE, y: yC - 35, size: 9.5, font: c.normale, color: NERO })
  if (riga2) pagina.drawText(taglia(c, riga2, c.normale, 9, maxTesto), { x: MARGINE, y: yC - 48, size: 9, font: c.normale, color: GRIGIO })

  const destra = lp - MARGINE
  const scriviDestra = (s: string, y: number, dim: number, font = c.normale, colore = NERO) => {
    const testo = c.t(s)
    pagina.drawText(testo, { x: destra - font.widthOfTextAtSize(testo, dim), y, size: dim, font, color: colore })
  }
  if (d.doc.scalaVerificata) {
    scriviDestra(`Scala 1:${numero(N)} (stampa ${pag.formato} al 100%)`, yC - 18, 10, c.grassetto)
    const lm = lunghezzaScala(40 / ptPerM, 160 / ptPerM)
    const lpt = lm * ptPerM
    const yb = yC - 38
    for (let i = 0; i < 4; i++) {
      pagina.drawRectangle({ x: destra - lpt + (lpt / 4) * i, y: yb, width: lpt / 4, height: 5, color: i % 2 ? rgb(1, 1, 1) : NERO })
    }
    pagina.drawRectangle({ x: destra - lpt, y: yb, width: lpt, height: 5, borderColor: NERO, borderWidth: 0.6 })
    pagina.drawText('0', { x: destra - lpt, y: yb - 9, size: 7.5, font: c.normale, color: NERO })
    scriviDestra(`${numero(lm)} m`, yb - 9, 7.5)
  } else {
    scriviDestra('Scala non verificata: misure indicative', yC - 18, 10, c.grassetto, rgb(0.7, 0.33, 0.04))
    scriviDestra('Imposta la scala con una misura nota per avere le misure reali', yC - 31, 8, c.normale, GRIGIO)
  }
  scriviDestra(`Creata il ${oggi()}`, MARGINE + 2, 7.5, c.normale, GRIGIO)
}

/**
 * Pagine di dettaglio: quando la pianta intera è grande (es. 50 × 40 m a
 * 1:250) la zona dell'allestimento (palco, americane, apparecchi; senza
 * allestimento tutto il disegno) si ristampa più grande, fino a 1:100. Se a
 * 1:100 non sta in una pagina si divide in più pagine, solo dove c'è qualcosa.
 * Nessuna pagina se la pianta intera è già abbastanza grande.
 */
function dettagli(d: DatiStampa, formato: Formato, N: number): { N: number; riquadri: Riquadro[] } {
  const nessuno = { N, riquadri: [] }
  const doc = d.allestimento ? d.doc : senzaAllestimento(d.doc)
  const allestimento = doc.elementi.filter((e) => e.livello === 'allestimento')
  const contenuto = allestimento.length ? allestimento : doc.elementi
  const r0 = riquadro(contenuto.flatMap(puntiElemento))
  if (!r0) return nessuno
  const m = 1 // un metro attorno
  const rc = { minX: r0.minX - m, minY: r0.minY - m, maxX: r0.maxX + m, maxY: r0.maxY + m }
  const Lc = rc.maxX - rc.minX
  const Hc = rc.maxY - rc.minY
  const pag = impagina(formato, Lc, Hc, 0)
  const nIntera = scalaTonda(scalaMinima(Lc, Hc, pag))
  const Nd = Math.min(nIntera, SCALA_DETTAGLIO)
  // la pianta intera è già (quasi) a quella scala: i dettagli non aggiungono niente
  if (Nd > N / 1.6) return nessuno
  if (nIntera <= SCALA_DETTAGLIO) return { N: Nd, riquadri: [rc] }

  const ptPerM = (1000 / Nd) * PT_PER_MM
  const tl = pag.areaL / ptPerM
  const th = pag.areaH / ptPerM
  const nx = Math.ceil(Lc / tl - 1e-6)
  const ny = Math.ceil(Hc / th - 1e-6)
  const x0 = (rc.minX + rc.maxX) / 2 - (nx * tl) / 2
  const y0 = (rc.minY + rc.maxY) / 2 - (ny * th) / 2
  const scatole = contenuto.map((e) => riquadro(puntiElemento(e))).filter((s): s is Riquadro => !!s)
  const riquadri: Riquadro[] = []
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const r = { minX: x0 + i * tl, minY: y0 + j * th, maxX: x0 + (i + 1) * tl, maxY: y0 + (j + 1) * th }
      if (scatole.some((s) => s.minX <= r.maxX && s.maxX >= r.minX && s.minY <= r.maxY && s.maxY >= r.minY)) riquadri.push(r)
    }
  }
  return { N: Nd, riquadri }
}

type VistaFianco = { s: Struttura; fianco: Fianco; u: V3; m: ReturnType<typeof misureVista> }

/** Le strutture che salgono o s'inclinano: di ognuna la vista davanti e, se ha profondità, quella di fianco */
function fianchi(doc: Documento): VistaFianco[] {
  return doc.elementi.flatMap((e) => {
    if (e.tipo !== 'struttura' || ePiatta(e)) return []
    const voce = trovaVoce(doc, e.voce)
    return (['davanti', 'fianco'] as const).flatMap((fianco): VistaFianco[] => {
      const u = asseVista(e, fianco)
      const m = misureVista(e, voce, u)
      return fianco === 'fianco' && m.maxU - m.minU < 0.5 ? [] : [{ s: e, fianco, u, m }]
    })
  })
}

/** Pagine con le strutture viste di lato, quattro per pagina e tutte alla stessa scala */
async function pagineFianchi(pdf: PDFDocument, d: DatiStampa, formato: Formato, c: Caratteri) {
  const viste = fianchi(d.doc)
  const PER_PAGINA = 4
  const SPAZIO = 14
  const TITOLO = 26
  // unità del disegno per punto: le scritte da 11-12 vengono di 9 punti, come nelle altre pagine
  const UNITA = 1.3
  const DENSITA = 2.4
  const [BORDO, SOPRA, SOTTO] = [66, 56, 38]
  const pagine = Math.ceil(viste.length / PER_PAGINA)
  for (let n = 0; n < pagine; n++) {
    const qui = viste.slice(n * PER_PAGINA, (n + 1) * PER_PAGINA)
    const pag = impagina(formato, 2, 1, 0)
    const colonne = qui.length > 1 ? 2 : 1
    const righe = qui.length > 2 ? 2 : 1
    const larga = (pag.lp - 2 * MARGINE - SPAZIO * (colonne - 1)) / colonne
    const alta = (pag.areaH - 14 - SPAZIO * (righe - 1)) / righe
    const [W, H] = [larga * UNITA, (alta - TITOLO) * UNITA]
    const nMin = Math.max(...qui.map(({ m }) => (1000 * PT_PER_MM * UNITA) / Math.min((W - 2 * BORDO) / Math.max(1, m.maxU - m.minU), (H - SOPRA - SOTTO) / (Math.max(m.cima, 1.5) - m.fondo))))
    const N = d.doc.scalaVerificata ? scalaTonda(Math.max(20, nMin)) : Math.max(20, nMin)
    const ptPerM = (1000 / N) * PT_PER_MM
    const pagina = pdf.addPage([pag.lp, pag.hp])
    for (const [i, { s, fianco, u, m }] of qui.entries()) {
      const x = MARGINE + (i % 2) * (larga + SPAZIO)
      const yAlto = pag.hp - MARGINE - Math.floor(i / 2) * (alta + SPAZIO)
      const voce = trovaVoce(d.doc, s.voce)
      const det = dettaglioStruttura(s, d.doc.voci)
      const pezzi = new Map<string, number>()
      for (const r of det.righe) if (r.sigla === voce?.sigla) pezzi.set(r.articolo.codice || r.articolo.nome, (pezzi.get(r.articolo.codice || r.articolo.nome) ?? 0) + r.quantita)
      pagina.drawText(taglia(c, `${s.nome}${voce ? ` · ${voce.sigla}` : ''} · ${fianco === 'davanti' ? 'davanti' : 'di fianco'}`, c.grassetto, 10.5, larga), { x, y: yAlto - 10, size: 10.5, font: c.grassetto, color: rgb(0.07, 0.09, 0.13) })
      // la freccia «↑» nei caratteri del PDF non c'è
      pagina.drawText(taglia(c, [`${testoAltezze(det.altezze).replace('↑ ', '')} da terra`, ...[...pezzi].map(([nome, q]) => `${q} × ${nome}`)].join(' · '), c.normale, 8, larga), { x, y: yAlto - 21, size: 8, font: c.normale, color: rgb(0.38, 0.42, 0.48) })
      const k = ptPerM * UNITA
      const v = { k, x: W / 2 - ((m.minU + m.maxU) / 2) * k, y: H - SOTTO + m.fondo * k }
      const svg = markup(<FiancoFermo doc={d.doc} s={s} u={u} l={W} h={H} v={v} />)
      const tela = await tessera(svg, { minX: 0, minY: 0, maxX: W, maxY: H }, DENSITA, null, 0, 0, Math.round(W * DENSITA), Math.round(H * DENSITA))
      const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', 0.92))
      tela.width = 0
      tela.height = 0
      if (!blob) throw new Error('Il dispositivo non riesce a creare il PDF')
      const img = await pdf.embedJpg(new Uint8Array(await blob.arrayBuffer()))
      pagina.drawImage(img, { x, y: yAlto - alta, width: larga, height: alta - TITOLO })
      pagina.drawRectangle({ x, y: yAlto - alta, width: larga, height: alta - TITOLO, borderColor: rgb(0.8, 0.82, 0.85), borderWidth: 0.6 })
    }
    pagina.drawText(c.t('Altezze del fondo dell’americana, da terra. Portate e campate vanno verificate da un tecnico abilitato, con le tabelle del produttore.'), { x: MARGINE, y: MARGINE + CARTIGLIO + 5, size: 7.5, font: c.normale, color: rgb(0.38, 0.42, 0.48) })
    cartiglio(pagina, d, pag, N, ptPerM, c, `${d.nome} · Viste di lato${pagine > 1 ? ` ${n + 1} di ${pagine}` : ''}`)
  }
}

/** Sulla pianta intera: dove sta ogni pagina di dettaglio, col suo numero */
function cornici(v: Vista, b: Riquadro, riquadri: Riquadro[], c: Caratteri) {
  const BLU = rgb(0.15, 0.39, 0.92)
  riquadri.forEach((r, i) => {
    const x0 = Math.max(r.minX, b.minX)
    const x1 = Math.min(r.maxX, b.maxX)
    const y0 = Math.max(r.minY, b.minY)
    const y1 = Math.min(r.maxY, b.maxY)
    if (x1 <= x0 || y1 <= y0) return
    const X = v.x + (x0 - b.minX) * v.ptPerM
    const alto = v.yAlto - (y0 - b.minY) * v.ptPerM
    const h = (y1 - y0) * v.ptPerM
    v.pagina.drawRectangle({ x: X, y: alto - h, width: (x1 - x0) * v.ptPerM, height: h, borderColor: BLU, borderWidth: 0.8, borderDashArray: [4, 3] })
    const n = String(i + 1)
    const ln = c.grassetto.widthOfTextAtSize(n, 8) + 6
    v.pagina.drawRectangle({ x: X, y: alto - 12, width: ln, height: 12, color: BLU })
    v.pagina.drawText(n, { x: X + 3, y: alto - 9, size: 8, font: c.grassetto, color: rgb(1, 1, 1) })
  })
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

/** Testo su più righe, ognuna che ci sta */
function aCapo(testo: string, ciSta: (s: string) => boolean): string[] {
  const righe: string[] = []
  for (const parola of testo.split(' ')) {
    const u = righe[righe.length - 1]
    if (u !== undefined && ciSta(`${u} ${parola}`)) righe[righe.length - 1] = `${u} ${parola}`
    else righe.push(parola)
  }
  return righe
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
  // quello che manca si scrive anche qui: chi carica guarda questo foglio
  const giunti = problemiGiunti(d.doc).flatMap((x) => aCapo(`${x.nome}: ${x.testi.join('. ')}`, (s) => c.normale.widthOfTextAtSize(c.t(s), 9.5) <= lp - 2 * M))
  if (giunti.length) {
    y -= 10
    if (y < M + 40) {
      pagina = pdf.addPage([lp, hp])
      y = hp - M
    }
    pagina.drawText(c.t('Giunti da sistemare: finché restano, la lista qui sopra non è giusta'), { x: M, y, size: 10, font: c.grassetto, color: rgb(0.8, 0.1, 0.1) })
    y -= 16
    for (const riga of giunti) {
      if (y < M) {
        pagina = pdf.addPage([lp, hp])
        y = hp - M
      }
      pagina.drawText(c.t(riga), { x: M, y, size: 9.5, font: c.normale, color: NERO })
      y -= 14
    }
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
}

export function nomeFile(d: DatiStampa, estensione: 'pdf' | 'png'): string {
  const base = ['Planimetria', d.nome, d.lavoro ? `#${d.lavoro.numero}` : null].filter(Boolean).join(' - ')
  return `${base.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)}.${estensione}`
}
