import { CalendarX, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { AreaTesto } from '../../components/ui/AreaTesto'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { Selezione } from '../../components/ui/Selezione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { aInputData, aInputDataOra, daInputDataOra, giorniNoleggio } from '../../lib/date'
import { useOnline } from '../../lib/online'
import type { Lavoro } from '../../types/database'
import { useAnagrafiche, useSalvaAnagrafica } from '../anagrafiche/dati'
import { messaggioErrore } from '../inventario/azioni'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useLavoro, useSalvaLavoro, type DatiLavoro } from './dati'

const NUOVO_CLIENTE = '__nuovo__'

/** Domani alle 9 e dopodomani alle 12: le date proposte per un lavoro nuovo */
function dateProposte(): { uscita: string; rientro: string } {
  const d = new Date()
  const uscita = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9, 0)
  const rientro = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 2, 12, 0)
  return { uscita: aInputDataOra(uscita), rientro: aInputDataOra(rientro) }
}

/** Scelta del cliente, con la creazione veloce di uno nuovo senza lasciare la pagina */
function SceltaCliente({ valore, cambia }: { valore: string; cambia: (id: string) => void }) {
  const anagrafiche = useAnagrafiche()
  const crea = useSalvaAnagrafica()
  const [nuovo, setNuovo] = useState(false)
  const [nome, setNome] = useState('')
  const clienti = (anagrafiche.data ?? []).filter((a) => a.is_cliente || a.id === valore)

  function creaCliente() {
    if (!nome.trim()) return
    crea.mutate(
      {
        ragione_sociale: nome.trim(),
        is_cliente: true,
        is_fornitore: false,
        referente: null,
        telefono: null,
        email: null,
        partita_iva: null,
        codice_fiscale: null,
        indirizzo: null,
        note: null,
      },
      {
        onSuccess: (id) => {
          cambia(id)
          setNuovo(false)
          setNome('')
          toast.success('Cliente aggiunto in rubrica: completa i dati quando vuoi')
        },
        onError: (e) => toast.error(`Cliente non salvato: ${messaggioErrore(e)}`),
      },
    )
  }

  if (nuovo) {
    return (
      <div className="space-y-2">
        <Campo
          etichetta="Nuovo cliente"
          placeholder="Nome o ragione sociale"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          autoFocus
          autoCapitalize="words"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              creaCliente()
            }
          }}
        />
        <div className="flex gap-2">
          <Pulsante variante="secondario" className="flex-1" onClick={() => setNuovo(false)}>
            Annulla
          </Pulsante>
          <Pulsante className="flex-1" icona={<UserPlus className="size-5" />} caricamento={crea.isPending} disabled={!nome.trim()} onClick={creaCliente}>
            Aggiungi
          </Pulsante>
        </div>
      </div>
    )
  }

  return (
    <Selezione
      etichetta="Cliente"
      value={valore}
      onChange={(e) => (e.target.value === NUOVO_CLIENTE ? setNuovo(true) : cambia(e.target.value))}
    >
      <option value="">{anagrafiche.isPending ? 'Caricamento…' : 'Nessuno'}</option>
      <option value={NUOVO_CLIENTE}>+ Nuovo cliente…</option>
      {clienti.map((c) => (
        <option key={c.id} value={c.id}>
          {c.ragione_sociale}
        </option>
      ))}
    </Selezione>
  )
}

type Props = {
  lavoro?: Lavoro
  clienteIniziale?: string
  salvataggio: boolean
  salva: (dati: DatiLavoro, stato: 'opzione' | 'confermato') => void
}

