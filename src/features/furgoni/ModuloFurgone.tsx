import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { AreaTesto } from '../../components/ui/AreaTesto'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { useOnline } from '../../lib/online'
import type { Furgone } from '../../types/database'
import { messaggioErrore } from '../inventario/azioni'
import { useFurgoni, useSalvaFurgone } from './dati'

function Modulo({ furgone }: { furgone?: Furgone }) {
  const naviga = useNavigate()
  const online = useOnline()
  const salva = useSalvaFurgone()
  const [nome, setNome] = useState(furgone?.nome ?? '')
  const [targa, setTarga] = useState(furgone?.targa ?? '')
  const [assicurazione, setAssicurazione] = useState(furgone?.scadenza_assicurazione ?? '')
  const [revisione, setRevisione] = useState(furgone?.scadenza_revisione ?? '')
  const [bollo, setBollo] = useState(furgone?.scadenza_bollo ?? '')
  const [note, setNote] = useState(furgone?.note ?? '')

  function invia(e: FormEvent) {
    e.preventDefault()
    if (!nome.trim()) return
    salva.mutate(
      {
        id: furgone?.id,
        dati: {
          nome: nome.trim(),
          targa: targa.trim().toUpperCase().replace(/\s+/g, '') || null,
          scadenza_assicurazione: assicurazione || null,
          scadenza_revisione: revisione || null,
          scadenza_bollo: bollo || null,
          note: note.trim() || null,
        },
      },
      {
        onSuccess: (id) => {
          toast.success(furgone ? 'Furgone salvato' : 'Furgone aggiunto')
          naviga(`/furgoni/${id}`, { replace: true })
        },
        onError: (err) => toast.error('Non salvato', { description: messaggioErrore(err) }),
      },
    )
  }

  return (
    <form onSubmit={invia} className="space-y-4 p-4" noValidate>
      <Scheda className="space-y-4">
        <Campo etichetta="Nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="es. Ducato grande" autoCapitalize="sentences" required autoFocus={!furgone} />
        <Campo etichetta="Targa" value={targa} onChange={(e) => setTarga(e.target.value)} placeholder="es. AB123CD" autoCapitalize="characters" autoCorrect="off" spellCheck={false} className="font-mono" />
      </Scheda>
      <Scheda titolo="Scadenze" className="space-y-4">
        <p className="-mt-1 text-sm text-testo-tenue">Un mese prima la dashboard ti avvisa.</p>
        <Campo etichetta="Assicurazione" type="date" value={assicurazione} onChange={(e) => setAssicurazione(e.target.value)} />
        <Campo etichetta="Revisione" type="date" value={revisione} onChange={(e) => setRevisione(e.target.value)} />
        <Campo etichetta="Bollo" type="date" value={bollo} onChange={(e) => setBollo(e.target.value)} />
      </Scheda>
      <Scheda>
        <AreaTesto etichetta="Note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="es. portata 1.200 kg, sponda idraulica" />
      </Scheda>
      <Pulsante type="submit" grande pieno caricamento={salva.isPending} disabled={!online || !nome.trim()}>
        {furgone ? 'Salva' : 'Aggiungi furgone'}
      </Pulsante>
    </form>
  )
}

export function NuovoFurgone() {
  return (
    <>
      <Intestazione titolo="Nuovo furgone" indietro />
      <Modulo />
    </>
  )
}

export function ModificaFurgone() {
  const { id = '' } = useParams()
  const furgoni = useFurgoni()
  const f = furgoni.data?.find((x) => x.id === id)
  return (
    <>
      <Intestazione titolo="Modifica furgone" indietro />
      {furgoni.isPending ? (
        <div className="p-4">
          <div className="h-48 animate-pulse rounded-2xl bg-superficie" />
        </div>
      ) : f ? (
        <Modulo furgone={f} />
      ) : (
        <p className="p-4 text-testo-tenue">Furgone non trovato.</p>
      )}
    </>
  )
}
