import { useMutation, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Moon, Sun, UserRound } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { formatDataOra } from '../../lib/format'
import { useOnline } from '../../lib/online'
import { STATI_LAVORO, STATI_PEZZO } from '../../lib/stati'
import { supabase } from '../../lib/supabase'
import { impostaTema, useTema, type Tema } from '../../lib/tema'
import { useAuth } from '../auth/useAuth'

function SceltaTema() {
  const tema = useTema()
  const opzioni: { valore: Tema; etichetta: string; icona: ReactNode }[] = [
    { valore: 'scuro', etichetta: 'Scuro', icona: <Moon className="size-5" /> },
    { valore: 'chiaro', etichetta: 'Chiaro', icona: <Sun className="size-5" /> },
  ]
  return (
    <div className="grid grid-cols-2 gap-2 rounded-2xl bg-superficie-2 p-1" role="radiogroup" aria-label="Tema">
      {opzioni.map((o) => (
        <button
          key={o.valore}
          type="button"
          role="radio"
          aria-checked={tema === o.valore}
          onClick={() => impostaTema(o.valore)}
          className={[
            'flex min-h-12 items-center justify-center gap-2 rounded-xl font-semibold transition',
            tema === o.valore ? 'bg-superficie text-testo shadow' : 'text-testo-tenue',
          ].join(' ')}
        >
          {o.icona}
          {o.etichetta}
        </button>
      ))}
    </div>
  )
}

function ModificaNome() {
  const { profilo, sessione } = useAuth()
  const queryClient = useQueryClient()
  const online = useOnline()
  const [nome, setNome] = useState(profilo?.nome ?? '')
  const [telefono, setTelefono] = useState(profilo?.telefono ?? '')
  const cambiato = nome.trim() !== profilo?.nome || telefono.trim() !== (profilo?.telefono ?? '')

  const salva = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('profili')
        .update({ nome: nome.trim(), telefono: telefono.trim() || null })
        .eq('id', sessione!.user.id)
      if (error) throw error
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['profilo'] })
      toast.success('Profilo salvato')
    },
    onError: () => toast.error('Non sono riuscito a salvare il profilo'),
  })

  function invia(e: FormEvent) {
    e.preventDefault()
    salva.mutate()
  }

  return (
    <form onSubmit={invia} className="space-y-3">
      {profilo?.username ? (
        <Campo etichetta="Nome utente (per accedere)" value={profilo.username} readOnly disabled />
      ) : (
        <Campo etichetta="Email" value={sessione?.user.email ?? ''} readOnly disabled />
      )}
      <Campo
        etichetta="Il tuo nome"
        aiuto="Compare nello storico accanto a ogni movimento"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        autoComplete="name"
      />
      <Campo
        etichetta="Telefono"
        aiuto="Lo vedono i colleghi nella squadra dei lavori"
        type="tel"
        inputMode="tel"
        value={telefono}
        onChange={(e) => setTelefono(e.target.value)}
        autoComplete="tel"
      />
      <Pulsante
        type="submit"
        variante="secondario"
        pieno
        caricamento={salva.isPending}
        disabled={!online || !nome.trim() || !cambiato}
      >
        Salva profilo
      </Pulsante>
    </form>
  )
}

function CambioPassword() {
  const online = useOnline()
  const [nuova, setNuova] = useState('')
  const [conferma, setConferma] = useState('')

  const cambia = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({ password: nuova })
      if (error) throw error
    },
    onSuccess: () => {
      setNuova('')
      setConferma('')
      toast.success('Password cambiata')
    },
    onError: (e: Error) =>
      toast.error(
        e.message.toLowerCase().includes('different')
          ? 'La nuova password deve essere diversa da quella attuale'
          : 'Non sono riuscito a cambiare la password',
      ),
  })

  const troppoCorta = nuova.length > 0 && nuova.length < 8
  const diverse = conferma.length > 0 && conferma !== nuova

  function invia(e: FormEvent) {
    e.preventDefault()
    if (nuova.length >= 8 && nuova === conferma) cambia.mutate()
  }

  return (
    <form onSubmit={invia} className="space-y-3">
      <Campo
        etichetta="Nuova password"
        type="password"
        autoComplete="new-password"
        value={nuova}
        onChange={(e) => setNuova(e.target.value)}
        errore={troppoCorta ? 'Almeno 8 caratteri' : undefined}
      />
      <Campo
        etichetta="Ripeti la nuova password"
        type="password"
        autoComplete="new-password"
        value={conferma}
        onChange={(e) => setConferma(e.target.value)}
        errore={diverse ? 'Le due password non coincidono' : undefined}
      />
      <Pulsante
        type="submit"
        variante="secondario"
        pieno
        caricamento={cambia.isPending}
        disabled={!online || nuova.length < 8 || nuova !== conferma}
      >
        Cambia password
      </Pulsante>
    </form>
  )
}

export function Impostazioni() {
  return (
    <>
      <Intestazione titolo="Impostazioni" indietro />
      <div className="space-y-4 p-4">
        <Scheda titolo="Aspetto">
          <SceltaTema />
        </Scheda>

        <Scheda titolo={<span className="flex items-center gap-2"><UserRound className="size-5" /> Il mio profilo</span>}>
          <ModificaNome />
        </Scheda>

        <Scheda titolo={<span className="flex items-center gap-2"><KeyRound className="size-5" /> Password</span>}>
          <CambioPassword />
        </Scheda>

        <Scheda titolo="Legenda colori">
          <p className="mb-2 text-sm text-testo-tenue">Materiale</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(STATI_PEZZO).map(([chiave, s]) => (
              <BadgeStato key={chiave} colore={s.colore} etichetta={s.etichetta} />
            ))}
          </div>
          <p className="mt-4 mb-2 text-sm text-testo-tenue">Lavori</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(STATI_LAVORO).map(([chiave, s]) => (
              <BadgeStato key={chiave} colore={s.colore} etichetta={s.etichetta} tratteggiato={s.tratteggiato} />
            ))}
          </div>
        </Scheda>

        <p className="pt-2 text-center text-sm text-testo-tenue">
          Versione {__VERSIONE_APP__} · {formatDataOra(__DATA_BUILD__)}
        </p>
      </div>
    </>
  )
}
