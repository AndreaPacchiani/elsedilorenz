import { CircleCheck, Copy, RefreshCw, Share2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { useOnline } from '../../lib/online'
import type { RuoloUtente } from '../../types/database'
import { messaggioErrore } from '../inventario/azioni'
import { generaPassword, proponiUsername, RUOLI, useCreaDipendente, USERNAME_VALIDO } from './dati'

/** Testo da mandare al dipendente con i dati per entrare */
function testoCredenziali(nome: string, username: string, password: string): string {
  return `Ciao ${nome.split(' ')[0]}, ecco il tuo accesso all'app del magazzino:\n${window.location.origin}\nNome utente: ${username}\nPassword: ${password}\n(Puoi cambiarla da Altro › Profilo, password e aspetto.)`
}

/** Credenziali appena create: si condividono ora, poi la password non si vede più */
export function Credenziali({ nome, username, password }: { nome: string; username: string; password: string }) {
  const testo = testoCredenziali(nome, username, password)

  async function condividi() {
    try {
      if (navigator.share) await navigator.share({ title: 'Accesso al magazzino', text: testo })
      else {
        await navigator.clipboard.writeText(testo)
        toast.success('Copiato: incollalo in un messaggio')
      }
    } catch {
      // condivisione annullata
    }
  }

  async function copia() {
    try {
      await navigator.clipboard.writeText(testo)
      toast.success('Copiato')
    } catch {
      toast.error('Non riesco a copiare: scrivili a mano')
    }
  }

  return (
    <div className="space-y-3">
      <dl className="space-y-2 rounded-xl bg-superficie-2 p-3">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-testo-tenue">Nome utente</dt>
          <dd className="font-mono text-lg font-semibold select-all">{username}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-testo-tenue">Password</dt>
          <dd className="font-mono text-lg font-semibold break-all select-all">{password}</dd>
        </div>
      </dl>
      <p className="text-sm text-testo-tenue">Mandali ora: dopo, la password non si potrà più vedere (si può solo cambiare).</p>
      <div className="flex gap-2">
        <Pulsante className="flex-1" icona={<Share2 className="size-5" />} onClick={() => void condividi()}>
          Condividi
        </Pulsante>
        <Pulsante variante="secondario" className="flex-1" icona={<Copy className="size-5" />} onClick={() => void copia()}>
          Copia
        </Pulsante>
      </div>
    </div>
  )
}

export function NuovoDipendente() {
  const naviga = useNavigate()
  const online = useOnline()
  const crea = useCreaDipendente()
  const [nome, setNome] = useState('')
  const [username, setUsername] = useState('')
  const [usernameToccato, setUsernameToccato] = useState(false)
  const [password, setPassword] = useState(generaPassword)
  const [telefono, setTelefono] = useState('')
  const [ruolo, setRuolo] = useState<RuoloUtente>('tecnico')
  const [fatto, setFatto] = useState<{ id: string; nome: string; username: string; password: string } | null>(null)

  const user = usernameToccato ? username : proponiUsername(nome)
  const userErrato = user.length > 0 && !USERNAME_VALIDO.test(user)
  const passwordCorta = password.length > 0 && password.length < 8

  function invia(e: FormEvent) {
    e.preventDefault()
    if (!nome.trim() || !USERNAME_VALIDO.test(user) || password.length < 8) return
    crea.mutate(
      { nome: nome.trim(), username: user, password, telefono: telefono.trim() || null, ruolo },
      {
        onSuccess: ({ id }) => setFatto({ id, nome: nome.trim(), username: user, password }),
        onError: (err) => toast.error('Accesso non creato', { description: messaggioErrore(err) }),
      },
    )
  }

  if (fatto) {
    return (
      <>
        <Intestazione titolo="Accesso creato" indietro />
        <div className="space-y-4 p-4">
          <Scheda>
            <p className="mb-3 flex items-center gap-2 text-lg font-semibold text-disponibile">
              <CircleCheck className="size-6" /> {fatto.nome} può entrare nell'app
            </p>
            <Credenziali nome={fatto.nome} username={fatto.username} password={fatto.password} />
          </Scheda>
          <Pulsante variante="secondario" pieno onClick={() => naviga(`/dipendenti/${fatto.id}`, { replace: true })}>
            Apri la sua scheda
          </Pulsante>
        </div>
      </>
    )
  }

  return (
    <>
      <Intestazione titolo="Nuovo dipendente" indietro />
      <form onSubmit={invia} className="space-y-4 p-4" noValidate>
        <Scheda className="space-y-4">
          <Campo etichetta="Nome e cognome" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" autoCapitalize="words" required autoFocus />
          <Campo
            etichetta="Nome utente (per entrare)"
            value={user}
            onChange={(e) => {
              setUsernameToccato(true)
              setUsername(e.target.value.toLowerCase().replace(/\s+/g, '.'))
            }}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            errore={userErrato ? 'Da 3 a 30 caratteri: lettere minuscole, numeri, punto o trattino' : undefined}
            aiuto="Lo scrive al posto dell'email nella pagina di accesso"
          />
          <Campo
            etichetta="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="font-mono"
            errore={passwordCorta ? 'Almeno 8 caratteri' : undefined}
            aiuto="Proposta facile da dettare: la potrà cambiare lui"
            destra={
              <button
                type="button"
                onClick={() => setPassword(generaPassword())}
                aria-label="Genera un'altra password"
                className="flex size-12 items-center justify-center rounded-lg text-primario"
              >
                <RefreshCw className="size-5" />
              </button>
            }
          />
          <Campo etichetta="Telefono" type="tel" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} autoComplete="off" />
        </Scheda>

        <Scheda titolo="Cosa può fare">
          <div className="space-y-2" role="radiogroup" aria-label="Ruolo">
            {(['tecnico', 'admin'] as const).map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={ruolo === r}
                onClick={() => setRuolo(r)}
                className={`flex w-full items-start gap-3 rounded-xl p-3 text-left ring-1 ${ruolo === r ? 'bg-primario/10 ring-primario/60' : 'ring-bordo active:bg-superficie-2'}`}
              >
                <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${ruolo === r ? 'border-primario' : 'border-testo-tenue/50'}`}>
                  {ruolo === r && <span className="size-2.5 rounded-full bg-primario" />}
                </span>
                <span>
                  <span className="block font-semibold">{RUOLI[r].etichetta}</span>
                  <span className="block text-sm text-testo-tenue">{RUOLI[r].spiegazione}</span>
                </span>
              </button>
            ))}
          </div>
        </Scheda>

        <Pulsante type="submit" grande pieno caricamento={crea.isPending} disabled={!online || !nome.trim() || !USERNAME_VALIDO.test(user) || password.length < 8}>
          Crea accesso
        </Pulsante>
        {!online && <p className="text-center text-sm text-fuori">Serve la connessione per creare l'accesso.</p>}
      </form>
    </>
  )
}
