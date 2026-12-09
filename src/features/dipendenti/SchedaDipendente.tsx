import { Check, KeyRound, Pencil, Phone, RefreshCw, UserCheck, UserX } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Campo } from '../../components/ui/Campo'
import { Foglio } from '../../components/ui/Foglio'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { Selezione } from '../../components/ui/Selezione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatEuro } from '../../lib/format'
import { useOnline } from '../../lib/online'
import type { Profilo, RuoloUtente } from '../../types/database'
import { useAuth } from '../auth/useAuth'
import { Dettagli } from '../inventario/Dettagli'
import { messaggioErrore } from '../inventario/azioni'
import { SchermataErrore } from '../inventario/SchermataErrore'
import {
  daPagare,
  generaPassword,
  lavoroSvolto,
  RUOLI,
  telefonoLink,
  totale,
  useAssegnazioni,
  useModificaProfilo,
  useNuovaPassword,
  useProfili,
  useSegnaPagato,
  type AssegnazioneConLavoro,
} from './dati'
import { RigaCompenso } from './MieiCompensi'
import { Credenziali } from './NuovoDipendente'

function FoglioModifica({ profilo, chiudi }: { profilo: Profilo; chiudi: () => void }) {
  const { sessione } = useAuth()
  const online = useOnline()
  const modifica = useModificaProfilo(profilo.id)
  const [nome, setNome] = useState(profilo.nome)
  const [telefono, setTelefono] = useState(profilo.telefono ?? '')
  const [ruolo, setRuolo] = useState<RuoloUtente>(profilo.ruolo)
  const io = profilo.id === sessione?.user.id

  function salva(e: FormEvent, esci: () => void) {
    e.preventDefault()
    if (!nome.trim()) return
    if (io && ruolo !== 'admin' && !window.confirm('Togli a te stesso il ruolo di responsabile? Non potrai più gestire lavori e dipendenti.')) return
    modifica.mutate(
      { nome: nome.trim(), telefono: telefono.trim() || null, ruolo },
      {
        onSuccess: () => {
          toast.success('Salvato')
          esci()
        },
        onError: (err) => toast.error('Non salvato', { description: messaggioErrore(err) }),
      },
    )
  }

  return (
    <Foglio etichetta="Modifica dipendente" chiudi={chiudi}>
      {(esci) => (
        <form onSubmit={(e) => salva(e, esci)} className="space-y-4 px-5 pb-5">
          <h2 className="text-xl font-bold">Modifica</h2>
          <Campo etichetta="Nome e cognome" value={nome} onChange={(e) => setNome(e.target.value)} autoCapitalize="words" />
          <Campo etichetta="Telefono" type="tel" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
          <Selezione etichetta="Ruolo" value={ruolo} onChange={(e) => setRuolo(e.target.value as RuoloUtente)} aiuto={RUOLI[ruolo].spiegazione}>
            <option value="tecnico">{RUOLI.tecnico.etichetta}</option>
            <option value="admin">{RUOLI.admin.etichetta}</option>
          </Selezione>
          <Pulsante type="submit" grande pieno caricamento={modifica.isPending} disabled={!online || !nome.trim()}>
            Salva
          </Pulsante>
        </form>
      )}
    </Foglio>
  )
}

function FoglioPassword({ profilo, chiudi }: { profilo: Profilo; chiudi: () => void }) {
  const online = useOnline()
  const cambia = useNuovaPassword()
  const [password, setPassword] = useState(generaPassword)
  const [fatta, setFatta] = useState<string | null>(null)

  function conferma(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) return
    cambia.mutate(
      { id: profilo.id, password },
      {
        onSuccess: () => setFatta(password),
        onError: (err) => toast.error('Password non cambiata', { description: messaggioErrore(err) }),
      },
    )
  }

  return (
    <Foglio etichetta="Nuova password" chiudi={chiudi}>
      {(esci) =>
        fatta ? (
          <div className="space-y-4 px-5 pb-5">
            <h2 className="flex items-center gap-2 text-xl font-bold text-disponibile">
              <Check className="size-6" /> Password cambiata
            </h2>
            <Credenziali nome={profilo.nome} username={profilo.username ?? '(la sua email)'} password={fatta} />
            <Pulsante variante="fantasma" pieno onClick={esci}>
              Fatto
            </Pulsante>
          </div>
        ) : (
          <form onSubmit={conferma} className="space-y-4 px-5 pb-5">
            <h2 className="text-xl font-bold">Nuova password per {profilo.nome}</h2>
            <p className="text-sm text-testo-tenue">Se l'ha dimenticata: quella vecchia smette di funzionare subito.</p>
            <Campo
              etichetta="Nuova password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              autoCapitalize="none"
              spellCheck={false}
              className="font-mono"
              errore={password.length > 0 && password.length < 8 ? 'Almeno 8 caratteri' : undefined}
              destra={
                <button type="button" onClick={() => setPassword(generaPassword())} aria-label="Genera un'altra password" className="flex size-12 items-center justify-center rounded-lg text-primario">
                  <RefreshCw className="size-5" />
                </button>
              }
            />
            <Pulsante type="submit" grande pieno caricamento={cambia.isPending} disabled={!online || password.length < 8}>
              Cambia password
            </Pulsante>
          </form>
        )
      }
    </Foglio>
  )
}