function Modulo({ lavoro: l, clienteIniziale, salvataggio, salva }: Props) {
  const online = useOnline()
  const [proposte] = useState(dateProposte)
  const [nome, setNome] = useState(l?.nome ?? '')
  const [clienteId, setClienteId] = useState(l?.cliente?.id ?? clienteIniziale ?? '')
  const [stato, setStato] = useState<'opzione' | 'confermato'>('opzione')
  const [luogo, setLuogo] = useState(l?.luogo ?? '')
  const [referente, setReferente] = useState(l?.referente ?? '')
  const [telefono, setTelefono] = useState(l?.referente_telefono ?? '')
  const [uscita, setUscita] = useState(l ? aInputDataOra(l.data_uscita) : proposte.uscita)
  const [rientro, setRientro] = useState(l ? aInputDataOra(l.data_rientro_prevista) : proposte.rientro)
  const [evento, setEvento] = useState(l?.data_evento ?? '')
  const [eventoFine, setEventoFine] = useState(l?.data_evento_fine ?? '')
  const [note, setNote] = useState(l?.note ?? '')
  const [errori, setErrori] = useState<Record<string, string>>({})

  const isoUscita = daInputDataOra(uscita)
  const isoRientro = daInputDataOra(rientro)
  const giorni = isoUscita && isoRientro && isoRientro > isoUscita ? giorniNoleggio(isoUscita, isoRientro) : null

  /** Spostando l'uscita, il rientro segue (stessa durata) */
  function cambiaUscita(valore: string) {
    const prima = daInputDataOra(uscita)
    const dopo = daInputDataOra(valore)
    const r = daInputDataOra(rientro)
    if (prima && dopo && r) {
      const durata = new Date(r).getTime() - new Date(prima).getTime()
      if (durata > 0) setRientro(aInputDataOra(new Date(new Date(dopo).getTime() + durata)))
    }
    setUscita(valore)
  }

  function invia(ev: FormEvent) {
    ev.preventDefault()
    const e: Record<string, string> = {}
    if (!nome.trim()) e.nome = 'Scrivi il nome del lavoro'
    if (!isoUscita) e.uscita = 'Data di uscita mancante'
    if (!isoRientro) e.rientro = 'Data di rientro mancante'
    else if (isoUscita && isoRientro <= isoUscita) e.rientro = 'Il rientro deve essere dopo l\'uscita'
    if (eventoFine && !evento) e.evento = 'Manca il primo giorno'
    if (evento && eventoFine && eventoFine < evento) e.eventoFine = 'Deve essere dopo il primo giorno'
    setErrori(e)
    if (Object.keys(e).length) {
      toast.error('Controlla i campi evidenziati')
      return
    }
    const t = (s: string) => s.trim() || null
    salva(
      {
        nome: nome.trim(),
        cliente_id: clienteId || null,
        luogo: t(luogo),
        referente: t(referente),
        referente_telefono: t(telefono),
        data_uscita: isoUscita!,
        data_rientro_prevista: isoRientro!,
        data_evento: evento || null,
        data_evento_fine: (evento && eventoFine && eventoFine !== evento ? eventoFine : null) || null,
        note: t(note),
      },
      stato,
    )
  }

  return (
    <form onSubmit={invia} className="space-y-4 p-4" noValidate>
      <Scheda titolo="Cosa e per chi" className="space-y-4">
        <Campo etichetta="Nome del lavoro" placeholder="es. Matrimonio Rossi, Festa di paese" value={nome} onChange={(e) => setNome(e.target.value)} errore={errori.nome} autoCapitalize="sentences" />
        <SceltaCliente valore={clienteId} cambia={setClienteId} />
        {!l && (
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-superficie-2 p-1" role="radiogroup" aria-label="Stato">
            {(
              [
                ['opzione', 'Opzione', 'da confermare'],
                ['confermato', 'Confermato', 'sicuro'],
              ] as const
            ).map(([v, titolo, sotto]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={stato === v}
                onClick={() => setStato(v)}
                className={['flex min-h-14 flex-col items-center justify-center rounded-xl transition', stato === v ? 'bg-superficie shadow' : 'text-testo-tenue'].join(' ')}
              >
                <span className="font-semibold">{titolo}</span>
                <span className="text-xs text-testo-tenue">{sotto}</span>
              </button>
            ))}
          </div>
        )}
      </Scheda>

      <Scheda titolo="Date" className="space-y-4">
        <Campo etichetta="Uscita dal magazzino" type="datetime-local" value={uscita} onChange={(e) => cambiaUscita(e.target.value)} errore={errori.uscita} />
        <Campo etichetta="Rientro previsto" type="datetime-local" value={rientro} onChange={(e) => setRientro(e.target.value)} errore={errori.rientro} min={uscita} />
        {giorni && (
          <p className="rounded-xl bg-primario/10 px-4 py-2.5 text-sm">
            <span className="font-semibold">{giorni} {giorni === 1 ? 'giorno' : 'giorni'} di noleggio</span>
            <span className="text-testo-tenue"> · usati per il preventivo</span>
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Campo
            etichetta="Evento (facoltativo)"
            type="date"
            value={evento}
            onChange={(e) => setEvento(e.target.value)}
            errore={errori.evento}
            min={isoUscita ? aInputData(new Date(isoUscita)) : undefined}
          />
          <Campo etichetta="Fino al" type="date" value={eventoFine} onChange={(e) => setEventoFine(e.target.value)} errore={errori.eventoFine} min={evento || undefined} disabled={!evento} />
        </div>
      </Scheda>

      <Scheda titolo="Sul posto" className="space-y-4">
        <Campo etichetta="Luogo" placeholder="es. Villa Arconati, Bollate" value={luogo} onChange={(e) => setLuogo(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <Campo etichetta="Referente" value={referente} onChange={(e) => setReferente(e.target.value)} autoCapitalize="words" />
          <Campo etichetta="Telefono" type="tel" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
        </div>
        <AreaTesto etichetta="Note" placeholder="Orari di montaggio, accessi, palco…" value={note} onChange={(e) => setNote(e.target.value)} />
      </Scheda>

      <Pulsante type="submit" grande pieno caricamento={salvataggio} disabled={!online}>
        {!online ? 'Serve la connessione per salvare' : l ? 'Salva modifiche' : 'Crea lavoro'}
      </Pulsante>
    </form>
  )
}

export function NuovoLavoro() {
  const naviga = useNavigate()
  const [parametri] = useSearchParams()
  const salva = useSalvaLavoro()
  return (
    <>
      <Intestazione titolo="Nuovo lavoro" indietro />
      <Modulo
        clienteIniziale={parametri.get('cliente') ?? undefined}
        salvataggio={salva.isPending}
        salva={(dati, stato) =>
          salva.mutate(
            { dati, stato },
            {
              onSuccess: (id) => {
                toast.success('Lavoro creato: ora aggiungi il materiale')
                naviga(`/lavori/${id}`, { replace: true })
              },
              onError: (e) => toast.error(`Non salvato: ${messaggioErrore(e)}`),
            },
          )
        }
      />
    </>
  )
}

export function ModificaLavoro() {
  const { id = '' } = useParams()
  const naviga = useNavigate()
  const lavoro = useLavoro(id)
  const salva = useSalvaLavoro(id)

  if (lavoro.isError && !lavoro.data) {
    return (
      <>
        <Intestazione titolo="Modifica lavoro" indietro />
        <SchermataErrore errore={lavoro.error} riprova={() => void lavoro.refetch()} />
      </>
    )
  }
  if (lavoro.data === null) {
    return (
      <>
        <Intestazione titolo="Modifica lavoro" indietro />
        <StatoVuoto icona={<CalendarX />} titolo="Lavoro non trovato" />
      </>
    )
  }
  return (
    <>
      <Intestazione titolo="Modifica lavoro" sottotitolo={lavoro.data ? `#${lavoro.data.numero} · ${lavoro.data.nome}` : undefined} indietro />
      {lavoro.data && (
        <Modulo
          key={lavoro.data.id}
          lavoro={lavoro.data}
          salvataggio={salva.isPending}
          salva={(dati) =>
            salva.mutate(
              { dati },
              {
                onSuccess: () => {
                  toast.success('Modifiche salvate')
                  naviga(-1)
                },
                onError: (e) => toast.error(`Non salvato: ${messaggioErrore(e)}`),
              },
            )
          }
        />
      )}
    </>
  )
}
