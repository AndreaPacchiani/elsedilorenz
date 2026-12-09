import { Check, ChevronRight, Repeat } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatData, formatEuro, formatOra } from '../../lib/format'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { RigaLavoro } from '../lavori/RigaLavoro'
import { linkSubnoleggiaRighe } from '../subnoleggi/dati'
import { MancantiDaRisolvere } from '../uscite/SuLavoro'
import { dataEvento, distanzaGiorni, GIORNI_OPZIONE, GIORNI_PREVENTIVO, useSituazione, type Situazione as DatiSituazione } from './dati'

/**
 * Le liste aperte dai riquadri della dashboard (/situazione/:filtro).
 * Da riparare e sub-noleggi hanno già le loro pagine.
 */

type Filtro = 'ritardi' | 'fuori' | 'mancanti' | 'conflitti' | 'opzioni' | 'preventivi'

const FILTRI: Record<Filtro, { titolo: string; unita: [string, string]; vuoto: string }> = {
  ritardi: { titolo: 'Rientri in ritardo', unita: ['lavoro', 'lavori'], vuoto: 'Nessun lavoro in ritardo: tutto il materiale è rientrato in tempo.' },
  fuori: { titolo: 'Materiale fuori', unita: ['lavoro', 'lavori'], vuoto: 'Nessun lavoro fuori: tutto il materiale è in magazzino.' },
  mancanti: { titolo: 'Mancanti', unita: ['pezzo', 'pezzi'], vuoto: 'Nessun pezzo mancante da cercare.' },
  conflitti: { titolo: 'Conflitti', unita: ['lavoro', 'lavori'], vuoto: 'Il materiale basta per tutti i lavori confermati.' },
  opzioni: { titolo: 'Opzioni da decidere', unita: ['opzione', 'opzioni'], vuoto: `Nessuna opzione con l'evento nei prossimi ${GIORNI_OPZIONE} giorni.` },
  preventivi: { titolo: 'Preventivi in attesa', unita: ['preventivo', 'preventivi'], vuoto: `Nessun preventivo inviato da più di ${GIORNI_PREVENTIVO} giorni senza risposta.` },
}

const lista = 'lista-ios overflow-hidden rounded-2xl bg-superficie'

