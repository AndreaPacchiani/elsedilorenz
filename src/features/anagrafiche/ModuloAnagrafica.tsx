import { Archive, UserX } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { AreaTesto } from '../../components/ui/AreaTesto'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { useOnline } from '../../lib/online'
import type { Anagrafica } from '../../types/database'
import { messaggioErrore } from '../inventario/azioni'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useAnagrafica, useArchiviaAnagrafica, useSalvaAnagrafica, type DatiAnagrafica } from './dati'

function Spunta({ etichetta, valore, cambia }: { etichetta: string; valore: boolean; cambia: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-transparent bg-superficie-2 px-4 has-checked:border-primario has-checked:bg-primario/10">
      <input type="checkbox" checked={valore} onChange={(e) => cambia(e.target.checked)} className="size-5 accent-primario" />
      <span className="font-semibold">{etichetta}</span>
    </label>
  )
}

type Props = {
  anagrafica?: Anagrafica
  salvataggio: boolean
  salva: (dati: DatiAnagrafica) => void
  /** Ruolo proposto per una nuova anagrafica */
  fornitore?: boolean
}

function Modulo({ anagrafica: a, salvataggio, salva, fornitore = false }: Props) {
  const online = useOnline()
  const [ragione, setRagione] = useState(a?.ragione_sociale ?? '')
  const [cliente, setCliente] = useState(a?.is_cliente ?? !fornitore)
  const [isFornitore, setIsFornitore] = useState(a?.is_fornitore ?? fornitore)
  const [referente, setReferente] = useState(a?.referente ?? '')
  const [telefono, setTelefono] = useState(a?.telefono ?? '')
  const [email, setEmail] = useState(a?.email ?? '')
  const [piva, setPiva] = useState(a?.partita_iva ?? '')
  const [cf, setCf] = useState(a?.codice_fiscale ?? '')
  const [indirizzo, setIndirizzo] = useState(a?.indirizzo ?? '')
  const [note, setNote] = useState(a?.note ?? '')
  const [errori, setErrori] = useState<Record<string, string>>({})

  function invia(ev: FormEvent) {
    ev.preventDefault()
    const e: Record<string, string> = {}
    if (!ragione.trim()) e.ragione = 'Scrivi il nome o la ragione sociale'
    if (!cliente && !isFornitore) e.ruolo = 'Scegli almeno uno dei due'
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) e.email = 'Email non valida'
    setErrori(e)
    if (Object.keys(e).length) {
      toast.error('Controlla i campi evidenziati')
      return
    }
    const t = (s: string) => s.trim() || null
    salva({
      ragione_sociale: ragione.trim(),
      is_cliente: cliente,
      is_fornitore: isFornitore,
      referente: t(referente),
      telefono: t(telefono),
      email: t(email),
      partita_iva: t(piva),
      codice_fiscale: t(cf)?.toUpperCase() ?? null,
      indirizzo: t(indirizzo),
      note: t(note),
    })
  }

  return (
    <form onSubmit={invia} className="space-y-4 p-4" noValidate>
      <Scheda titolo="Chi è" className="space-y-4">
        <Campo
          etichetta="Nome e cognome o ragione sociale"
          value={ragione}
          onChange={(e) => setRagione(e.target.value)}
          errore={errori.ragione}
          autoCapitalize="words"
        />
        <div>
          <div className="flex gap-2">
            <Spunta etichetta="Cliente" valore={cliente} cambia={setCliente} />
            <Spunta etichetta="Fornitore" valore={isFornitore} cambia={setIsFornitore} />
          </div>
          {errori.ruolo && <p className="mt-1.5 text-sm text-guasto">{errori.ruolo}</p>}
        </div>
      </Scheda>

      <Scheda titolo="Contatti" className="space-y-4">
        <Campo etichetta="Referente" value={referente} onChange={(e) => setReferente(e.target.value)} autoCapitalize="words" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etichetta="Telefono" type="tel" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
          <Campo etichetta="Email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} errore={errori.email} autoCapitalize="off" />
        </div>
      </Scheda>

      <Scheda titolo="Dati per i preventivi" className="space-y-4">
        <AreaTesto etichetta="Indirizzo" rows={2} value={indirizzo} onChange={(e) => setIndirizzo(e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etichetta="Partita IVA" inputMode="numeric" value={piva} onChange={(e) => setPiva(e.target.value)} />
          <Campo etichetta="Codice fiscale" value={cf} onChange={(e) => setCf(e.target.value)} autoCapitalize="characters" />
        </div>
        <AreaTesto etichetta="Note" value={note} onChange={(e) => setNote(e.target.value)} />
      </Scheda>

      <Pulsante type="submit" grande pieno caricamento={salvataggio} disabled={!online}>
        {!online ? 'Serve la connessione per salvare' : a ? 'Salva modifiche' : 'Salva'}
      </Pulsante>
    </form>
  )
}

export function NuovaAnagrafica() {
  const naviga = useNavigate()
  const [parametri] = useSearchParams()
  const salva = useSalvaAnagrafica()

  return (
    <>
      <Intestazione titolo="Nuovo cliente" indietro />
      <Modulo
        salvataggio={salva.isPending}
        fornitore={parametri.get('tipo') === 'fornitore'}
        salva={(dati) =>
          salva.mutate(dati, {
            onSuccess: (id) => {
              toast.success('Salvato in rubrica')
              naviga(`/clienti/${id}`, { replace: true })
            },
            onError: (e) => toast.error(`Non salvato: ${messaggioErrore(e)}`),
          })
        }
      />
    </>
  )
}

export function ModificaAnagrafica() {
  const { id = '' } = useParams()
  const naviga = useNavigate()
  const anagrafica = useAnagrafica(id)
  const salva = useSalvaAnagrafica(id)
  const archivia = useArchiviaAnagrafica(id)
  const online = useOnline()

  if (anagrafica.isError && !anagrafica.data) {
    return (
      <>
        <Intestazione titolo="Modifica" indietro />
        <SchermataErrore errore={anagrafica.error} riprova={() => void anagrafica.refetch()} />
      </>
    )
  }
  if (anagrafica.data === null) {
    return (
      <>
        <Intestazione titolo="Modifica" indietro />
        <StatoVuoto icona={<UserX />} titolo="Non trovato" />
      </>
    )
  }

  function confermaArchivio() {
    if (!window.confirm('Archiviare? Sparirà dalla rubrica, ma lavori e preventivi passati restano.')) return
    archivia.mutate(undefined, {
      onSuccess: () => {
        toast.success('Archiviato')
        naviga('/clienti', { replace: true })
      },
      onError: (e) => toast.error(`Non archiviato: ${messaggioErrore(e)}`),
    })
  }

  return (
    <>
      <Intestazione titolo="Modifica" sottotitolo={anagrafica.data?.ragione_sociale} indietro />
      {anagrafica.data && (
        <>
          <Modulo
            key={anagrafica.isPlaceholderData ? 'bozza' : 'dati'}
            anagrafica={anagrafica.data}
            salvataggio={salva.isPending}
            salva={(dati) =>
              salva.mutate(dati, {
                onSuccess: () => {
                  toast.success('Modifiche salvate')
                  naviga(-1)
                },
                onError: (e) => toast.error(`Non salvato: ${messaggioErrore(e)}`),
              })
            }
          />
          <div className="px-4">
            <Pulsante variante="pericolo" pieno icona={<Archive className="size-5" />} caricamento={archivia.isPending} disabled={!online} onClick={confermaArchivio}>
              Archivia
            </Pulsante>
          </div>
        </>
      )}
    </>
  )
}
