import { Camera, FileImage } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Pulsante } from '../../components/ui/Pulsante'
import { messaggioErrore } from '../inventario/azioni'
import { apriPdf, ePdf, preparaImmagine, type ImmaginePronta } from './importa'

type Props = {
  /** mostra «Scatta foto» (fotocamera posteriore) */
  fotocamera?: boolean
  /** accetta anche i PDF */
  pdf?: boolean
  scelta: (img: ImmaginePronta) => void
  testoFile?: string
}

/**
 * Scelta dell'immagine di riferimento: foto scattata, immagine o PDF
 * (di un PDF con più pagine si sceglie la pagina).
 */
export function SceltaImmagine({ fotocamera = false, pdf = true, scelta, testoFile = 'Scegli file' }: Props) {
  const inputFoto = useRef<HTMLInputElement>(null)
  const inputFile = useRef<HTMLInputElement>(null)
  const [occupato, setOccupato] = useState(false)
  const [documento, setDocumento] = useState<Awaited<ReturnType<typeof apriPdf>> | null>(null)

  // uscendo (o cambiando file) il PDF aperto si chiude
  useEffect(() => () => documento?.chiudi(), [documento])

  async function file(f: File | undefined) {
    if (!f) return
    setOccupato(true)
    try {
      if (ePdf(f)) {
        if (!pdf) throw new Error('Qui serve un’immagine, non un PDF')
        const d = await apriPdf(f)
        if (d.pagine === 1) {
          scelta(await d.pagina(1))
          d.chiudi()
        } else setDocumento(d)
      } else scelta(await preparaImmagine(f))
    } catch (e) {
      toast.error(messaggioErrore(e))
    } finally {
      setOccupato(false)
    }
  }

  async function pagina(n: number) {
    if (!documento) return
    setOccupato(true)
    try {
      scelta(await documento.pagina(n))
      setDocumento(null)
    } catch (e) {
      toast.error(messaggioErrore(e))
    } finally {
      setOccupato(false)
    }
  }

  if (documento) {
    const n = Math.min(documento.pagine, 60)
    return (
      <div>
        <p className="mb-2 font-semibold">Il PDF ha {documento.pagine} pagine: quale usare?</p>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: n }, (_, i) => (
            <button
              key={i}
              type="button"
              disabled={occupato}
              onClick={() => void pagina(i + 1)}
              className="h-12 rounded-xl bg-superficie-2 font-semibold tabular-nums active:bg-testo/15 disabled:opacity-40"
            >
              {i + 1}
            </button>
          ))}
        </div>
        {documento.pagine > n && <p className="mt-2 text-sm text-testo-tenue">Si possono scegliere le prime {n} pagine.</p>}
        <Pulsante variante="fantasma" className="mt-2 -ml-3" disabled={occupato} onClick={() => setDocumento(null)}>
          Scegli un altro file
        </Pulsante>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      <input ref={inputFoto} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void file(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
      <input
        ref={inputFile}
        type="file"
        accept={pdf ? 'image/*,application/pdf,.pdf' : 'image/*'}
        hidden
        onChange={(e) => void file(e.target.files?.[0]).finally(() => (e.target.value = ''))}
      />
      {fotocamera && (
        <Pulsante className="flex-1" icona={<Camera className="size-5" />} caricamento={occupato} onClick={() => inputFoto.current?.click()}>
          Scatta foto
        </Pulsante>
      )}
      <Pulsante
        className="flex-1"
        variante={fotocamera ? 'secondario' : 'primario'}
        icona={<FileImage className="size-5" />}
        caricamento={occupato && !fotocamera}
        disabled={occupato}
        onClick={() => inputFile.current?.click()}
      >
        {testoFile}
      </Pulsante>
    </div>
  )
}
