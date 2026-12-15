import { Camera, ChevronLeft, ChevronRight, ExternalLink, FileImage, PencilRuler, Satellite } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Campo } from '../../components/ui/Campo'
import { Chips } from '../../components/ui/Chips'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { useOnline } from '../../lib/online'
import { conMouse } from '../../lib/mouse'
import { useTorna } from '../../lib/torna'
import { messaggioErrore } from '../inventario/azioni'
import { useLavoro } from '../lavori/dati'
import { useCreaPlanimetria } from './dati'
import type { ImmaginePronta } from './importa'
import { documentoVuoto, leggiNumero, sfondoIniziale, stanzaRettangolare, type Documento, type Origine } from './modello'
import { SceltaImmagine } from './SceltaImmagine'

/**
 * Procedura guidata: da dove parte la planimetria.
 * 1. disegno a mano (stanza rettangolare con le misure o foglio vuoto);
 * 2. foto del sopralluogo;
 * 3. immagine satellitare (schermata della mappa con la barra della scala);
 * 4. planimetria esistente (immagine o PDF).
 * Con un'immagine, l'editor si apre subito sullo strumento «Scala».
 */

const SORGENTI: { origine: Origine; titolo: string; testo: string; icona: ReactNode; nome: string }[] = [
  { origine: 'disegno', titolo: 'Disegno a mano', testo: 'Scrivi le misure della sala o disegni muri e stanze da zero.', icona: <PencilRuler className="size-7" />, nome: 'Planimetria' },
  { origine: 'foto', titolo: 'Foto del sopralluogo', testo: 'Scatti una foto del luogo e ci disegni sopra. Meglio dall’alto o di fronte.', icona: <Camera className="size-7" />, nome: 'Sopralluogo' },
  { origine: 'satellite', titolo: 'Immagine satellitare', testo: 'Una schermata della mappa (con la barra della scala) per spazi all’aperto.', icona: <Satellite className="size-7" />, nome: 'Vista dall’alto' },
  { origine: 'planimetria', titolo: 'Planimetria esistente', testo: 'Il PDF o l’immagine della location: ci ricalchi sopra muri e uscite.', icona: <FileImage className="size-7" />, nome: 'Planimetria location' },
]

