import { ClipboardList, PackageX } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { AreaTesto } from '../../components/ui/AreaTesto'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { Selezione } from '../../components/ui/Selezione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { useOnline } from '../../lib/online'
import { conMouse } from '../../lib/mouse'
import { STATI_PEZZO } from '../../lib/stati'
import { useConfermaUscita } from '../../lib/useConfermaUscita'
import { messaggioErrore } from '../inventario/azioni'
import { descrizioneArticolo, pezziGuasti, useArticolo, usePezzo, type ArticoloConPezzi } from '../inventario/dati'
import { useUrlFoto } from '../inventario/foto'
import { Miniatura } from '../inventario/Miniatura'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useLavoro } from '../lavori/dati'
import { CampiRiparatore } from './CampiRiparatore'
import { pulisciRiparatore, useApriManutenzione, type DatiRiparatore } from './dati'

function Attesa() {
  return (
    <div className="space-y-4 p-4" role="status" aria-label="Caricamento">
      <div className="h-20 animate-pulse rounded-2xl bg-superficie" />
      <div className="h-64 animate-pulse rounded-2xl bg-superficie" />
    </div>
  )
}

/** "Rientrato da #124 Matrimonio Rossi" */
function DaLavoro({ id }: { id: string }) {
  const lavoro = useLavoro(id)
  if (!lavoro.data) return null
  return (
    <Link to={`/lavori/${id}`} className="flex items-center gap-2 rounded-xl bg-superficie-2 px-3 py-2 text-sm">
      <ClipboardList className="size-4 shrink-0 text-testo-tenue" />
      <span className="truncate">
        Rientrato da <span className="font-semibold">#{lavoro.data.numero}</span> {lavoro.data.nome}
      </span>
    </Link>
  )
}

function Modulo({ articolo: a, pezzoIniziale, lavoroId }: { articolo: ArticoloConPezzi; pezzoIniziale?: string; lavoroId?: string }) {
  const naviga = useNavigate()
  const online = useOnline()
  const apri = useApriManutenzione()
  const foto = useUrlFoto(a.foto_path)

  const [pezzoId, setPezzoId] = useState(pezzoIniziale ?? '')
  const [quantita, setQuantita] = useState('1')
  const [problema, setProblema] = useState('')
  const [riparatore, setRiparatore] = useState<DatiRiparatore>({ riparatore_tipo: null, riparatore_nome: null, laboratorio_id: null })
  const [note, setNote] = useState('')
  const [errori, setErrori] = useState<{ pezzo?: string; quantita?: string; problema?: string }>({})
  const { consenti } = useConfermaUscita(problema.trim() !== '' || note.trim() !== '', 'Uscire senza segnalare il guasto?')

  const serializzato = a.tipo === 'serializzato'
  const pezzo = a.pezzi.find((p) => p.id === pezzoId)
  // pezzi che si possono segnalare: in magazzino (più quello scelto, per mostrarne lo stato)
  const selezionabili = a.pezzi.filter((p) => p.stato === 'disponibile' || p.id === pezzoIniziale)
  const sani = a.quantita_totale - pezziGuasti(a)

  async function invia(e: FormEvent) {
    e.preventDefault()
    const n = Number(quantita)
    const nuoviErrori: typeof errori = {}
    if (!problema.trim()) nuoviErrori.problema = 'Scrivi cosa non va'
    if (serializzato && !pezzo) nuoviErrori.pezzo = 'Scegli il pezzo guasto'
    if (serializzato && pezzo && pezzo.stato !== 'disponibile') nuoviErrori.pezzo = `Il pezzo è ${STATI_PEZZO[pezzo.stato].etichetta.toLowerCase()}`
    if (!serializzato && (!Number.isInteger(n) || n < 1)) nuoviErrori.quantita = 'Almeno 1'
    if (!serializzato && n > sani) nuoviErrori.quantita = `Al massimo ${sani}`
    setErrori(nuoviErrori)
    if (Object.keys(nuoviErrori).length) return

    try {
      const id = await apri.mutateAsync({
        articolo_id: a.id,
        pezzo_id: serializzato ? pezzoId : null,
        quantita: serializzato ? 1 : n,
        lavoro_id: lavoroId ?? null,
        problema: problema.trim(),
        note: note.trim() || null,
        ...pulisciRiparatore(riparatore),
      })
      toast.success('Guasto segnalato', { description: serializzato ? pezzo?.codice : `${n} × ${a.nome}` })
      consenti()
      naviga(`/riparazioni/${id}`, { replace: true })
    } catch (err) {
      toast.error('Guasto non segnalato', { description: messaggioErrore(err) })
    }
  }

  return (
    <form onSubmit={invia} className="space-y-4 p-4">
      <Scheda>
        <div className="flex items-center gap-3">
          <Miniatura url={foto.data} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{a.nome}</p>
            <p className="truncate text-sm text-testo-tenue">
              <span className="font-mono">{a.codice_interno}</span>
              {descrizioneArticolo(a) && ` · ${descrizioneArticolo(a)}`}
            </p>
          </div>
        </div>
        {lavoroId && (
          <div className="mt-3">
            <DaLavoro id={lavoroId} />
          </div>
        )}
      </Scheda>

      <Scheda>
        <div className="space-y-4">
          {serializzato ? (
            selezionabili.length === 0 ? (
              <p className="rounded-xl bg-superficie-2 p-3 text-sm text-testo-tenue">
                Nessun pezzo in magazzino da segnalare: quelli fuori con un lavoro si segnalano al rientro.
              </p>
            ) : (
              <div>
                <Selezione etichetta="Pezzo guasto" value={pezzoId} onChange={(e) => setPezzoId(e.target.value)}>
                  <option value="">Scegli il pezzo…</option>
                  {selezionabili.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.codice}
                      {p.numero_serie ? ` · S/N ${p.numero_serie}` : ''}
                      {p.stato !== 'disponibile' ? ` · ${STATI_PEZZO[p.stato].etichetta.toLowerCase()}` : ''}
                    </option>
                  ))}
                </Selezione>
                {errori.pezzo && <p className="mt-1.5 text-sm font-medium text-guasto">{errori.pezzo}</p>}
              </div>
            )
          ) : (
            <Campo
              etichetta="Quanti sono guasti"
              aiuto={`In magazzino ${a.quantita_totale}, di cui ${sani} non già in manutenzione`}
              inputMode="numeric"
              value={quantita}
              onChange={(e) => setQuantita(e.target.value.replace(/\D/g, ''))}
              errore={errori.quantita}
            />
          )}

          <div>
            <AreaTesto
              etichetta="Cosa non va"
              placeholder="es. la lampada non si accende, connettore rotto, gracchia"
              value={problema}
              onChange={(e) => setProblema(e.target.value)}
              autoFocus={!!pezzoIniziale || !serializzato}
            />
            {errori.problema && <p className="mt-1.5 text-sm font-medium text-guasto">{errori.problema}</p>}
          </div>

          <CampiRiparatore valore={riparatore} cambia={setRiparatore} />

          <Campo etichetta="Note (facoltative)" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </Scheda>

      <Pulsante type="submit" grande pieno caricamento={apri.isPending} disabled={!online}>
        Segnala guasto
      </Pulsante>
      {!online && <p className="text-center text-sm text-testo-tenue">Serve la connessione per salvare.</p>}
      <p className="text-center text-sm text-testo-tenue">
        {serializzato ? 'Il pezzo passa a «In manutenzione»' : 'Questi pezzi non si contano più tra i disponibili'} finché la riparazione non è chiusa.
      </p>
    </form>
  )
}

