import { Camera, Globe, ImageOff, ImagePlus, LoaderCircle, Search, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { inVista } from '../../lib/inVista'
import { colMouse } from '../../lib/mouse'
import { useOnline } from '../../lib/online'
import { descrizioneArticolo } from './dati'
import { crossOriginPer, eLinkEsterno, linkRicercaFoto, useCambiaFoto, useUrlFoto } from './foto'
import type { Articolo } from '../../types/database'

/** Controlla che il link porti davvero a un'immagine, caricandola */
function provaImmagine(link: string): Promise<boolean> {
  return new Promise((ok) => {
    const img = new Image()
    img.referrerPolicy = 'no-referrer'
    const timer = window.setTimeout(() => ok(false), 15_000)
    img.onload = () => {
      window.clearTimeout(timer)
      ok(img.naturalWidth > 0)
    }
    img.onerror = () => {
      window.clearTimeout(timer)
      ok(false)
    }
    img.src = link
  })
}

/** Foto a tutto schermo; si chiude toccandola */
function VistaIntera({ url, alt, chiudi }: { url: string; alt: string; chiudi: () => void }) {
  useEffect(() => {
    const tasto = (e: KeyboardEvent) => e.key === 'Escape' && chiudi()
    window.addEventListener('keydown', tasto)
    return () => window.removeEventListener('keydown', tasto)
  }, [chiudi])

  return (
    <div
      className="pt-safe pb-safe fixed inset-0 z-50 flex items-center justify-center bg-black/95"
      role="dialog"
      aria-modal
      aria-label={alt}
      onClick={chiudi}
    >
      <img src={url} alt={alt} referrerPolicy="no-referrer" crossOrigin={crossOriginPer(url)} className="max-h-full max-w-full object-contain" />
      <button
        type="button"
        aria-label="Chiudi"
        className="absolute right-3 top-[calc(env(safe-area-inset-top)+12px)] flex size-12 items-center justify-center rounded-full bg-white/15 text-white"
      >
        <X className="size-6" />
      </button>
    </div>
  )
}

function PannelloLink({ ricerca, salva, annulla, inCorso }: {
  ricerca: string
  salva: (link: string) => void
  annulla: () => void
  inCorso: boolean
}) {
  const [link, setLink] = useState('')
  const [errore, setErrore] = useState<string>()
  const [verifica, setVerifica] = useState(false)

  async function invia(e: FormEvent) {
    e.preventDefault()
    const pulito = link.trim()
    if (!/^https:\/\/\S+$/i.test(pulito)) {
      setErrore('Incolla un indirizzo che inizia con https://')
      return
    }
    setVerifica(true)
    const valida = await provaImmagine(pulito)
    setVerifica(false)
    if (!valida) {
      setErrore('Questo link non apre un\'immagine. Apri il menu sulla foto e scegli "Copia indirizzo immagine".')
      return
    }
    salva(pulito)
  }

  return (
    <form ref={inVista} onSubmit={invia} className="mt-4 space-y-3 rounded-xl bg-superficie-2 p-3">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-testo-tenue">
        <li>Cerca la foto ufficiale (meglio dal sito del produttore)</li>
        <li>{colMouse ? 'Clic destro' : 'Tieni premuto'} sull'immagine → <b>Copia indirizzo immagine</b></li>
        <li>Incollalo qui sotto</li>
      </ol>
      <a
        href={linkRicercaFoto(ricerca)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-superficie px-4 font-semibold text-primario active:brightness-110"
      >
        <Search className="size-5" />
        Cerca “{ricerca}”
      </a>
      <Campo
        etichetta="Indirizzo dell'immagine"
        type="url"
        inputMode="url"
        placeholder="https://…"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        value={link}
        onChange={(e) => {
          setLink(e.target.value)
          setErrore(undefined)
        }}
        errore={errore}
      />
      <div className="grid grid-cols-2 gap-2">
        <Pulsante variante="fantasma" onClick={annulla}>
          Annulla
        </Pulsante>
        <Pulsante type="submit" caricamento={verifica || inCorso} disabled={!link.trim()}>
          Usa questa
        </Pulsante>
      </div>
    </form>
  )
}

/** modificabile = false per i dipendenti: vedono la foto ma non la cambiano */
export function FotoArticolo({ articolo, modificabile = true }: { articolo: Articolo; modificabile?: boolean }) {
  const online = useOnline()
  const url = useUrlFoto(articolo.foto_path)
  const cambia = useCambiaFoto(articolo.id, articolo.foto_path)
  const inputFotocamera = useRef<HTMLInputElement>(null)
  const inputGalleria = useRef<HTMLInputElement>(null)
  const [mostraLink, setMostraLink] = useState(false)
  const [intera, setIntera] = useState(false)
  // link dell'immagine che non si è caricata (se il link cambia, si riprova)
  const [urlInErrore, setUrlInErrore] = useState<string>()
  const nonCaricata = !!url.data && urlInErrore === url.data

  // Testo per la ricerca della foto ufficiale: marca e modello, altrimenti il nome
  const ricerca = descrizioneArticolo(articolo) || articolo.nome

  function esegui(cambio: Parameters<typeof cambia.mutate>[0], messaggio: string) {
    cambia.mutate(cambio, {
      onSuccess: () => {
        toast.success(messaggio)
        setMostraLink(false)
      },
      onError: (e) => toast.error('Foto non salvata', { description: e instanceof Error ? e.message : undefined }),
    })
  }

  function fileScelto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // così si può riscegliere lo stesso file
    if (file) esegui({ tipo: 'file', file }, 'Foto salvata')
  }

  function rimuovi() {
    if (window.confirm('Vuoi togliere la foto da questo articolo?')) esegui({ tipo: 'rimuovi' }, 'Foto rimossa')
  }

  const haFoto = !!articolo.foto_path
  const occupato = cambia.isPending

  return (
    <Scheda className="overflow-hidden p-0">
      <div className="relative aspect-[4/3] bg-white lg:aspect-auto lg:h-88">
        {haFoto && url.data && !nonCaricata ? (
          <button type="button" className="size-full" onClick={() => setIntera(true)} aria-label="Ingrandisci foto">
            <img
              src={url.data}
              alt={articolo.nome}
              referrerPolicy="no-referrer"
              className="size-full object-contain"
              crossOrigin={crossOriginPer(url.data)}
              onError={() => setUrlInErrore(url.data)}
            />
          </button>
        ) : haFoto && (url.isPending || url.isFetching) && !nonCaricata ? (
          <div className="size-full animate-pulse bg-superficie-2" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 bg-superficie-2 text-testo-tenue">
            {haFoto ? <ImageOff className="size-10" /> : <Camera className="size-10" />}
            <span className="text-sm">
              {haFoto ? (online ? 'Immagine non raggiungibile' : 'Foto visibile solo con la connessione') : 'Nessuna foto'}
            </span>
          </div>
        )}

        {occupato && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white" role="status">
            <LoaderCircle className="size-8 animate-spin" aria-label="Salvataggio foto" />
          </div>
        )}
        {haFoto && eLinkEsterno(articolo.foto_path) && (
          <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
            <Globe className="size-3.5" /> Foto dal web
          </span>
        )}
      </div>

      {modificabile && <div className="p-3">
        {/* capture: apre direttamente la fotocamera posteriore */}
        <input ref={inputFotocamera} type="file" accept="image/*" capture="environment" hidden onChange={fileScelto} />
        <input ref={inputGalleria} type="file" accept="image/*" hidden onChange={fileScelto} />

        <div className={`grid gap-2 ${colMouse ? 'grid-cols-2' : 'grid-cols-3'}`}>
          {!colMouse && <Pulsante variante="secondario" className="px-2 text-sm" disabled={!online || occupato} onClick={() => inputFotocamera.current?.click()} icona={<Camera className="size-5" />}>
            Scatta
          </Pulsante>}
          <Pulsante variante="secondario" className="px-2 text-sm" disabled={!online || occupato} onClick={() => inputGalleria.current?.click()} icona={<ImagePlus className="size-5" />}>
            {colMouse ? 'Scegli dal computer' : 'Galleria'}
          </Pulsante>
          <Pulsante variante="secondario" className="px-2 text-sm" disabled={!online || occupato} onClick={() => setMostraLink((v) => !v)} icona={<Globe className="size-5" />}>
            {colMouse ? 'Cerca sul web' : 'Dal web'}
          </Pulsante>
        </div>

        {mostraLink && (
          <PannelloLink
            ricerca={ricerca}
            inCorso={occupato}
            annulla={() => setMostraLink(false)}
            salva={(link) => esegui({ tipo: 'link', link }, 'Foto ufficiale collegata')}
          />
        )}

        {haFoto && !mostraLink && (
          <Pulsante variante="fantasma" pieno className="mt-2 text-sm text-guasto" disabled={!online || occupato} onClick={rimuovi} icona={<Trash2 className="size-4" />}>
            Togli foto
          </Pulsante>
        )}
      </div>}

      {intera && url.data && <VistaIntera url={url.data} alt={articolo.nome} chiudi={() => setIntera(false)} />}
    </Scheda>
  )
}
