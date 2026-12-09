import { ChevronRight, ClipboardList, PackageX, Pencil, Phone, Truck, Undo2, Wrench } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { AreaTesto } from '../../components/ui/AreaTesto'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatData, formatDataOra, formatEuro } from '../../lib/format'
import { leggiNumero, testoNumero } from '../../lib/numeri'
import { useOnline } from '../../lib/online'
import { ESITI_MANUTENZIONE, STATI_MANUTENZIONE, type EsitoManutenzione } from '../../lib/stati'
import type { Manutenzione } from '../../types/database'
import { Dettagli } from '../inventario/Dettagli'
import { messaggioErrore } from '../inventario/azioni'
import { descrizioneArticolo } from '../inventario/dati'
import { useUrlFoto } from '../inventario/foto'
import { Miniatura } from '../inventario/Miniatura'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { CampiRiparatore } from './CampiRiparatore'
import {
  chiRipara,
  cosaGuasto,
  giorniDa,
  pulisciRiparatore,
  useChiudiManutenzione,
  useManutenzione,
  useModificaManutenzione,
  useSegnaInRiparazione,
  type DatiRiparatore,
} from './dati'

function testoGiorni(n: number): string {
  return n === 0 ? 'oggi' : n === 1 ? 'ieri' : `${n} giorni fa`
}

