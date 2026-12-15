import { useTorna } from '../../lib/torna'
import { ChevronLeft, Download, FileX, Printer, Share2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { messaggioErrore } from '../inventario/azioni'
import { useUrlFoto } from '../inventario/foto'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { creaDocumento, type Documento } from './documento'
import { useImpostazioni, usePreventivo } from './dati'

/** Anteprima del documento su "carta" bianca, uguale al PDF */
function Foglio({ doc, logo }: { doc: Documento; logo?: string }) {
  return (
    <article className="mx-auto max-w-[210mm] bg-white p-[12mm] text-[13px] leading-snug text-slate-900 shadow-xl sm:rounded-sm print:p-0 print:shadow-none">
      <header className="flex items-start justify-between gap-6">
        {logo ? (
          <img src={logo} alt="" className="max-h-16 max-w-[150px] object-contain" />
        ) : (
          <p className="text-xl font-bold text-violet-700">{doc.azienda.nome}</p>
        )}
        <div className="text-right text-[11px] text-slate-500">
          <p className="text-[13px] font-bold text-slate-900">{doc.azienda.nome}</p>
          {doc.azienda.righe.map((r, i) => (
            <p key={i}>{r}</p>
          ))}
        </div>
      </header>

      <h1 className="mt-8 text-2xl font-bold tracking-tight uppercase">{doc.titolo}</h1>
      <p className="mt-1 text-slate-500">{doc.dataEValidita}</p>

      <div className="mt-6 grid grid-cols-2 gap-5">
        <div>
          <p className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">Evento</p>
          {doc.evento.map((r, i) => (
            <p key={i} className={i === 0 ? 'font-bold' : ''}>
              {r}
            </p>
          ))}
        </div>
        {doc.cliente && (
          <div>
            <p className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">Spett.le</p>
            <p className="font-bold">{doc.cliente.nome}</p>
            {doc.cliente.righe.map((r, i) => (
              <p key={i}>{r}</p>
            ))}
          </div>
        )}
      </div>

      <table className="mt-6 w-full border-collapse">
        <thead>
          <tr className="bg-slate-100 text-[11px] text-slate-500">
            <th className="px-2 py-1.5 text-left font-bold">Descrizione</th>
            <th className="px-2 py-1.5 text-right font-bold">Q.tà</th>
            <th className="px-2 py-1.5 text-right font-bold whitespace-nowrap">€/giorno</th>
            <th className="px-2 py-1.5 text-right font-bold">{doc.intestazioneImporto}</th>
          </tr>
        </thead>
        <tbody>
          {doc.righe.map((r, i) => (
            <tr key={i} className="border-b border-slate-200 align-top break-inside-avoid">
              <td className="px-2 py-1.5">{r.descrizione}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{r.quantita}</td>
              <td className="px-2 py-1.5 text-right tabular-nums whitespace-nowrap">{r.prezzo}</td>
              <td className="px-2 py-1.5 text-right tabular-nums whitespace-nowrap">{r.importo}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 px-2 text-[12px] text-slate-500">{doc.durata}</p>

      <div className="mt-4 ml-auto w-full max-w-[290px] break-inside-avoid">
        {doc.totali.map((r) => (
          <div key={r.etichetta} className={r.forte ? 'mt-1 flex justify-between bg-slate-100 px-2 py-1.5 text-base font-bold' : 'flex justify-between px-2 py-0.5'}>
            <span className={r.forte ? 'uppercase' : 'text-slate-500'}>{r.etichetta}</span>
            <span className="tabular-nums">{r.valore}</span>
          </div>
        ))}
      </div>

      {doc.note && (
        <section className="mt-6 break-inside-avoid">
          <p className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">Note</p>
          <p className="whitespace-pre-line">{doc.note}</p>
        </section>
      )}
      {doc.pagamento && <p className="mt-4">{doc.pagamento}</p>}
      {doc.condizioni && (
        <section className="mt-4 break-inside-avoid">
          <p className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">Condizioni</p>
          <p className="text-[11px] whitespace-pre-line text-slate-500">{doc.condizioni}</p>
        </section>
      )}
      <div className="mt-10 ml-auto w-[200px] break-inside-avoid text-[11px] text-slate-500">
        Per accettazione (timbro e firma)
        <div className="mt-8 border-b border-slate-400" />
      </div>
    </article>
  )
}

export function StampaPreventivo() {
  const { id = '' } = useParams()
  const torna = useTorna()
  const preventivo = usePreventivo(id)
  const impostazioni = useImpostazioni()
  const logo = useUrlFoto(impostazioni.data?.logo_path)
  const [occupato, setOccupato] = useState<'scarica' | 'condividi' | null>(null)
  const p = preventivo.data
  const doc = useMemo(() => (p ? creaDocumento(p, impostazioni.data) : null), [p, impostazioni.data])

  async function file(): Promise<File> {
    const [{ creaPdf }, bytesLogo] = await Promise.all([
      import('./pdf'),
      logo.data ? fetch(logo.data).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null) : Promise.resolve(null),
    ])
    const byte = await creaPdf(doc!, bytesLogo)
    return new File([byte as BlobPart], doc!.nomeFile, { type: 'application/pdf' })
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
      toast.error(`PDF non creato: ${messaggioErrore(e)}`)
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
        toast.error('Questo dispositivo non condivide file: usa “Scarica”')
        return
      }
      await navigator.share({ files: [f], title: doc!.titolo })
    } catch (e) {
      // chiudere il menu di condivisione non è un errore
      if (!(e instanceof DOMException && e.name === 'AbortError')) toast.error(`Non condiviso: ${messaggioErrore(e)}`)
    } finally {
      setOccupato(null)
    }
  }

  const barra = (
    <div className="pt-safe sticky top-0 z-20 border-b border-bordo bg-sfondo/90 backdrop-blur-lg print:hidden">
      <div className="mx-auto flex max-w-3xl items-center gap-2 px-2 py-2">
        <button type="button" onClick={torna} aria-label="Indietro" className="flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2 lg:w-auto lg:gap-1 lg:pr-5 lg:pl-3">
          <ChevronLeft className="size-7" />
          <span className="hidden font-semibold lg:inline">Indietro</span>
        </button>
        <p className="min-w-0 flex-1 truncate font-semibold">{doc?.titolo ?? 'Preventivo'}</p>
        <button type="button" onClick={() => window.print()} disabled={!doc} aria-label="Stampa" className="hidden size-12 items-center justify-center gap-2 rounded-full text-primario active:bg-superficie-2 disabled:opacity-40 sm:flex lg:w-auto lg:px-5">
          <Printer className="size-6" />
          <span className="hidden font-semibold lg:inline">Stampa</span>
        </button>
      </div>
    </div>
  )

  if (preventivo.isError && !p) {
    return (
      <>
        {barra}
        <SchermataErrore errore={preventivo.error} riprova={() => void preventivo.refetch()} />
      </>
    )
  }
  if (p === null) {
    return (
      <>
        {barra}
        <StatoVuoto icona={<FileX />} titolo="Preventivo non trovato" />
      </>
    )
  }

  return (
    <div className="min-h-dvh bg-sfondo print:bg-white">
      {barra}
      {doc ? (
        <>
          {!impostazioni.data?.ragione_sociale && (
            <p className="mx-auto mt-3 max-w-[210mm] rounded-xl bg-fuori/15 px-4 py-3 text-sm text-fuori print:hidden">
              Mancano i dati della tua azienda: <Link to="/altro/azienda" className="font-semibold underline">compilali in Dati azienda</Link>.
            </p>
          )}
          <div className="py-4 sm:px-4 print:py-0">
            <Foglio doc={doc} logo={logo.data} />
          </div>
          <div className="pb-safe sticky bottom-0 border-t border-bordo bg-superficie/95 backdrop-blur-lg print:hidden">
            <div className="mx-auto flex max-w-3xl gap-2 px-4 py-3">
              <Pulsante variante="secondario" className="flex-1" icona={<Download className="size-5" />} caricamento={occupato === 'scarica'} disabled={!!occupato} onClick={() => void scarica()}>
                Scarica PDF
              </Pulsante>
              {puoCondividere && (
                <Pulsante className="flex-1" icona={<Share2 className="size-5" />} caricamento={occupato === 'condividi'} disabled={!!occupato} onClick={() => void condividi()}>
                  Condividi
                </Pulsante>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="mx-auto mt-4 h-[80vh] max-w-[210mm] animate-pulse bg-superficie" />
      )}
    </div>
  )
}
