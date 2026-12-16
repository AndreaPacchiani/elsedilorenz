import { ChevronLeft, Download, Share2, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Chips } from '../../components/ui/Chips'
import { Pulsante } from '../../components/ui/Pulsante'
import { messaggioErrore } from '../inventario/azioni'
import type { LavoroCompleto } from '../lavori/dati'
import { ePiatta, haAllestimento } from './allestimento'
import type { Documento } from './modello'

type Scelta = 'A4' | 'A3' | 'PNG'

type Props = {
  nome: string
  doc: Documento
  lavoro: LavoroCompleto | null
  sfondoUrl: string | null
  misure: boolean
  indietro: () => void
}

/** Esportazione in PDF (A4 o A3) o immagine PNG: scarica o condividi */
export function Esportazione({ nome, doc, lavoro, sfondoUrl, misure, indietro }: Props) {
  const [scelta, setScelta] = useState<Scelta>('A4')
  const [occupato, setOccupato] = useState<'scarica' | 'condividi' | null>(null)
  const conAllestimento = haAllestimento(doc)
  const [allestimento, setAllestimento] = useState(true)
  const salgono = doc.elementi.some((e) => e.tipo === 'struttura' && !ePiatta(e))

  async function file(): Promise<File> {
    const f = await import('./creaFile')
    const dati = {
      nome,
      doc,
      sfondoUrl,
      misure,
      allestimento: conAllestimento && allestimento,
      lavoro: lavoro
        ? { numero: lavoro.numero, nome: lavoro.nome, cliente: lavoro.cliente?.ragione_sociale ?? null, luogo: lavoro.luogo, data: lavoro.data_evento }
        : null,
    }
    if (scelta === 'PNG') return new File([await f.creaPng(dati)], f.nomeFile(dati, 'png'), { type: 'image/png' })
    const byte = await f.creaPdfPlanimetria(dati, scelta)
    return new File([byte as BlobPart], f.nomeFile(dati, 'pdf'), { type: 'application/pdf' })
  }

  async function scarica() {
    setOccupato('scarica')
    try {
      const f = await file()
      const url = URL.createObjectURL(f)
      const a = document.createElement('a')
      a.href = url
      a.download = f.name
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (e) {
      toast.error(`File non creato: ${messaggioErrore(e)}`)
    } finally {
      setOccupato(null)
    }
  }

  const puoCondividere = typeof navigator !== 'undefined' && 'canShare' in navigator
  async function condividi() {
    setOccupato('condividi')
    try {
      const f = await file()
      if (!navigator.canShare?.({ files: [f] })) {
        toast.error('Questo dispositivo non condivide file: usa «Scarica»')
        return
      }
      await navigator.share({ files: [f], title: nome })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) toast.error(`Non condiviso: ${messaggioErrore(e)}`)
    } finally {
      setOccupato(null)
    }
  }

  return (
    <div className="px-4 pt-1 pb-4">
      <div className="mb-3 flex items-center gap-1">
        <button type="button" onClick={indietro} aria-label="Indietro" className="-ml-2 flex size-10 items-center justify-center rounded-full text-primario active:bg-superficie-2">
          <ChevronLeft className="size-6" />
        </button>
        <h2 className="text-xl font-bold">Esporta</h2>
      </div>
      <Chips
        etichetta="Formato"
        opzioni={[
          { valore: 'A4', etichetta: 'PDF A4' },
          { valore: 'A3', etichetta: 'PDF A3' },
          { valore: 'PNG', etichetta: 'Immagine PNG' },
        ]}
        valore={scelta}
        cambia={setScelta}
      />
      <p className="mt-3 text-[14px] text-testo-tenue">
        {scelta === 'PNG'
          ? 'Immagine da mandare in chat o inserire in altri documenti, con nome, lavoro e scala grafica.'
          : `Pagina ${scelta} con il disegno a una scala tonda (1:100, 1:200…), il cartiglio con lavoro e cliente e la scala grafica.`}
        {conAllestimento && allestimento ? (scelta === 'PNG' ? ' Accanto al disegno, la legenda.' : ` Accanto al disegno la legenda; nelle pagine dopo, ${salgono ? 'le strutture viste di lato e ' : ''}il materiale dell’allestimento.`) : ''}
      </p>
      {conAllestimento && (
        <label className="mt-3 flex items-center gap-3 rounded-xl bg-superficie-2 px-3 py-2.5 text-[15px]">
          <input type="checkbox" className="size-5 accent-primario" checked={allestimento} onChange={(e) => setAllestimento(e.target.checked)} />
          Americane, luci, audio e video, con la legenda
        </label>
      )}
      {!doc.scalaVerificata && (
        <p className="mt-3 flex gap-2 rounded-xl bg-fuori/12 p-3 text-sm text-fuori">
          <TriangleAlert className="size-5 shrink-0" />
          La scala non è verificata: nel file le misure saranno indicate come indicative e non ci sarà la scala grafica.
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <Pulsante variante="secondario" className="flex-1" icona={<Download className="size-5" />} caricamento={occupato === 'scarica'} disabled={!!occupato} onClick={() => void scarica()}>
          Scarica
        </Pulsante>
        {puoCondividere && (
          <Pulsante className="flex-1" icona={<Share2 className="size-5" />} caricamento={occupato === 'condividi'} disabled={!!occupato} onClick={() => void condividi()}>
            Condividi
          </Pulsante>
        )}
      </div>
    </div>
  )
}
