import type { AuthError } from '@supabase/supabase-js'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Eye, EyeOff, KeyRound, Moon, Sun, UserRound } from 'lucide-react'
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
import { funzioneDbMancante } from '../dipendenti/dati'
import { messaggioErrore } from '../inventario/azioni'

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
    onError: (e) => toast.error('Profilo non salvato', { description: messaggioErrore(e) }),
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

/** Messaggio leggibile per gli errori di Supabase Auth */
function erroreAuth(e: AuthError): string {
  switch (e.code) {
    case 'same_password':
      return 'La nuova password deve essere diversa da quella attuale'
    case 'weak_password':
      return 'Password troppo debole: usane una più lunga o meno comune'
    case 'reauthentication_needed':
    case 'reauth_nonce_missing':
      return 'Supabase chiede una conferma via email che qui non arriva: va eseguito lo script 0010_password.sql (README, sezione 7)'
    case 'over_request_rate_limit':
      return 'Troppi tentativi: aspetta qualche minuto e riprova'
    default:
      return e.message
  }
}

function CambioPassword() {
  const { sessione } = useAuth()
  const online = useOnline()
  const [attuale, setAttuale] = useState('')
  const [nuova, setNuova] = useState('')
  const [conferma, setConferma] = useState('')
  const [mostra, setMostra] = useState(false)

  const cambia = useMutation({
    mutationFn: async () => {
      // Di solito: funzione del database (0010), che controlla quella attuale
      const { error } = await supabase.rpc('cambia_mia_password', { p_attuale: attuale, p_nuova: nuova })
      if (!error) return
      if (!funzioneDbMancante(error)) throw error

      // Migrazione 0010 non ancora eseguita: Supabase Auth, dopo aver
      // verificato la password attuale rientrando
      const email = sessione?.user.email
      if (!email) throw new Error('Accesso scaduto: esci e rientra')
      const accesso = await supabase.auth.signInWithPassword({ email, password: attuale })
      if (accesso.error) {
        throw new Error(accesso.error.code === 'invalid_credentials' ? 'La password attuale non è giusta' : erroreAuth(accesso.error))
      }
      const { error: errAuth } = await supabase.auth.updateUser({ password: nuova })
      if (errAuth) throw new Error(erroreAuth(errAuth))
    },
    onSuccess: () => {
      setAttuale('')
      setNuova('')
      setConferma('')
      toast.success('Password cambiata')
    },
    onError: (e) => toast.error('Password non cambiata', { description: messaggioErrore(e) }),
  })

  const troppoCorta = nuova.length > 0 && nuova.length < 8
  const diverse = conferma.length > 0 && conferma !== nuova
  const valida = attuale.length > 0 && nuova.length >= 8 && nuova === conferma
  const tipo = mostra ? 'text' : 'password'

  function invia(e: FormEvent) {
    e.preventDefault()
    if (valida) cambia.mutate()
  }

  return (
    <form onSubmit={invia} className="space-y-3">
      <Campo
        etichetta="Password attuale"
        type={tipo}
        autoComplete="current-password"
        autoCapitalize="none"
        spellCheck={false}
        value={attuale}
        onChange={(e) => setAttuale(e.target.value)}
        destra={
          <button
            type="button"
            onClick={() => setMostra((m) => !m)}
            aria-label={mostra ? 'Nascondi le password' : 'Mostra le password'}
            aria-pressed={mostra}
            className="flex size-12 items-center justify-center rounded-lg text-testo-tenue"
          >
            {mostra ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        }
      />
      <Campo
        etichetta="Nuova password"
        type={tipo}
        autoComplete="new-password"
        autoCapitalize="none"
        spellCheck={false}
        value={nuova}
        onChange={(e) => setNuova(e.target.value)}
        errore={troppoCorta ? 'Almeno 8 caratteri' : undefined}
      />
      <Campo
        etichetta="Ripeti la nuova password"
        type={tipo}
        autoComplete="new-password"
        autoCapitalize="none"
        spellCheck={false}
        value={conferma}
        onChange={(e) => setConferma(e.target.value)}
        errore={diverse ? 'Le due password non coincidono' : undefined}
      />
      <Pulsante type="submit" variante="secondario" pieno caricamento={cambia.isPending} disabled={!online || !valida}>
        Cambia password
      </Pulsante>
      <p className="text-sm text-testo-tenue">
        Non ricordi quella attuale? Chiedi a un responsabile: te ne imposta una nuova dalla tua scheda.
      </p>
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