export function NuovaPlanimetria() {
  const { id = '' } = useParams()
  const naviga = useNavigate()
  const torna = useTorna()
  const online = useOnline()
  const lavoro = useLavoro(id)
  const crea = useCreaPlanimetria()
  const [origine, setOrigine] = useState<Origine | null>(null)
  const sorgente = SORGENTI.find((s) => s.origine === origine)
  const [nome, setNome] = useState('')
  const [forma, setForma] = useState<'stanza' | 'vuoto'>('stanza')
  const [misure, setMisure] = useState({ l: '', h: '', s: '20' })
  const [immagine, setImmagine] = useState<ImmaginePronta | null>(null)

  // l'anteprima dell'immagine scelta va liberata quando cambia o si esce
  useEffect(() => () => (immagine ? URL.revokeObjectURL(immagine.url) : undefined), [immagine])

  function scegli(o: Origine) {
    setOrigine(o)
    setNome(SORGENTI.find((s) => s.origine === o)!.nome)
    setImmagine(null)
  }

  const l = leggiNumero(misure.l)
  const h = leggiNumero(misure.h)
  const s = leggiNumero(misure.s)
  const misureValide = forma === 'vuoto' || (!!l && !!h && l > 0 && h > 0 && l <= 2000 && h <= 2000 && !!s && s >= 1 && s <= 200)

  function conferma() {
    if (!origine || !nome.trim()) return
    let documento: Documento
    if (origine === 'disegno') {
      // misure scritte a mano: la scala è quella vera
      documento = { ...documentoVuoto(), scalaVerificata: true }
      if (forma === 'stanza' && l && h && s) documento.elementi = [stanzaRettangolare(0, 0, l, h, s / 100)]
    } else {
      if (!immagine) return
      const vuoto = documentoVuoto()
      documento = { ...vuoto, sfondo: sfondoIniziale(vuoto, immagine.larghezza, immagine.altezza, origine) }
    }
    crea.mutate(
      { lavoroId: id, nome: nome.trim().slice(0, 80), origine, documento, sfondo: immagine?.blob ?? null },
      {
        onSuccess: (p) => naviga(`/lavori/${id}/planimetrie/${p.id}`, { replace: true }),
        onError: (e) => toast.error(`Planimetria non creata: ${messaggioErrore(e)}`),
      },
    )
  }

  const luogo = lavoro.data?.luogo

  return (
    <div className="min-h-dvh bg-sfondo">
      <header className="pt-safe sticky top-0 z-20 border-b border-bordo bg-sfondo/90 backdrop-blur-lg">
        <div className="mx-auto flex max-w-xl items-center lg:max-w-3xl gap-2 px-2 py-2">
          <button
            type="button"
            onClick={() => (origine ? setOrigine(null) : torna())}
            aria-label="Indietro"
            className="flex size-12 shrink-0 items-center justify-center rounded-full text-primario active:bg-superficie-2 lg:w-auto lg:gap-1 lg:pr-4 lg:pl-2"
          >
            <ChevronLeft className="size-7" />
            <span className="hidden text-[16px] font-semibold lg:inline">Indietro</span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">Nuova planimetria</p>
            {lavoro.data && <p className="truncate text-[13px] text-testo-tenue">#{lavoro.data.numero} · {lavoro.data.nome}</p>}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-xl space-y-4 p-4 pb-safe lg:max-w-3xl">
        {!online && <p className="rounded-xl bg-fuori/12 p-3 text-sm text-fuori">Senza rete non si può creare una planimetria.</p>}

        {!sorgente ? (
          <>
            <h1 className="text-[28px] leading-tight font-bold">Da dove parti?</h1>
            <ul className="space-y-2">
              {SORGENTI.map((s) => (
                <li key={s.origine}>
                  <button type="button" onClick={() => scegli(s.origine)} className="flex w-full items-center gap-4 rounded-2xl bg-superficie p-4 text-left active:bg-superficie-2">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primario/15 text-primario">{s.icona}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-semibold">{s.titolo}</span>
                      <span className="block text-[14px] text-testo-tenue">{s.testo}</span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-testo-tenue/60" />
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-[13px] text-testo-tenue">
              Le misure prese da foto, mappe e planimetrie valgono solo dopo aver impostato la scala con una misura nota: fino ad allora sono segnate come indicative (≈).
            </p>
          </>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              conferma()
            }}
          >
            <h1 className="text-[28px] leading-tight font-bold">{sorgente.titolo}</h1>
            <Campo etichetta="Nome" value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} placeholder="Es. Sala principale, Giardino, Palco esterno" />

            {origine === 'disegno' && (
              <Scheda titolo="Si parte da">
                <Chips
                  etichetta="Forma di partenza"
                  opzioni={[
                    { valore: 'stanza', etichetta: 'Stanza rettangolare' },
                    { valore: 'vuoto', etichetta: 'Foglio vuoto' },
                  ]}
                  valore={forma}
                  cambia={setForma}
                />
                {forma === 'stanza' ? (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <Campo etichetta="Larghezza (m)" inputMode="decimal" value={misure.l} onChange={(e) => setMisure({ ...misure, l: e.target.value })} placeholder="20" />
                    <Campo etichetta="Lunghezza (m)" inputMode="decimal" value={misure.h} onChange={(e) => setMisure({ ...misure, h: e.target.value })} placeholder="12" />
                    <Campo etichetta="Muri (cm)" inputMode="decimal" value={misure.s} onChange={(e) => setMisure({ ...misure, s: e.target.value })} />
                  </div>
                ) : (
                  <p className="mt-3 text-[14px] text-testo-tenue">{conMouse('Disegnerai muri e stanze nell’editor: tocchi i punti o scrivi le lunghezze.')}</p>
                )}
                <p className="mt-3 text-[13px] text-testo-tenue">Le misure sono sull’asse dei muri. Porte, colonne e ostacoli si aggiungono dopo.</p>
              </Scheda>
            )}

            {origine === 'satellite' && (
              <Scheda titolo="Come fare la schermata">
                <ol className="list-decimal space-y-1 pl-5 text-[14px]">
                  <li>Apri la mappa sul luogo e attiva la vista satellite.</li>
                  <li>Ingrandisci finché l’area dell’evento riempie lo schermo.</li>
                  <li>Controlla che si veda la barra della scala (es. «20 m»).</li>
                  <li>Fai la schermata e caricala qui.</li>
                </ol>
                {luogo && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(luogo)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 font-semibold text-primario"
                  >
                    <ExternalLink className="size-4" /> Apri la mappa su «{luogo}»
                  </a>
                )}
              </Scheda>
            )}

            {origine !== 'disegno' && (
              <Scheda titolo={origine === 'planimetria' ? 'File della planimetria' : origine === 'foto' ? 'Foto' : 'Schermata della mappa'}>
                {immagine ? (
                  <div>
                    <img src={immagine.url} alt="Immagine scelta" className="max-h-72 w-full rounded-xl bg-white object-contain" />
                    <p className="mt-2 text-[13px] text-testo-tenue">
                      {immagine.larghezza} × {immagine.altezza} px · {(immagine.blob.size / 1024 / 1024).toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB
                    </p>
                    <Pulsante variante="fantasma" className="mt-1 -ml-3" onClick={() => setImmagine(null)}>
                      Cambia immagine
                    </Pulsante>
                  </div>
                ) : (
                  <SceltaImmagine
                    fotocamera={origine === 'foto'}
                    pdf={origine === 'planimetria'}
                    testoFile={origine === 'planimetria' ? 'Scegli PDF o immagine' : origine === 'foto' ? 'Dalla galleria' : 'Scegli la schermata'}
                    scelta={setImmagine}
                  />
                )}
                {origine === 'foto' && (
                  <p className="mt-3 text-[13px] text-testo-tenue">Una foto di sbieco deforma le distanze: usala come promemoria, le misure vere scrivile sui muri.</p>
                )}
              </Scheda>
            )}

            {origine !== 'disegno' && (
              <p className="text-[13px] text-testo-tenue">{conMouse('Dopo si apre l’editor: tocchi due punti di cui conosci la distanza (un muro, una porta, la barra della scala) e scrivi la misura vera.')}</p>
            )}

            <Pulsante
              type="submit"
              grande
              pieno
              caricamento={crea.isPending}
              disabled={!online || !nome.trim() || (origine === 'disegno' ? !misureValide : !immagine)}
            >
              {origine === 'disegno' ? 'Crea e apri' : 'Carica e imposta la scala'}
            </Pulsante>
          </form>
        )}
      </div>
    </div>
  )
}
