import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Check,
  ChevronRight,
  ClipboardCheck,
  FileClock,
  PackageX,
  Repeat,
  Timer,
  Truck,
  Wrench,
} from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { Scheda } from '../../components/ui/Scheda'
import { gsap, useGSAP } from '../../lib/animazioni'
import { formatEuro, formatGiornoEsteso, formatOra } from '../../lib/format'
import { useAuth } from '../auth/useAuth'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { distanzaGiorni, GIORNI_GRAFICO, GIORNI_OPZIONE, GIORNI_PREVENTIVO, useSituazione, type Evento } from './dati'
import { GraficoProssimi } from './GraficoProssimi'

/**
 * Dashboard (step 8): quello che va fatto oggi e domani, i problemi in
 * rosso, e un riquadro per ogni cosa da tenere d'occhio. Ogni riquadro
 * apre la sua lista (Dashboard → /situazione/…).
 */

type Tono = 'rosso' | 'arancione' | 'blu' | 'viola' | 'grigio'

const TONI: Record<Tono, { icona: string; numero: string; fondo: string }> = {
  rosso: { icona: 'bg-guasto text-white', numero: 'text-guasto', fondo: 'bg-guasto/10 ring-1 ring-guasto/30' },
  arancione: { icona: 'bg-fuori text-white', numero: 'text-testo', fondo: 'bg-superficie' },
  blu: { icona: 'bg-impegnato text-white', numero: 'text-testo', fondo: 'bg-superficie' },
  viola: { icona: 'bg-primario-pieno text-white', numero: 'text-testo', fondo: 'bg-superficie' },
  grigio: { icona: 'bg-dismesso/25 text-testo-tenue', numero: 'text-testo-tenue', fondo: 'bg-superficie' },
}

/** Numero che "conta" fino al valore quando arriva o cambia */
function Contatore({ valore }: { valore: number }) {
  const rif = useRef<HTMLSpanElement>(null)
  const ultimo = useRef(0)
  useGSAP(
    () => {
      const el = rif.current
      if (!el) return
      const stato = { n: ultimo.current }
      el.textContent = String(stato.n)
      gsap.to(stato, {
        n: valore,
        duration: 0.9,
        ease: 'ios',
        onUpdate: () => {
          el.textContent = String(Math.round(stato.n))
        },
      })
      ultimo.current = valore
      // se l'animazione viene interrotta, resta comunque il numero giusto
      return () => {
        el.textContent = String(valore)
      }
    },
    { dependencies: [valore] },
  )
  // il testo lo scrive solo GSAP (React non tocca il contenuto)
  return <span ref={rif} />
}

type PropsRiquadro = {
  a: string
  icona: ReactNode
  titolo: string
  /** null = in arrivo */
  valore: number | null
  nota: string
  /** colore quando c'è qualcosa; a zero il riquadro diventa grigio */
  tono: Exclude<Tono, 'grigio'>
}

function Riquadro({ a, icona, titolo, valore, nota, tono }: PropsRiquadro) {
  const t = TONI[valore ? tono : 'grigio']
  return (
    <Link
      to={a}
      data-tocco
      className={`flex min-h-[7.25rem] flex-col rounded-2xl p-3.5 active:brightness-95 ${t.fondo}`}
      aria-label={`${titolo}: ${valore ?? '…'}. ${nota}`}
    >
      <span className="flex items-center justify-between">
        <span className={`flex size-8 items-center justify-center rounded-full [&>svg]:size-[18px] ${t.icona}`}>{icona}</span>
        <ChevronRight className="size-4 text-testo-tenue/50" strokeWidth={2.6} />
      </span>
      <span className={`mt-2 text-[28px] leading-none font-semibold ${t.numero}`}>
        {valore === null ? <span className="text-testo-tenue/40">–</span> : <Contatore valore={valore} />}
      </span>
      <span className="mt-1.5 text-[15px] leading-tight font-semibold">{titolo}</span>
      <span className="mt-0.5 text-[13px] leading-tight text-testo-tenue">{nota}</span>
    </Link>
  )
}

function saluto(ora: number): string {
  const h = new Date(ora).getHours()
  if (h < 5) return 'Buonanotte'
  if (h < 13) return 'Buongiorno'
  if (h < 18) return 'Buon pomeriggio'
  return 'Buonasera'
}