function Compensi({ voci }: { voci: AssegnazioneConLavoro[] }) {
  const online = useOnline()
  const pagato = useSegnaPagato()
  const [ora] = useState(() => new Date())
  const valide = voci.filter((a) => a.lavoro.stato !== 'annullato')
  const perData = (x: AssegnazioneConLavoro, y: AssegnazioneConLavoro) => y.lavoro.data_uscita.localeCompare(x.lavoro.data_uscita)
  const dovuti = valide.filter((a) => daPagare(a) && lavoroSvolto(a.lavoro, ora)).sort(perData)
  const inProgramma = valide.filter((a) => a.pagato_at === null && !lavoroSvolto(a.lavoro, ora)).sort((x, y) => -perData(x, y))
  const pagati = valide.filter((a) => a.pagato_at !== null).sort((x, y) => (y.pagato_at ?? '').localeCompare(x.pagato_at ?? ''))
  const anno = ora.getFullYear()

  function segna(ids: string[], si: boolean, messaggio: string) {
    pagato.mutate({ ids, pagato: si }, { onSuccess: () => toast.success(messaggio), onError: (e) => toast.error(messaggioErrore(e)) })
  }

  function tuttiPagati() {
    if (!window.confirm(`Segnare pagati ${dovuti.length} compensi, in tutto ${formatEuro(totale(dovuti))}?`)) return
    segna(dovuti.map((a) => a.id), true, 'Compensi segnati come pagati')
  }

  const bottone = (a: AssegnazioneConLavoro, si: boolean) => (
    <button
      type="button"
      disabled={!online || pagato.isPending}
      onClick={() => segna([a.id], si, si ? 'Segnato pagato' : 'Di nuovo da pagare')}
      className={`h-9 shrink-0 rounded-full px-3 text-[13px] font-semibold disabled:opacity-40 ${si ? 'bg-disponibile/15 text-disponibile' : 'bg-testo/[0.07] text-testo-tenue'}`}
    >
      {si ? 'Pagato' : 'Annulla'}
    </button>
  )

  return (
    <section className="space-y-4">
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-superficie p-3.5">
          <dt className="text-sm text-testo-tenue">Da pagare</dt>
          <dd className={`mt-1 text-[26px] leading-none font-semibold tabular-nums ${dovuti.length ? 'text-fuori' : ''}`}>{formatEuro(totale(dovuti))}</dd>
        </div>
        <div className="rounded-2xl bg-superficie p-3.5">
          <dt className="text-sm text-testo-tenue">Pagati nel {anno}</dt>
          <dd className="mt-1 text-[26px] leading-none font-semibold tabular-nums">
            {formatEuro(totale(pagati.filter((a) => new Date(a.pagato_at!).getFullYear() === anno)))}
          </dd>
        </div>
      </dl>

      {dovuti.length > 0 && (
        <div>
          <h2 className="titolo-gruppo flex justify-between">
            <span>Da pagare · lavori fatti</span>
            {dovuti.length > 1 && (
              <button type="button" onClick={tuttiPagati} disabled={!online || pagato.isPending} className="font-semibold normal-case text-primario disabled:opacity-40">
                Tutti pagati
              </button>
            )}
          </h2>
          <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie">
            {dovuti.map((a) => (
              <RigaCompenso key={a.id} a={a} destra={bottone(a, true)} />
            ))}
          </ul>
        </div>
      )}
      {inProgramma.length > 0 && (
        <div>
          <h2 className="titolo-gruppo">In programma</h2>
          <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie">
            {inProgramma.map((a) => (
              <RigaCompenso key={a.id} a={a} />
            ))}
          </ul>
        </div>
      )}
      {pagati.length > 0 && (
        <div>
          <h2 className="titolo-gruppo">Pagati</h2>
          <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie">
            {pagati.slice(0, 30).map((a) => (
              <RigaCompenso key={a.id} a={a} destra={bottone(a, false)} />
            ))}
          </ul>
        </div>
      )}
      {valide.length === 0 && (
        <p className="rounded-2xl bg-superficie px-4 py-3.5 text-testo-tenue">
          Ancora nessun lavoro. Lo metti in squadra dalla scheda di un lavoro, con mansione e compenso.
        </p>
      )}
    </section>
  )
}

