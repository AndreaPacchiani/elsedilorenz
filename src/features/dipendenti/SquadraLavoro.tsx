import { CircleCheck, Phone, TriangleAlert, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AreaTesto } from '../../components/ui/AreaTesto'
import { Campo } from '../../components/ui/Campo'
import { Foglio } from '../../components/ui/Foglio'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { formatData, formatEuro } from '../../lib/format'
import { conMouse } from '../../lib/mouse'
import { leggiNumero, testoNumero } from '../../lib/numeri'
import { useOnline } from '../../lib/online'
import type { Lavoro, Profilo } from '../../types/database'
import { useAuth } from '../auth/useAuth'
import { messaggioErrore } from '../inventario/azioni'
import {
  impegniSovrapposti,
  MANSIONI,
  telefonoLink,
  totale,
  useAssegnazioni,
  useProfili,
  useRimuoviAssegnazione,
  useSalvaAssegnazione,
  useSegnaPagato,
  useSquadra,
  type AssegnazioneConLavoro,
  type LavoroBreve,
} from './dati'

type LavoroSquadra = Pick<Lavoro, 'id' | 'numero' | 'nome' | 'stato' | 'data_uscita' | 'data_rientro_prevista'>

/** Iniziali per il cerchietto: "Mario Rossi" → "MR" */
export function Iniziali({ nome, className = '' }: { nome: string; className?: string }) {
  const lettere = nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  return (
    <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-primario/15 text-sm font-bold text-primario ${className}`}>
      {lettere || '?'}
    </span>
  )
}

/** "anche su #12 Matrimonio (3 giu)" */
function testoImpegni(lavori: LavoroBreve[]): string {
  return lavori.map((l) => `#${l.numero} ${l.nome} (${formatData(l.data_uscita)})`).join(', ')
}

/** Squadra del lavoro: il responsabile la compone, il dipendente la vede */
export function SquadraLavoro({ lavoro }: { lavoro: LavoroSquadra }) {
  const { admin } = useAuth()
  return admin ? <SquadraResponsabile lavoro={lavoro} /> : <SquadraDipendente lavoro={lavoro} />
}

function SquadraDipendente({ lavoro }: { lavoro: LavoroSquadra }) {
  const { sessione } = useAuth()
  const squadra = useSquadra(lavoro.id)
  const mie = useAssegnazioni()
  const mia = mie.data?.find((a) => a.lavoro_id === lavoro.id && a.profilo_id === sessione?.user.id)

  return (
    <Scheda titolo="Squadra">
      {mia && (
        <div className="mb-3 rounded-xl bg-primario/10 px-3 py-2.5 text-sm">
          <p className="font-semibold">
            Tu{mia.mansione ? `: ${mia.mansione}` : ''}
            {mia.compenso_eur !== null && <span className="font-normal text-testo-tenue"> · {formatEuro(Number(mia.compenso_eur))}</span>}
          </p>
          {mia.note && <p className="mt-0.5 whitespace-pre-line">{mia.note}</p>}
        </div>
      )}
      {squadra.isPending ? (
        <div className="h-12 animate-pulse rounded-xl bg-superficie-2" />
      ) : (
        <ul className="-mx-4 lista-ios border-y border-bordo">
          {(squadra.data ?? []).map((m) => {
            const tel = telefonoLink(m.telefono)
            return (
              <li key={m.profilo_id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                <Iniziali nome={m.nome} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {m.nome}
                    {m.profilo_id === sessione?.user.id && <span className="text-testo-tenue"> (tu)</span>}
                  </span>
                  {m.mansione && <span className="block truncate text-sm text-testo-tenue">{m.mansione}</span>}
                </span>
                {tel && m.profilo_id !== sessione?.user.id && (
                  <a href={tel} aria-label={`Chiama ${m.nome}`} className="flex size-11 items-center justify-center rounded-full text-primario active:bg-superficie-2">
                    <Phone className="size-5" />
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Scheda>
  )
}

function SquadraResponsabile({ lavoro }: { lavoro: LavoroSquadra }) {
  const assegnazioni = useAssegnazioni()
  const profili = useProfili()
  const [foglio, setFoglio] = useState<{ assegnazione?: AssegnazioneConLavoro } | null>(null)
  const online = useOnline()

  const perId = new Map((profili.data ?? []).map((p) => [p.id, p]))
  const membri = (assegnazioni.data ?? [])
    .filter((a) => a.lavoro_id === lavoro.id)
    .sort((a, b) => (perId.get(a.profilo_id)?.nome ?? '').localeCompare(perId.get(b.profilo_id)?.nome ?? '', 'it'))
  const somma = totale(membri)
  const caricamento = assegnazioni.isPending || profili.isPending

  return (
    <Scheda
      titolo={`Squadra${membri.length ? ` · ${membri.length}` : ''}`}
      azione={somma > 0 && <span className="text-sm text-testo-tenue tabular-nums">Compensi {formatEuro(somma)}</span>}
    >
      {caricamento ? (
        <div className="h-12 animate-pulse rounded-xl bg-superficie-2" />
      ) : membri.length === 0 ? (
        <p className="mb-3 text-testo-tenue">Nessuno assegnato. Chi è in squadra vede il lavoro nella sua app e può fare carico e rientro.</p>
      ) : (
        <ul className="-mx-4 mb-3 lista-ios border-y border-bordo">
          {membri.map((a) => {
            const p = perId.get(a.profilo_id)
            const altri = impegniSovrapposti(assegnazioni.data ?? [], a.profilo_id, lavoro)
            return (
              <li key={a.id}>
                <button type="button" onClick={() => setFoglio({ assegnazione: a })} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-superficie-2">
                  <Iniziali nome={p?.nome ?? '?'} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {p?.nome ?? 'Persona'}
                      {p && !p.attivo && <span className="text-testo-tenue"> · disattivato</span>}
                    </span>
                    <span className="block truncate text-sm text-testo-tenue">
                      {[a.mansione, a.compenso_eur !== null ? formatEuro(Number(a.compenso_eur)) : null].filter(Boolean).join(' · ') || conMouse('Tocca per mansione e compenso')}
                      {a.pagato_at && <span className="text-disponibile"> · pagato</span>}
                    </span>
                    {altri.length > 0 && (
                      <span className="mt-0.5 flex items-start gap-1 text-sm text-fuori">
                        <TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> Anche su {testoImpegni(altri)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <Pulsante variante="secondario" pieno icona={<UserPlus className="size-5" />} disabled={!online || caricamento} onClick={() => setFoglio({})}>
        Aggiungi alla squadra
      </Pulsante>

      {foglio && (
        <FoglioAssegnazione
          lavoro={lavoro}
          assegnazione={foglio.assegnazione}
          assegnazioni={assegnazioni.data ?? []}
          profili={profili.data ?? []}
          chiudi={() => setFoglio(null)}
        />
      )}
    </Scheda>
  )
}

function FoglioAssegnazione({
  lavoro,
  assegnazione,
  assegnazioni,
  profili,
  chiudi,
}: {
  lavoro: LavoroSquadra
  assegnazione?: AssegnazioneConLavoro
  assegnazioni: AssegnazioneConLavoro[]
  profili: Profilo[]
  chiudi: () => void
}) {
  const online = useOnline()
  const salva = useSalvaAssegnazione()
  const rimuovi = useRimuoviAssegnazione()
  const pagato = useSegnaPagato()
  const [persona, setPersona] = useState(assegnazione?.profilo_id ?? '')
  const [mansione, setMansione] = useState(assegnazione?.mansione ?? '')
  const [compenso, setCompenso] = useState(testoNumero(assegnazione?.compenso_eur ?? null))
  const [note, setNote] = useState(assegnazione?.note ?? '')

  const giaDentro = new Set(assegnazioni.filter((a) => a.lavoro_id === lavoro.id).map((a) => a.profilo_id))
  const scegliibili = profili.filter((p) => p.attivo && !giaDentro.has(p.id))
  const nomePersona = profili.find((p) => p.id === persona)?.nome
  const cifra = leggiNumero(compenso)
  const cifraErrata = cifra !== null && (Number.isNaN(cifra) || cifra < 0)

  function conferma(esci: () => void) {
    if (!persona || cifraErrata) return
    salva.mutate(
      {
        id: assegnazione?.id,
        lavoro_id: lavoro.id,
        profilo_id: persona,
        dati: { mansione: mansione.trim() || null, compenso_eur: cifra, note: note.trim() || null },
      },
      {
        onSuccess: () => {
          toast.success(assegnazione ? 'Squadra aggiornata' : `${nomePersona ?? 'Persona'} in squadra`)
          esci()
        },
        onError: (e) => toast.error(messaggioErrore(e)),
      },
    )
  }

  function togli(esci: () => void) {
    if (!assegnazione || !window.confirm(`Togliere ${nomePersona ?? 'questa persona'} dalla squadra? Non vedrà più il lavoro.`)) return
    rimuovi.mutate(assegnazione.id, {
      onSuccess: () => {
        toast.success('Tolto dalla squadra')
        esci()
      },
      onError: (e) => toast.error(messaggioErrore(e)),
    })
  }

  function segnaPagato(esci: () => void) {
    if (!assegnazione) return
    pagato.mutate(
      { ids: [assegnazione.id], pagato: !assegnazione.pagato_at },
      {
        onSuccess: () => {
          toast.success(assegnazione.pagato_at ? 'Di nuovo da pagare' : 'Compenso segnato come pagato')
          esci()
        },
        onError: (e) => toast.error(messaggioErrore(e)),
      },
    )
  }

  return (
    <Foglio etichetta={assegnazione ? 'Modifica assegnazione' : 'Aggiungi alla squadra'} chiudi={chiudi}>
      {(esci) => (
        <form
          className="space-y-4 px-5 pb-5"
          onSubmit={(e) => {
            e.preventDefault()
            conferma(esci)
          }}
        >
          <h2 className="text-xl font-bold">{assegnazione ? nomePersona : 'Chi aggiungi?'}</h2>

          {!assegnazione &&
            (scegliibili.length === 0 ? (
              <p className="text-testo-tenue">
                Sono già tutti in squadra, o non ci sono dipendenti.{' '}
                <Link to="/dipendenti/nuovo" className="font-semibold text-primario">
                  Aggiungi un dipendente
                </Link>
              </p>
            ) : (
              <ul className="-mx-5 max-h-[38dvh] overflow-y-auto lista-ios border-y border-bordo" role="radiogroup" aria-label="Persona">
                {scegliibili.map((p) => {
                  const altri = impegniSovrapposti(assegnazioni, p.id, lavoro)
                  const scelto = persona === p.id
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={scelto}
                        onClick={() => setPersona(p.id)}
                        className={`flex min-h-14 w-full items-center gap-3 px-5 py-2 text-left ${scelto ? 'bg-primario/10' : 'active:bg-superficie-2'}`}
                      >
                        <Iniziali nome={p.nome} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{p.nome}</span>
                          {altri.length > 0 ? (
                            <span className="block text-sm text-fuori">Occupato: {testoImpegni(altri)}</span>
                          ) : (
                            <span className="block text-sm text-testo-tenue">Libero in queste date</span>
                          )}
                        </span>
                        {scelto && <CircleCheck className="size-6 shrink-0 text-primario" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            ))}

          {(persona || assegnazione) && (
            <>
              <div>
                <Campo etichetta="Mansione" value={mansione} onChange={(e) => setMansione(e.target.value)} placeholder="es. Fonico" autoCapitalize="sentences" />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {MANSIONI.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMansione(m)}
                      aria-pressed={mansione === m}
                      className={`h-9 rounded-full px-3 text-sm font-semibold ${mansione === m ? 'bg-primario-pieno text-su-primario' : 'bg-testo/[0.07] text-testo active:bg-testo/[0.12]'}`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <Campo
                etichetta="Compenso per questo lavoro (€)"
                inputMode="decimal"
                value={compenso}
                onChange={(e) => setCompenso(e.target.value)}
                placeholder="es. 120"
                errore={cifraErrata ? 'Scrivi una cifra, es. 120 o 85,50' : undefined}
                aiuto="Lo vede solo lui (e i responsabili)"
              />
              <AreaTesto etichetta="Note per lui" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="es. ritrovo in magazzino alle 7" />
            </>
          )}

          <Pulsante type="submit" pieno grande caricamento={salva.isPending} disabled={!online || !persona || cifraErrata}>
            {assegnazione ? 'Salva' : 'Aggiungi alla squadra'}
          </Pulsante>
          {assegnazione && (
            <div className="flex gap-2">
              {Number(assegnazione.compenso_eur ?? 0) > 0 && (
                <Pulsante variante="secondario" className="flex-1" caricamento={pagato.isPending} disabled={!online} onClick={() => segnaPagato(esci)}>
                  {assegnazione.pagato_at ? 'Segna da pagare' : 'Segna pagato'}
                </Pulsante>
              )}
              <Pulsante variante="pericolo" className="flex-1" caricamento={rimuovi.isPending} disabled={!online} onClick={() => togli(esci)}>
                Togli
              </Pulsante>
            </div>
          )}
        </form>
      )}
    </Foglio>
  )
}