/** Modifica dei dettagli: problema, chi ripara, costo, note */
function ModificaDettagli({ m, chiudi }: { m: Manutenzione; chiudi: () => void }) {
  const modifica = useModificaManutenzione(m.id)
  const [problema, setProblema] = useState(m.problema)
  const [riparatore, setRiparatore] = useState<DatiRiparatore>({
    riparatore_tipo: m.riparatore_tipo,
    riparatore_nome: m.riparatore_nome,
    laboratorio_id: m.laboratorio_id,
  })
  const [costo, setCosto] = useState(testoNumero(m.costo_eur))
  const [note, setNote] = useState(m.note ?? '')
  const [errore, setErrore] = useState<string>()

  async function invia(e: FormEvent) {
    e.preventDefault()
    const c = costo.trim() ? leggiNumero(costo) : null
    if (!problema.trim()) return setErrore('Scrivi cosa non va')
    if (c !== null && (Number.isNaN(c) || c < 0)) return setErrore('Il costo non è un numero valido')
    setErrore(undefined)
    try {
      await modifica.mutateAsync({ problema: problema.trim(), costo_eur: c, note: note.trim() || null, ...pulisciRiparatore(riparatore) })
      toast.success('Riparazione aggiornata')
      chiudi()
    } catch (err) {
      toast.error('Non salvato', { description: messaggioErrore(err) })
    }
  }

  return (
    <form onSubmit={invia} className="space-y-4">
      <AreaTesto etichetta="Cosa non va" value={problema} onChange={(e) => setProblema(e.target.value)} />
      <CampiRiparatore valore={riparatore} cambia={setRiparatore} />
      <Campo etichetta="Costo (€)" aiuto="Preventivo o costo finale" inputMode="decimal" value={costo} onChange={(e) => setCosto(e.target.value)} />
      <Campo etichetta="Note" value={note} onChange={(e) => setNote(e.target.value)} />
      {errore && <p className="text-sm font-medium text-guasto">{errore}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Pulsante variante="fantasma" onClick={chiudi}>
          Annulla
        </Pulsante>
        <Pulsante type="submit" caricamento={modifica.isPending}>
          Salva
        </Pulsante>
      </div>
    </form>
  )
}

/** Chiusura: com'è andata, quanto è costata */
function Chiusura({ m, chiudi }: { m: Manutenzione; chiudi: () => void }) {
  const chiusura = useChiudiManutenzione(m.id)
  const [esito, setEsito] = useState<EsitoManutenzione>()
  const [costo, setCosto] = useState(testoNumero(m.costo_eur))
  const [nota, setNota] = useState('')
  const [errore, setErrore] = useState<string>()
  const quantita = m.pezzo ? '' : ` (${m.quantita})`

  async function invia(e: FormEvent) {
    e.preventDefault()
    const c = costo.trim() ? leggiNumero(costo) : null
    if (!esito) return setErrore('Scegli com\'è andata')
    if (c !== null && (Number.isNaN(c) || c < 0)) return setErrore('Il costo non è un numero valido')
    if (
      esito === 'non_riparabile' &&
      !window.confirm(
        m.pezzo
          ? `Il pezzo ${m.pezzo.codice} verrà dismesso: non sarà più usabile nei lavori. Continuare?`
          : `${m.quantita} × ${m.articolo.nome} verranno tolti dall'inventario. Continuare?`,
      )
    )
      return
    setErrore(undefined)
    try {
      await chiusura.mutateAsync({ esito, costo: c, note: nota.trim() || null })
      toast.success('Riparazione chiusa', { description: ESITI_MANUTENZIONE[esito].spiegazione })
      chiudi()
    } catch (err) {
      toast.error('Non chiusa', { description: messaggioErrore(err) })
    }
  }

  return (
    <form onSubmit={invia} className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-sm font-medium text-testo-tenue">Com'è andata?</legend>
        {(Object.keys(ESITI_MANUTENZIONE) as EsitoManutenzione[]).map((k) => {
          const e = ESITI_MANUTENZIONE[k]
          const scelto = esito === k
          return (
            <label
              key={k}
              className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 ${scelto ? 'border-primario bg-primario/10' : 'border-bordo bg-superficie-2'}`}
            >
              <input type="radio" name="esito" value={k} checked={scelto} onChange={() => setEsito(k)} className="size-5 accent-primario" />
              <span className="flex-1">
                <span className="block font-semibold">{e.etichetta}</span>
                <span className="block text-sm text-testo-tenue">
                  {e.spiegazione}
                  {k === 'non_riparabile' ? quantita : ''}
                </span>
              </span>
            </label>
          )
        })}
      </fieldset>
      <Campo etichetta="Costo finale (€)" aiuto="Lascia vuoto se non c'è stata spesa" inputMode="decimal" value={costo} onChange={(e) => setCosto(e.target.value)} />
      <Campo etichetta="Cosa è stato fatto (facoltativo)" placeholder="es. sostituita la lampada" value={nota} onChange={(e) => setNota(e.target.value)} />
      {errore && <p className="text-sm font-medium text-guasto">{errore}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Pulsante variante="fantasma" onClick={chiudi}>
          Annulla
        </Pulsante>
        <Pulsante type="submit" caricamento={chiusura.isPending}>
          Chiudi
        </Pulsante>
      </div>
    </form>
  )
}

/** Azioni sulla riparazione aperta: consegnata / tornata indietro, chiusura */
function Azioni({ m }: { m: Manutenzione }) {
  const online = useOnline()
  const avanza = useSegnaInRiparazione(m.id)
  const [chiusura, setChiusura] = useState(false)

  async function cambia(inRiparazione: boolean) {
    try {
      await avanza.mutateAsync(inRiparazione)
      toast.success(inRiparazione ? 'Segnato in riparazione' : 'Di nuovo da riparare')
    } catch (err) {
      toast.error('Operazione non riuscita', { description: messaggioErrore(err) })
    }
  }

  if (chiusura) {
    return (
      <Scheda titolo="Chiudi riparazione">
        <Chiusura m={m} chiudi={() => setChiusura(false)} />
      </Scheda>
    )
  }

  return (
    <div className="space-y-2">
      <Pulsante grande pieno icona={<Wrench className="size-5" />} disabled={!online} onClick={() => setChiusura(true)}>
        Chiudi riparazione
      </Pulsante>
      {m.stato === 'aperta' ? (
        <Pulsante
          variante="secondario"
          pieno
          icona={<Truck className="size-5" />}
          caricamento={avanza.isPending}
          disabled={!online}
          onClick={() => void cambia(true)}
        >
          Consegnato in riparazione
        </Pulsante>
      ) : (
        <Pulsante variante="fantasma" pieno icona={<Undo2 className="size-5" />} caricamento={avanza.isPending} disabled={!online} onClick={() => void cambia(false)}>
          Torna «da riparare»
        </Pulsante>
      )}
    </div>
  )
}

export function SchedaRiparazione() {
  const { id = '' } = useParams()
  const online = useOnline()
  const riparazione = useManutenzione(id)
  const foto = useUrlFoto(riparazione.data?.articolo.foto_path)
  const [modifica, setModifica] = useState(false)

  if (riparazione.isPending) {
    return (
      <>
        <Intestazione titolo="Riparazione" indietro />
        <div className="space-y-4 p-4" role="status" aria-label="Caricamento">
          <div className="h-32 animate-pulse rounded-2xl bg-superficie" />
          <div className="h-48 animate-pulse rounded-2xl bg-superficie" />
        </div>
      </>
    )
  }
  if (riparazione.isError && !riparazione.data) {
    return (
      <>
        <Intestazione titolo="Riparazione" indietro />
        <SchermataErrore errore={riparazione.error} riprova={() => void riparazione.refetch()} />
      </>
    )
  }
  const m = riparazione.data
  if (!m) {
    return (
      <>
        <Intestazione titolo="Riparazione" indietro />
        <StatoVuoto icona={<PackageX />} titolo="Riparazione non trovata" testo="Potrebbe essere stata eliminata insieme al materiale." />
      </>
    )
  }

  const stato = STATI_MANUTENZIONE[m.stato]
  const chiusa = m.stato === 'chiusa'
  const esito = m.esito ? ESITI_MANUTENZIONE[m.esito] : null
  const telefono = m.riparatore_tipo === 'esterno' ? m.laboratorio?.telefono : null

  return (
    <>
      <Intestazione titolo={m.articolo.nome} sottotitolo={cosaGuasto(m)} indietro />
      <div className="space-y-4 p-4">
        <Scheda>
          <div className="flex flex-wrap items-center gap-2">
            <BadgeStato colore={stato.colore} etichetta={stato.etichetta} />
            {esito && <BadgeStato colore={esito.colore} etichetta={esito.etichetta} />}
          </div>
          <p className="mt-3 text-lg font-semibold">{m.problema}</p>
          <p className="mt-1 text-sm text-testo-tenue">
            Segnalato {testoGiorni(giorniDa(m.segnalato_at))} ({formatDataOra(m.segnalato_at)})
            {m.segnalatore?.nome && ` da ${m.segnalatore.nome}`}
          </p>
          {chiusa && m.chiuso_at && (
            <p className="mt-1 text-sm text-testo-tenue">
              Chiuso il {formatData(m.chiuso_at)} dopo {giorniDa(m.segnalato_at) - giorniDa(m.chiuso_at)} giorni
            </p>
          )}
          {m.lavoro && (
            <Link to={`/lavori/${m.lavoro.id}`} className="mt-3 flex items-center gap-2 rounded-xl bg-superficie-2 px-3 py-2 text-sm">
              <ClipboardList className="size-4 shrink-0 text-testo-tenue" />
              <span className="min-w-0 flex-1 truncate">
                Rientrato da <span className="font-semibold">#{m.lavoro.numero}</span> {m.lavoro.nome}
              </span>
              <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
            </Link>
          )}
        </Scheda>

        <Link
          to={m.pezzo ? `/inventario/pezzo/${m.pezzo.id}` : `/inventario/${m.articolo.id}`}
          className="flex min-h-16 items-center gap-3 rounded-2xl bg-superficie px-3 py-2 active:bg-superficie-2"
        >
          <Miniatura url={foto.data} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{m.pezzo ? m.pezzo.codice : `${m.quantita} × ${m.articolo.nome}`}</p>
            <p className="truncate text-sm text-testo-tenue">
              <span className="font-mono">{m.articolo.codice_interno}</span>
              {descrizioneArticolo(m.articolo) && ` · ${descrizioneArticolo(m.articolo)}`}
            </p>
          </div>
          <span className="text-sm text-primario">{m.pezzo ? 'Pezzo' : 'Articolo'}</span>
          <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
        </Link>

        <Scheda
          titolo="Riparazione"
          azione={
            !modifica && (
              <Pulsante
                variante="fantasma"
                className="-my-2 -mr-3 text-primario"
                icona={<Pencil className="size-4" />}
                disabled={!online}
                onClick={() => setModifica(true)}
              >
                Modifica
              </Pulsante>
            )
          }
        >
          {modifica ? (
            <ModificaDettagli m={m} chiudi={() => setModifica(false)} />
          ) : (
            <>
              <Dettagli
                righe={[
                  ['Chi ripara', chiRipara(m)],
                  ['Costo', m.costo_eur !== null ? formatEuro(m.costo_eur) : null],
                ]}
              />
              {telefono && (
                <a href={`tel:${telefono.replace(/\s/g, '')}`} className="mt-3 flex min-h-12 items-center gap-2 rounded-xl bg-superficie-2 px-3 text-primario">
                  <Phone className="size-4" />
                  Chiama {m.laboratorio?.ragione_sociale}
                </a>
              )}
              {m.note && <p className="mt-3 rounded-xl bg-superficie-2 p-3 text-sm">{m.note}</p>}
            </>
          )}
        </Scheda>

        {!chiusa && !modifica && <Azioni m={m} />}
      </div>
    </>
  )
}
