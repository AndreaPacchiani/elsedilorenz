/**
 * Preparazione dell'immagine di riferimento (foto, mappa, planimetria).
 * Tutto sul telefono: l'immagine diventa un JPEG di al massimo 4096 px di
 * lato e sotto i 5 MB (limite del bucket "foto"). Un PDF diventa
 * l'immagine della pagina scelta (pdf.js, scaricato solo quando serve).
 */

const LATO_MASSIMO = 4096
const PESO_MASSIMO = 4.8 * 1024 * 1024

export type ImmaginePronta = { blob: Blob; larghezza: number; altezza: number; url: string }

function canvasDaSorgente(sorgente: CanvasImageSource, larghezza: number, altezza: number, lato = LATO_MASSIMO): HTMLCanvasElement {
  const k = Math.min(1, lato / Math.max(larghezza, altezza))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(larghezza * k))
  canvas.height = Math.max(1, Math.round(altezza * k))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Il dispositivo non riesce a elaborare l’immagine')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(sorgente, 0, 0, canvas.width, canvas.height)
  return canvas
}

async function jpeg(canvas: HTMLCanvasElement): Promise<ImmaginePronta> {
  let c = canvas
  for (const qualita of [0.86, 0.78, 0.7, 0.6]) {
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', qualita))
    if (!blob) throw new Error('Il dispositivo non riesce a elaborare l’immagine')
    if (blob.size <= PESO_MASSIMO) return { blob, larghezza: c.width, altezza: c.height, url: URL.createObjectURL(blob) }
    // ancora troppo pesante: si rimpicciolisce un po' e si riprova
    c = canvasDaSorgente(c, c.width, c.height, Math.round(Math.max(c.width, c.height) * 0.8))
  }
  throw new Error('Immagine troppo pesante anche dopo la compressione')
}

/** Foto o immagine (JPEG, PNG, WebP, HEIC dove il browser lo legge) */
export async function preparaImmagine(file: File): Promise<ImmaginePronta> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return await jpeg(canvasDaSorgente(img, img.naturalWidth, img.naturalHeight))
  } catch (e) {
    if (e instanceof Error && /dispositivo|pesante/.test(e.message)) throw e
    throw new Error('Formato non supportato: usa una foto JPEG o PNG, oppure un PDF')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function ePdf(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

type Pdf = { pagine: number; pagina: (n: number) => Promise<ImmaginePronta>; chiudi: () => void }

/** Apre un PDF: numero di pagine e immagine di una pagina */
export async function apriPdf(file: File): Promise<Pdf> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const caricamento = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  let doc
  try {
    doc = await caricamento.promise
  } catch (e) {
    void caricamento.destroy()
    if (e instanceof Error && e.name === 'PasswordException') throw new Error('Il PDF è protetto da password')
    throw new Error('PDF non leggibile')
  }
  return {
    pagine: doc.numPages,
    async pagina(n: number) {
      const p = await doc.getPage(n)
      const base = p.getViewport({ scale: 1 })
      const scala = Math.min(4, LATO_MASSIMO / Math.max(base.width, base.height))
      const vista = p.getViewport({ scale: scala })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(vista.width)
      canvas.height = Math.round(vista.height)
      // pdf.js disegna la pagina su fondo bianco
      await p.render({ canvas, viewport: vista }).promise
      p.cleanup()
      return jpeg(canvas)
    },
    chiudi: () => void caricamento.destroy(),
  }
}
