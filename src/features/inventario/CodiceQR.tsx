import { Download } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'

/**
 * QR del codice (es. LUC-0001-03). Contiene solo il codice, non un
 * indirizzo web: così lo legge lo scanner dell'app e resta valido anche
 * se cambia il dominio dell'app (vedi docs/PROGETTO.md).
 */

/** Etichetta PNG: QR grande con sotto il codice e il nome, pronta da stampare */
async function creaEtichetta(codice: string, descrizione: string): Promise<string> {
  const qr = document.createElement('canvas')
  await QRCode.toCanvas(qr, codice, { width: 560, margin: 2, errorCorrectionLevel: 'M' })

  const canvas = document.createElement('canvas')
  canvas.width = 600
  canvas.height = 740
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(qr, 20, 10)
  ctx.fillStyle = '#000000'
  ctx.textAlign = 'center'
  ctx.font = 'bold 52px ui-monospace, Menlo, Consolas, monospace'
  ctx.fillText(codice, 300, 640, 560)
  ctx.font = '30px system-ui, sans-serif'
  ctx.fillText(descrizione, 300, 700, 560)
  return canvas.toDataURL('image/png')
}

export function CodiceQR({ codice, descrizione }: { codice: string; descrizione: string }) {
  const [svg, setSvg] = useState('')

  useEffect(() => {
    let attivo = true
    QRCode.toString(codice, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then((s) => attivo && setSvg(s))
      .catch(() => attivo && setSvg(''))
    return () => {
      attivo = false
    }
  }, [codice])

  async function scarica() {
    try {
      const url = await creaEtichetta(codice, descrizione)
      const a = document.createElement('a')
      a.href = url
      a.download = `${codice}.png`
      a.click()
    } catch {
      toast.error('Non sono riuscito a creare l\'etichetta')
    }
  }

  return (
    <Scheda titolo="Codice QR">
      <div className="flex items-center gap-4">
        <div
          className="size-32 shrink-0 overflow-hidden rounded-xl bg-white p-1 [&>svg]:size-full"
          role="img"
          aria-label={`QR del codice ${codice}`}
          // SVG generato dalla libreria a partire dal solo codice
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-mono text-lg font-bold break-all">{codice}</p>
          <p className="text-sm text-testo-tenue">Inquadralo con Scansiona per aprire questa scheda.</p>
          <Pulsante variante="secondario" className="text-sm" icona={<Download className="size-4" />} onClick={() => void scarica()}>
            Scarica etichetta
          </Pulsante>
        </div>
      </div>
    </Scheda>
  )
}