/** Una riga dell'agenda: uscita o rientro, con l'azione del momento */
function RigaEvento({ e, ora }: { e: Evento; ora: number }) {
  const l = e.lavoro
  const uscita = e.tipo === 'uscita'
  const colore = e.inRitardo ? 'bg-guasto' : e.fatto ? 'bg-disponibile' : uscita ? 'bg-fuori' : 'bg-impegnato'
  const Icona = e.fatto ? Check : uscita ? ArrowUpRight : ArrowDownLeft

  let stato: string
  if (e.fatto) stato = uscita ? 'Uscito' : 'Rientrato'
  else if (e.inRitardo) {
    const quando = distanzaGiorni(e.quando, ora)
    stato = uscita
      ? `Doveva uscire ${quando === 'oggi' ? 'alle ' + formatOra(e.quando) : quando}`
      : `In ritardo ${quando === 'oggi' ? 'dalle ' + formatOra(e.quando) : quando === 'ieri' ? 'da ieri' : 'da ' + quando.replace(' fa', '')}`
  } else stato = `${uscita ? 'Esce' : 'Rientra'} alle ${formatOra(e.quando)}`
  if (l.stato === 'opzione') stato += ' · opzione da confermare'

  const azione =
    !e.fatto && uscita && l.stato === 'confermato'
      ? { a: `/lavori/${l.id}/carico`, testo: 'Carico', icona: <Truck className="size-4" /> }
      : !e.fatto && !uscita && l.stato === 'fuori'
        ? { a: `/lavori/${l.id}/rientro`, testo: 'Rientro', icona: <ClipboardCheck className="size-4" /> }
        : null

  return (
    <li className="flex items-center gap-1 pr-3">
      <Link to={`/lavori/${l.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 active:opacity-70">
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-white ${colore}`}>
          <Icona className="size-[18px]" strokeWidth={2.4} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate font-semibold ${e.fatto ? 'text-testo-tenue' : ''}`}>{l.nome}</span>
          <span className="block truncate text-sm text-testo-tenue">
            #{l.numero}
            {l.cliente && ` · ${l.cliente.ragione_sociale}`}
            {l.luogo && ` · ${l.luogo}`}
          </span>
          <span className={`block truncate text-[13px] ${e.inRitardo ? 'font-semibold text-guasto' : 'text-testo-tenue'}`}>{stato}</span>
        </span>
      </Link>
      {azione && (
        <Link
          to={azione.a}
          className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-testo/[0.08] px-3 text-[13px] font-semibold text-primario"
          data-tocco
        >
          {azione.icona}
          {azione.testo}
        </Link>
      )}
    </li>
  )
}

function Agenda({ titolo, eventi, ora, vuoto }: { titolo: string; eventi: Evento[]; ora: number; vuoto: string }) {
  const uscite = eventi.filter((e) => e.tipo === 'uscita').length
  const rientri = eventi.length - uscite
  return (
    <section>
      <h2 className="titolo-gruppo flex justify-between">
        <span>{titolo}</span>
        {eventi.length > 0 && (
          <span className="font-normal normal-case">
            {[uscite && (uscite === 1 ? '1 uscita' : `${uscite} uscite`), rientri && (rientri === 1 ? '1 rientro' : `${rientri} rientri`)].filter(Boolean).join(' · ')}
          </span>
        )}
      </h2>
      {eventi.length === 0 ? (
        <p className="rounded-2xl bg-superficie px-4 py-3.5 text-testo-tenue">{vuoto}</p>
      ) : (
        <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie [--rientro:4.25rem]">
          {eventi.map((e) => (
            <RigaEvento key={e.tipo + e.lavoro.id} e={e} ora={ora} />
          ))}
        </ul>
      )}
    </section>
  )
}

export function Dashboard() {
  const { profilo } = useAuth()
  const [oggi] = useState(() => formatGiornoEsteso(new Date()))
  const s = useSituazione()

  if (s.errore) {
    return (
      <>
        <Intestazione titolo="Dashboard" />
        <SchermataErrore errore={s.errore} riprova={s.riprova} />
      </>
    )
  }

  const pronto = !s.caricamento
  // "Tutto in ordine" solo quando ritardi, mancanti e conflitti sono arrivati davvero
  const statoNoto = pronto && s.mancantiPronto && s.conflittiPronto
  const n = (v: number, condizione = true) => (pronto && condizione ? v : null)

  // Le cose da sistemare subito
  const urgenti = [
    s.ritardi.length && `${s.ritardi.length === 1 ? '1 rientro' : `${s.ritardi.length} rientri`} in ritardo`,
    s.lavoriMancanti && `mancanti in ${s.lavoriMancanti === 1 ? '1 lavoro' : `${s.lavoriMancanti} lavori`}`,
    s.conflitti.length && `${s.conflitti.length === 1 ? '1 lavoro confermato' : `${s.conflitti.length} lavori confermati`} senza materiale`,
  ].filter(Boolean) as string[]

  const totalePreventivi = s.preventivi.reduce((t, p) => t + p.imponibile, 0)
  const ritardoPiuVecchio = s.ritardi[0]

  return (
    <>
      <Intestazione titolo="Dashboard" sottotitolo={oggi.charAt(0).toUpperCase() + oggi.slice(1)} />
      <div className="space-y-6 p-4">
        {/* Saluto e stato generale */}
        <section className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[22px] leading-tight font-bold">
              {saluto(s.ora)}
              {profilo?.nome ? `, ${profilo.nome}` : ''}
            </p>
            {statoNoto &&
              (urgenti.length === 0 ? (
                <p className="mt-1 flex items-center gap-1.5 text-disponibile">
                  <Check className="size-4" strokeWidth={3} /> Tutto in ordine
                </p>
              ) : (
                <p className="mt-1 flex items-start gap-1.5 font-medium text-guasto">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={2.4} />
                  <span>Da sistemare: {urgenti.join(', ')}</span>
                </p>
              ))}
          </div>
        </section>

        {s.incompleto && (
          <div className="flex items-center gap-3 rounded-2xl bg-fuori/10 px-4 py-3 text-sm">
            <span className="flex-1 text-fuori">Alcuni dati non sono arrivati: i riquadri senza numero non sono aggiornati.</span>
            <button type="button" onClick={s.riprovaTutto} className="shrink-0 font-semibold text-primario">
              Riprova
            </button>
          </div>
        )}

        {s.senzaMigrazione && (
          <p className="rounded-2xl bg-fuori/12 px-4 py-3 text-sm text-fuori">
            Per i conflitti e il materiale fuori esegui in Supabase <b>0008_dashboard.sql</b> (README, sezione 7).
          </p>
        )}

        {/* Oggi e domani */}
        <Agenda titolo="Oggi" eventi={s.oggi} ora={s.ora} vuoto={pronto ? 'Nessuna uscita o rientro oggi' : 'Caricamento…'} />
        <Agenda titolo="Domani" eventi={s.domani} ora={s.ora} vuoto={pronto ? 'Nessuna uscita o rientro domani' : 'Caricamento…'} />

        {/* Un riquadro per ogni cosa da tenere d'occhio */}
        <section>
          <h2 className="titolo-gruppo">Situazione</h2>
          <div className="grid grid-cols-2 gap-3">
            <Riquadro
              a="/situazione/ritardi"
              icona={<Timer />}
              tono="rosso"
              titolo="Rientri in ritardo"
              valore={n(s.ritardi.length)}
              nota={ritardoPiuVecchio ? `Il più vecchio: ${distanzaGiorni(ritardoPiuVecchio.data_rientro_prevista, s.ora)}` : 'Nessuno'}
            />
            <Riquadro
              a="/situazione/mancanti"
              icona={<PackageX />}
              tono="rosso"
              titolo="Mancanti"
              valore={n(s.pezziMancanti, s.mancantiPronto)}
              nota={s.lavoriMancanti ? `Da ritrovare in ${s.lavoriMancanti === 1 ? '1 lavoro' : `${s.lavoriMancanti} lavori`}` : 'Nessun pezzo da cercare'}
            />
            <Riquadro
              a="/situazione/conflitti"
              icona={<AlertTriangle />}
              tono="rosso"
              titolo="Conflitti"
              valore={n(s.conflitti.length, s.conflittiPronto)}
              nota={s.conflitti.length ? 'Confermati senza abbastanza materiale' : 'Il materiale basta per tutti'}
            />
            <Riquadro
              a="/situazione/fuori"
              icona={<Truck />}
              tono="arancione"
              titolo="Materiale fuori"
              valore={n(s.pezziFuori, s.fuoriPronto)}
              nota={s.lavoriFuori.length ? `Pezzi con ${s.lavoriFuori.length === 1 ? '1 lavoro' : `${s.lavoriFuori.length} lavori`}` : 'Tutto in magazzino'}
            />
            <Riquadro
              a="/riparazioni"
              icona={<Wrench />}
              tono="rosso"
              titolo="Da riparare"
              valore={n(s.riparazioni.length, s.riparazioniPronto)}
              nota={s.riparazioni.length ? (s.inRiparazione ? `${s.inRiparazione} già in riparazione` : 'Nessuna ancora iniziata') : 'Funziona tutto'}
            />
            <Riquadro
              a="/situazione/opzioni"
              icona={<CalendarClock />}
              tono="blu"
              titolo="Opzioni da decidere"
              valore={n(s.opzioni.length)}
              nota={`Evento entro ${GIORNI_OPZIONE} giorni: conferma o libera`}
            />
            <Riquadro
              a="/situazione/preventivi"
              icona={<FileClock />}
              tono="viola"
              titolo="Preventivi in attesa"
              valore={n(s.preventivi.length, s.preventiviPronto)}
              nota={s.preventivi.length ? `${formatEuro(totalePreventivi)} · inviati da più di ${GIORNI_PREVENTIVO} giorni` : `Nessuno fermo da più di ${GIORNI_PREVENTIVO} giorni`}
            />
            <Riquadro
              a="/subnoleggi"
              icona={<Repeat />}
              tono={s.subRitardo ? 'rosso' : 'blu'}
              titolo="Sub-noleggi"
              valore={n(s.subInCorso, s.subPronto)}
              nota={s.subRitardo ? `${s.subRitardo} da riconsegnare in ritardo` : s.subInCorso ? 'In corso o prenotati' : 'Nessuno in corso'}
            />
          </div>
        </section>

        <section>
          <h2 className="titolo-gruppo">Prossimi {GIORNI_GRAFICO} giorni</h2>
          <Scheda>
            <GraficoProssimi giorni={s.giorni} />
          </Scheda>
        </section>
      </div>
    </>
  )
}