function DaArticolo({ id, pezzoIniziale, lavoroId }: { id: string; pezzoIniziale?: string; lavoroId?: string }) {
  const articolo = useArticolo(id)
  if (articolo.isPending) return <Attesa />
  if (articolo.isError && !articolo.data) return <SchermataErrore errore={articolo.error} riprova={() => void articolo.refetch()} />
  if (!articolo.data) return <StatoVuoto icona={<PackageX />} titolo="Articolo non trovato" />
  return <Modulo articolo={articolo.data} pezzoIniziale={pezzoIniziale} lavoroId={lavoroId} />
}

function DaPezzo({ id, lavoroId }: { id: string; lavoroId?: string }) {
  const pezzo = usePezzo(id)
  if (pezzo.isPending) return <Attesa />
  if (pezzo.isError && !pezzo.data) return <SchermataErrore errore={pezzo.error} riprova={() => void pezzo.refetch()} />
  if (!pezzo.data) return <StatoVuoto icona={<PackageX />} titolo="Pezzo non trovato" />
  return <DaArticolo id={pezzo.data.articolo_id} pezzoIniziale={id} lavoroId={lavoroId} />
}

/** /riparazioni/nuova?pezzo=… oppure ?articolo=… (più &lavoro=… se rientrato da un lavoro) */
export function NuovaRiparazione() {
  const naviga = useNavigate()
  const [parametri] = useSearchParams()
  const pezzo = parametri.get('pezzo')
  const articolo = parametri.get('articolo')
  const lavoro = parametri.get('lavoro') ?? undefined

  return (
    <>
      <Intestazione titolo="Segnala guasto" indietro />
      {pezzo ? (
        <DaPezzo id={pezzo} lavoroId={lavoro} />
      ) : articolo ? (
        <DaArticolo id={articolo} lavoroId={lavoro} />
      ) : (
        <StatoVuoto
          icona={<PackageX />}
          titolo="Quale materiale?"
          testo={conMouse("Apri la scheda del pezzo o dell'articolo (anche scansionandolo) e tocca «Segnala guasto».")}
          azione={
            <div className="flex flex-wrap justify-center gap-2">
              <Pulsante onClick={() => naviga('/inventario')}>Cerca nell’inventario</Pulsante>
              <Pulsante variante="secondario" onClick={() => naviga('/scansiona?azione=guasto')}>
                Scansiona il codice
              </Pulsante>
            </div>
          }
        />
      )}
    </>
  )
}