function Contenuto({ filtro, s }: { filtro: Filtro; s: DatiSituazione }) {
  const vuoto = <StatoVuoto icona={<Check />} titolo="Tutto a posto" testo={FILTRI[filtro].vuoto} />

  switch (filtro) {
    case 'ritardi':
      if (!s.ritardi.length) return vuoto
      return (
        <div className={lista}>
          {s.ritardi.map((l) => (
            <RigaLavoro
              key={l.id}
              lavoro={l}
              nota={
                <span className="font-semibold text-guasto">
                  Doveva rientrare {distanzaGiorni(l.data_rientro_prevista, s.ora)} alle {formatOra(l.data_rientro_prevista)}
                </span>
              }
            />
          ))}
        </div>
      )

    case 'fuori':
      if (!s.lavoriFuori.length) return vuoto
      return (
        <>
          <p className="px-1 text-sm text-testo-tenue">
            {s.pezziFuori === 1 ? '1 pezzo fuori' : `${s.pezziFuori} pezzi fuori`}, dal rientro più vicino.
          </p>
          <div className={lista}>
            {s.lavoriFuori.map(({ lavoro: l, pezzi }) => {
              const ritardo = new Date(l.data_rientro_prevista).getTime() < s.ora
              return (
                <RigaLavoro
                  key={l.id}
                  lavoro={l}
                  nota={
                    <span className={ritardo ? 'font-semibold text-guasto' : 'text-fuori'}>
                      {pezzi === 1 ? '1 pezzo fuori' : `${pezzi} pezzi fuori`} ·{' '}
                      {ritardo ? `doveva rientrare ${distanzaGiorni(l.data_rientro_prevista, s.ora)}` : `rientra ${distanzaGiorni(l.data_rientro_prevista, s.ora)}`}
                    </span>
                  }
                />
              )
            })}
          </div>
        </>
      )

    case 'mancanti':
      if (!s.mancanti.length) return vuoto
      return (
        <>
          <p className="px-1 text-sm text-testo-tenue">
            Restano in rosso finché non li ritrovi (anche scansionandoli) o non li dai per persi, dalla scheda del lavoro.
          </p>
          <MancantiDaRisolvere />
        </>
      )

    case 'conflitti':
      if (!s.conflitti.length) return vuoto
      return (
        <>
          <p className="px-1 text-sm text-testo-tenue">
            Lavori confermati che nelle loro date non hanno abbastanza materiale. Sub-noleggia quello che manca o cambia il materiale.
          </p>
          {s.conflitti.map((c) => (
            <div key={c.lavoro_id} className="overflow-hidden rounded-2xl bg-superficie">
              <Link to={`/lavori/${c.lavoro_id}`} className="flex items-center gap-3 px-4 py-3 active:bg-superficie-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    #{c.numero} {c.nome}
                  </span>
                  <span className="block text-sm text-testo-tenue">
                    Esce {distanzaGiorni(c.data_uscita, s.ora)} · {formatData(c.data_uscita)}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
              </Link>
              <ul className="border-t border-bordo px-4 py-2.5 text-sm">
                {c.righe.map((r) => (
                  <li key={r.articolo_id} className="flex justify-between gap-3 py-0.5">
                    <span className="min-w-0 truncate">{r.articolo}</span>
                    <span className="shrink-0 font-semibold text-guasto tabular-nums">
                      mancano {r.servono - Math.max(0, r.liberi)}
                      <span className="font-normal text-testo-tenue"> · servono {r.servono}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                to={linkSubnoleggiaRighe(
                  c.lavoro_id,
                  c.righe.map((r) => ({ articolo_id: r.articolo_id, quantita: r.servono - Math.max(0, r.liberi) })),
                )}
                className="flex items-center gap-2 border-t border-bordo px-4 py-3 font-semibold text-primario active:bg-superficie-2"
              >
                <Repeat className="size-4" /> Sub-noleggia quello che manca
              </Link>
            </div>
          ))}
        </>
      )

    case 'opzioni':
      if (!s.opzioni.length) return vuoto
      return (
        <>
          <p className="px-1 text-sm text-testo-tenue">
            Opzioni con l'evento entro {GIORNI_OPZIONE} giorni: confermale o annullale, così il materiale è libero per gli altri.
          </p>
          <div className={lista}>
            {s.opzioni.map((l) => {
              const quando = distanzaGiorni(dataEvento(l), s.ora)
              const passata = dataEvento(l) < s.ora && quando !== 'oggi'
              return (
                <RigaLavoro
                  key={l.id}
                  lavoro={l}
                  nota={<span className={passata ? 'font-semibold text-guasto' : 'text-impegnato'}>Evento {quando}</span>}
                />
              )
            })}
          </div>
        </>
      )

    case 'preventivi':
      if (!s.preventivi.length) return vuoto
      return (
        <>
          <p className="px-1 text-sm text-testo-tenue">
            Preventivi «inviati» da più di {GIORNI_PREVENTIVO} giorni: senti il cliente, poi segnali accettati o rifiutati.
          </p>
          <div className={lista}>
            {s.preventivi.map((p) => (
              <Link key={p.id} to={`/preventivi/${p.id}`} className="flex min-h-18 items-center gap-3 px-4 py-2.5 active:bg-superficie-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.cliente?.ragione_sociale ?? 'Senza cliente'}</span>
                  <span className="block truncate text-sm text-testo-tenue">
                    Preventivo {p.numero}/{p.anno} · #{p.lavoro.numero} {p.lavoro.nome}
                  </span>
                  <span className="block text-[13px] text-testo-tenue">Del {formatData(p.data)} · {distanzaGiorni(p.data + 'T00:00', s.ora)}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatEuro(p.imponibile)}</span>
                <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
              </Link>
            ))}
          </div>
        </>
      )
  }
}

export function Situazione() {
  const { filtro } = useParams()
  const s = useSituazione()
  if (!filtro || !(filtro in FILTRI)) return <Navigate to="/" replace />
  const f = filtro as Filtro
  const conti: Record<Filtro, number> = {
    ritardi: s.ritardi.length,
    fuori: s.lavoriFuori.length,
    mancanti: s.pezziMancanti,
    conflitti: s.conflitti.length,
    opzioni: s.opzioni.length,
    preventivi: s.preventivi.length,
  }

  if (s.errore) {
    return (
      <>
        <Intestazione titolo={FILTRI[f].titolo} indietro />
        <SchermataErrore errore={s.errore} riprova={s.riprova} />
      </>
    )
  }

  return (
    <>
      <Intestazione
        titolo={FILTRI[f].titolo}
        sottotitolo={s.caricamento ? 'Caricamento…' : conti[f] ? `${conti[f]} ${FILTRI[f].unita[conti[f] === 1 ? 0 : 1]}` : undefined}
        indietro
      />
      {s.caricamento ? (
        <div className="space-y-2 p-4" role="status" aria-label="Caricamento">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-18 animate-pulse rounded-2xl bg-superficie" />
          ))}
        </div>
      ) : (
        <div className="space-y-3 p-4">
          <Contenuto filtro={f} s={s} />
        </div>
      )}
    </>
  )
}
