import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

/**
 * Lettore di codici QR e codici a barre.
 * - Android/Chrome: usa il lettore integrato nel telefono (veloce)
 * - iPhone e gli altri: usa ZXing in WebAssembly. Il file .wasm è dentro
 *   l'app (non scaricato da internet), così lo scanner funziona anche offline.
 */

export type CodiceLetto = { rawValue: string }
export type Rilevatore = { detect: (sorgente: HTMLVideoElement) => Promise<CodiceLetto[]> }

// QR delle nostre etichette + i codici a barre più usati dai produttori per i seriali
const FORMATI = ['qr_code', 'code_128', 'code_39', 'ean_13', 'data_matrix'] as const

type CostruttoreNativo = {
  new (opzioni: { formats: string[] }): Rilevatore
  getSupportedFormats: () => Promise<string[]>
}

let inPreparazione: Promise<Rilevatore> | null = null

async function crea(): Promise<Rilevatore> {
  const Nativo = (globalThis as { BarcodeDetector?: CostruttoreNativo }).BarcodeDetector
  if (Nativo) {
    try {
      const supportati = await Nativo.getSupportedFormats()
      const formati = FORMATI.filter((f) => supportati.includes(f))
      if (formati.includes('qr_code')) return new Nativo({ formats: formati })
    } catch {
      // lettore integrato non utilizzabile: si passa a ZXing
    }
  }

  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill')
  await prepareZXingModule({
    overrides: {
      locateFile: (percorso: string, prefisso: string) => (percorso.endsWith('.wasm') ? wasmUrl : prefisso + percorso),
    },
    fireImmediately: true,
  })
  return new BarcodeDetector({ formats: [...FORMATI] })
}

/** Prepara il lettore una sola volta e lo riusa */
export function preparaRilevatore(): Promise<Rilevatore> {
  inPreparazione ??= crea().catch((e) => {
    inPreparazione = null
    throw e
  })
  return inPreparazione
}