export function SchedaDipendente() {
  const { id = '' } = useParams()
  const { sessione } = useAuth()
  const online = useOnline()
  const profili = useProfili()
  const assegnazioni = useAssegnazioni()
  const [foglio, setFoglio] = useState<'modifica' | 'password' | null>(null)
  const p = profili.data?.find((x) => x.id === id)
  const modifica = useModificaProfilo(id)

  if (profili.isError && !profili.data) {
    return (
      <>
        <Intestazione titolo="Dipendente" indietro />
        <SchermataErrore errore={profili.error} riprova={() => void profili.refetch()} />
      </>
    )
  }
  if (profili.isPending) {
    return (
      <>
        <Intestazione titolo="Caricamento…" indietro />
        <div className="p-4">
          <div className="h-40 animate-pulse rounded-2xl bg-superficie" />
        </div>
      </>
    )
  }
  if (!p) {
    return (
      <>
        <Intestazione titolo="Dipendente" indietro />
        <StatoVuoto icona={<UserX />} titolo="Persona non trovata" />
      </>
    )
  }

  const io = p.id === sessione?.user.id
  const tel = telefonoLink(p.telefono)

  function cambiaAccesso() {
    const domanda = p!.attivo
      ? `Disattivare ${p!.nome}? Non potrà più entrare nell'app (i suoi lavori e compensi restano).`
      : `Riattivare ${p!.nome}? Potrà di nuovo entrare con il suo nome utente e la sua password.`
    if (!window.confirm(domanda)) return
    modifica.mutate(
      { attivo: !p!.attivo },
      {
        onSuccess: () => toast.success(p!.attivo ? 'Accesso disattivato' : 'Accesso riattivato'),
        onError: (e) => toast.error(messaggioErrore(e)),
      },
    )
  }

  return (
    <>
      <Intestazione
        titolo={p.nome || 'Senza nome'}
        sottotitolo={[RUOLI[p.ruolo].etichetta, p.username && `@${p.username}`].filter(Boolean).join(' · ')}
        indietro
        azioni={
          <button type="button" onClick={() => setFoglio('modifica')} aria-label="Modifica" className="flex items-center justify-center rounded-full">
            <Pencil className="size-6" />
          </button>
        }
      />
      <div className="space-y-4 p-4">
        <Scheda>
          <div className="mb-3">
            {p.attivo ? <BadgeStato colore="disponibile" etichetta="Accesso attivo" /> : <BadgeStato colore="dismesso" etichetta="Disattivato" />}
          </div>
          <Dettagli
            righe={[
              ['Nome utente', p.username ? <span className="font-mono">{p.username}</span> : 'Entra con la sua email'],
              [
                'Telefono',
                tel && (
                  <a href={tel} className="inline-flex items-center gap-1 text-primario">
                    <Phone className="size-4" /> {p.telefono}
                  </a>
                ),
              ],
              ['Ruolo', RUOLI[p.ruolo].etichetta],
            ]}
          />
          <div className="mt-4 flex flex-col gap-2">
            <Pulsante variante="secondario" pieno icona={<KeyRound className="size-5" />} disabled={!online} onClick={() => setFoglio('password')}>
              Nuova password
            </Pulsante>
            {!io && (
              <Pulsante
                variante={p.attivo ? 'pericolo' : 'secondario'}
                pieno
                icona={p.attivo ? <UserX className="size-5" /> : <UserCheck className="size-5" />}
                caricamento={modifica.isPending}
                disabled={!online}
                onClick={cambiaAccesso}
              >
                {p.attivo ? 'Disattiva accesso' : 'Riattiva accesso'}
              </Pulsante>
            )}
          </div>
        </Scheda>

        <h2 className="titolo-gruppo !mb-0">Compensi</h2>
        {assegnazioni.isPending ? (
          <div className="h-24 animate-pulse rounded-2xl bg-superficie" />
        ) : (
          <Compensi voci={(assegnazioni.data ?? []).filter((a) => a.profilo_id === p.id)} />
        )}
      </div>

      {foglio === 'modifica' && <FoglioModifica profilo={p} chiudi={() => setFoglio(null)} />}
      {foglio === 'password' && <FoglioPassword profilo={p} chiudi={() => setFoglio(null)} />}
    </>
  )
}
