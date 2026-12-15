import { CalendarX, ChevronRight, FilePlus2, FileText, MapPin, PackagePlus, Pencil, Phone, TriangleAlert, Truck } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { giorniNoleggio } from '../../lib/date'
import { contati, formatData, formatDataOra, formatEuro, formatNumero } from '../../lib/format'
import { useOnline } from '../../lib/online'
import { PASSAGGI_LAVORO, STATI_LAVORO, STATI_PREVENTIVO, type StatoLavoro } from '../../lib/stati'
import { messaggioErrore } from '../inventario/azioni'
import { descrizioneArticolo } from '../inventario/dati'
import { Dettagli } from '../inventario/Dettagli'
import { useUrlFotoElenco } from '../inventario/foto'
import { Miniatura } from '../inventario/Miniatura'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { calcolaTotali, numeroPreventivo } from '../preventivi/calcolo'
import { useCreaPreventivo, useImpostazioni } from '../preventivi/dati'
import { materialeModificabile, useCambiaStatoLavoro, useLavoro, type LavoroCompleto } from './dati'
import { descriviConflitti, elencoLavori, useConflittiLavoro, type Conflitto } from './disponibilita'
import { haMovimenti, useMaterialeLavoro, useTempoReale, useVerbali, type Materiale as MaterialeMov } from '../uscite/dati'
import { AvanzamentoRiga, AzioniUscita, Mancanti, Verbali } from '../uscite/SuLavoro'
import { linkSubnoleggia, subnoleggiatiPerArticolo } from '../subnoleggi/dati'
import { SubnoleggiLavoro } from '../subnoleggi/SuLavoro'
import { useAuth } from '../auth/useAuth'
import { SquadraLavoro } from '../dipendenti/SquadraLavoro'
import { FurgoniLavoro } from '../furgoni/FurgoniLavoro'
import { PlanimetrieLavoro } from '../planimetrie/PlanimetrieLavoro'

const CONFERME: Partial<Record<StatoLavoro, string>> = {
  annullato: 'Annullare il lavoro? Il materiale torna libero per quelle date.',
  chiuso: 'Chiudere il lavoro? Va fatto quando è tutto finito e rientrato.',
}

function CambioStato({ lavoro, rossi, secondario = false }: { lavoro: LavoroCompleto; rossi: Conflitto[]; secondario?: boolean }) {
  const cambia = useCambiaStatoLavoro(lavoro.id)
  const online = useOnline()
  const passaggi = PASSAGGI_LAVORO[lavoro.stato]
  if (!passaggi.length) return null

  function vai(a: StatoLavoro) {
    const domanda =
      a === 'confermato' && rossi.length
        ? `Nelle date questo materiale non basta:\n${descriviConflitti(rossi)}\n\nConfermare comunque?`
        : CONFERME[a]
    if (domanda && !window.confirm(domanda)) return
    cambia.mutate(a, {
      onSuccess: () => toast.success(`Lavoro: ${STATI_LAVORO[a].etichetta.toLowerCase()}`),
      onError: (e) => toast.error(messaggioErrore(e)),
    })
  }

  return (
    <div className="flex flex-wrap gap-2">
      {passaggi.map((p, i) => (
        <Pulsante
          key={p.a}
          variante={p.pericolo ? 'pericolo' : i === 0 && !secondario ? 'primario' : 'secondario'}
          className="flex-1"
          disabled={!online || cambia.isPending}
          caricamento={cambia.isPending && cambia.variables === p.a}
          onClick={() => vai(p.a)}
        >
          {p.etichetta}
        </Pulsante>
      ))}
    </div>
  )
}

/**
 * «Ne mancano 5 · ne servono 9, liberi nelle date solo 4 (ne hai 4 in tutto)»
 * · serve anche a #123 Matrimonio Rossi
 */
function MotivoConflitto({ conflitto: c, forzata }: { conflitto: Conflitto; forzata: boolean }) {
  const rosso = c.livello === 'rosso'
  const liberi = Math.max(0, rosso ? c.disponibilita.liberi : c.disponibilita.liberi_con_opzioni)
  const posseduti = c.disponibilita.posseduti
  const servono = c.subnoleggiati > 0 ? `ne servono ancora ${c.servono} (${c.riga.quantita} meno ${c.subnoleggiati} sub-noleggiati)` : `ne servono ${c.servono}`
  const hai =
    posseduti === 0 ? 'in magazzino non ne hai' : liberi === posseduti ? `ne hai ${posseduti} in tutto` : `liberi nelle date ${liberi === 0 ? 'nessuno' : `solo ${liberi}`} dei ${posseduti} che hai`
  return (
    <span className={`mt-0.5 block text-sm ${rosso ? 'text-guasto' : 'text-fuori'}`}>
      <span className="font-semibold">{rosso ? `Ne mancano ${c.mancano}` : `Basta solo se salta un’opzione`}</span>
      {rosso ? ` · ${servono}, ${hai}` : ` · ${servono}, contando le opzioni ne restano ${liberi}`}
      {forzata && rosso && ' · forzato'}
      {c.altri.length > 0 && <span className="block">{rosso ? 'Serve anche a' : 'Opzioni'}: {elencoLavori(c.altri)}</span>}
    </span>
  )
}

function Materiale({ lavoro, conflitti, avanzamento, admin }: { lavoro: LavoroCompleto; conflitti: Conflitto[]; avanzamento?: MaterialeMov; admin: boolean }) {
  const perArticolo = new Map(conflitti.map((c) => [c.riga.articolo_id, c]))
  const voci = new Map(avanzamento?.voci.map((v) => [v.riga.articolo_id, v]))
  // il dipendente non legge i sub-noleggi: i numeri arrivano con l'avanzamento
  const subnoleggiati = admin
    ? subnoleggiatiPerArticolo(lavoro.subnoleggi)
    : new Map(avanzamento?.voci.map((v) => [v.riga.articolo_id, v.subnoleggiati]))
  const rossi = conflitti.filter((c) => c.livello === 'rosso').length
  const urlFoto = useUrlFotoElenco(lavoro.righe.flatMap((r) => (r.articolo.foto_path ? [r.articolo.foto_path] : [])))
  const modificabile = admin && materialeModificabile(lavoro.stato)
  const pezzi = lavoro.righe.reduce((n, r) => n + r.quantita, 0)
  const peso = lavoro.righe.reduce((n, r) => n + r.quantita * Number(r.articolo.peso_kg ?? 0), 0)
  const listinoGiorno = lavoro.righe.reduce((n, r) => n + r.quantita * Number(r.articolo.prezzo_giorno_eur ?? 0), 0)

  const azione = modificabile && lavoro.righe.length > 0 && (
    <Link to={`/lavori/${lavoro.id}/materiale`} className="-my-2 flex min-h-10 items-center gap-1 rounded-full px-2 text-sm font-semibold text-primario">
      <Pencil className="size-4" /> Modifica
    </Link>
  )

  return (
    <Scheda titolo={`Materiale${pezzi ? ` · ${contati(pezzi, 'pezzo', 'pezzi')}` : ''}`} azione={azione}>
      {lavoro.parziale ? (
        <div className="space-y-2" role="status" aria-label="Caricamento">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-superficie-2" />
          ))}
        </div>
      ) : lavoro.righe.length === 0 ? (
        <div className="space-y-3">
          <p className="text-testo-tenue">{admin ? 'Nessun materiale. Aggiungilo per fare il preventivo.' : 'Nessun materiale in lista.'}</p>
          {modificabile && (
            <Link
              to={`/lavori/${lavoro.id}/materiale`}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-primario-pieno px-5 font-semibold text-su-primario active:bg-primario-forte"
            >
              <PackagePlus className="size-5" /> Aggiungi materiale
            </Link>
          )}
        </div>
      ) : (
        <>
          {conflitti.length > 0 && (
            <div
              role="alert"
              className={`mb-3 flex gap-2 rounded-xl p-3 text-sm ${rossi ? 'bg-guasto/12 text-guasto' : 'bg-fuori/12 text-fuori'}`}
            >
              <TriangleAlert className="size-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p>
                  <b>{rossi ? `${rossi} ${rossi === 1 ? 'articolo non basta' : 'articoli non bastano'} nelle date` : 'Basta solo se saltano delle opzioni'}</b>
                  {rossi > 0 && conflitti.length > rossi && ` · altri ${conflitti.length - rossi} solo con le opzioni`}
                </p>
                {rossi > 0 && materialeModificabile(lavoro.stato) && (
                  <Link
                    to={linkSubnoleggia(lavoro.id, conflitti.filter((c) => c.livello === 'rosso'))}
                    className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-guasto px-4 font-semibold text-white"
                  >
                    <Truck className="size-4" /> Manca materiale? Sub-noleggia
                  </Link>
                )}
              </div>
            </div>
          )}
          <ul className="-mx-4 lista-ios border-y border-bordo">
            {lavoro.righe.map((r) => {
              const c = perArticolo.get(r.articolo_id)
              return (
              <li key={r.id} className={c?.livello === 'rosso' ? 'bg-guasto/8' : c ? 'bg-fuori/8' : ''}>
                <Link to={`/inventario/${r.articolo.id}`} className="flex items-center gap-3 px-4 py-2 active:bg-superficie-2">
                  <span className="w-10 shrink-0 text-right text-lg font-bold tabular-nums">{r.quantita}×</span>
                  <Miniatura url={urlFoto(r.articolo.foto_path)} className="size-11" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.articolo.nome}</span>
                    <span className="block truncate text-sm text-testo-tenue">
                      <span className="font-mono">{r.articolo.codice_interno}</span>
                      {descrizioneArticolo(r.articolo) && ` · ${descrizioneArticolo(r.articolo)}`}
                    </span>
                    {(subnoleggiati.get(r.articolo_id) ?? 0) > 0 && (
                      <span className="block text-sm text-impegnato">di cui {subnoleggiati.get(r.articolo_id)} sub-noleggiati</span>
                    )}
                    {c && <MotivoConflitto conflitto={c} forzata={r.forzata} />}
                    <AvanzamentoRiga voce={voci.get(r.articolo_id)} stato={lavoro.stato} />
                  </span>
                </Link>
              </li>
              )
            })}
          </ul>
          <dl className={`mt-3 grid gap-2 text-sm ${admin ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {admin && (
              <div className="rounded-xl bg-superficie-2 px-3 py-2">
                <dt className="text-testo-tenue">Listino al giorno</dt>
                <dd className="font-semibold tabular-nums">{formatEuro(listinoGiorno)}</dd>
              </div>
            )}
            <div className="rounded-xl bg-superficie-2 px-3 py-2">
              <dt className="text-testo-tenue">Peso indicativo</dt>
              <dd className="font-semibold tabular-nums">{peso ? `${formatNumero(Math.round(peso))} kg` : '—'}</dd>
            </div>
          </dl>
          {admin && !modificabile && (
            <p className="mt-3 text-sm text-testo-tenue">Il materiale si modifica solo con il lavoro in opzione o confermato.</p>
          )}
          {!admin && <p className="mt-3 text-sm text-testo-tenue">Manca qualcosa o va cambiato? Chiedi al responsabile.</p>}
        </>
      )}
    </Scheda>
  )
}

function Preventivi({ lavoro }: { lavoro: LavoroCompleto }) {
  const naviga = useNavigate()
  const online = useOnline()
  const impostazioni = useImpostazioni()
  const crea = useCreaPreventivo()

  function nuovo() {
    crea.mutate(
      { lavoro, impostazioni: impostazioni.data },
      {
        onSuccess: (id) => naviga(`/preventivi/${id}`),
        onError: (e) => toast.error(`Preventivo non creato: ${messaggioErrore(e)}`),
      },
    )
  }

  return (
    <Scheda titolo="Preventivi">
      {lavoro.preventivi.length > 0 && (
        <ul className="-mx-4 mb-3 lista-ios border-y border-bordo">
          {lavoro.preventivi.map((p) => {
            const t = calcolaTotali(p)
            const s = STATI_PREVENTIVO[p.stato]
            return (
              <li key={p.id}>
                <Link to={`/preventivi/${p.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2 active:bg-superficie-2">
                  <FileText className="size-6 shrink-0 text-testo-tenue" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">N. {numeroPreventivo(p)}</span>
                    <span className="block text-sm text-testo-tenue">
                      {formatData(p.data)} · {formatEuro(t.imponibile)} + IVA
                    </span>
                  </span>
                  <BadgeStato colore={s.colore} etichetta={s.etichetta} />
                  <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {lavoro.preventivi.length === 0 && !lavoro.parziale && (
        <p className="mb-3 text-testo-tenue">
          {lavoro.righe.length ? 'Crea il preventivo dal materiale: prezzi di listino, poi li sistemi tu.' : 'Prima aggiungi il materiale.'}
        </p>
      )}
      <Pulsante
        variante={lavoro.preventivi.length ? 'secondario' : 'primario'}
        pieno
        icona={<FilePlus2 className="size-5" />}
        caricamento={crea.isPending}
        disabled={!online || lavoro.parziale || lavoro.righe.length === 0}
        onClick={nuovo}
      >
        {lavoro.preventivi.length ? 'Nuovo preventivo' : 'Crea preventivo'}
      </Pulsante>
    </Scheda>
  )
}

function periodoEvento(l: LavoroCompleto): string | null {
  if (!l.data_evento) return null
  return l.data_evento_fine ? `${formatData(l.data_evento)} → ${formatData(l.data_evento_fine)}` : formatData(l.data_evento)
}

export function SchedaLavoro() {
  const { id = '' } = useParams()
  const { admin } = useAuth()
  const lavoro = useLavoro(id)
  const l = lavoro.data
  // La disponibilità la calcola il responsabile: il dipendente non vede gli altri lavori
  const { conflitti, rossi } = useConflittiLavoro(admin ? l : null)
  const movimenti = useMaterialeLavoro(id, !!l && haMovimenti(l.stato))
  const verbali = useVerbali(id, l?.stato === 'rientrato' || l?.stato === 'chiuso')
  useTempoReale(id, l?.stato === 'confermato' || l?.stato === 'fuori')

  const modifica = admin && (
    <Link to={`/lavori/${id}/modifica`} aria-label="Modifica lavoro" className="flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2">
      <Pencil className="size-6" />
    </Link>
  )

  if (lavoro.isError && !l) {
    return (
      <>
        <Intestazione titolo="Lavoro" indietro />
        <SchermataErrore errore={lavoro.error} riprova={() => void lavoro.refetch()} />
      </>
    )
  }
  if (l === null) {
    return (
      <>
        <Intestazione titolo="Lavoro" indietro />
        <StatoVuoto
          icona={<CalendarX />}
          titolo="Lavoro non trovato"
          testo={admin ? undefined : 'Forse non sei più nella squadra di questo lavoro.'}
        />
      </>
    )
  }
  if (!l) {
    return (
      <>
        <Intestazione titolo="Caricamento…" indietro />
        <div className="space-y-4 p-4">
          <div className="h-32 animate-pulse rounded-2xl bg-superficie" />
          <div className="h-48 animate-pulse rounded-2xl bg-superficie" />
        </div>
      </>
    )
  }

  const stato = STATI_LAVORO[l.stato]
  const giorni = giorniNoleggio(l.data_uscita, l.data_rientro_prevista)
  const telefono = l.referente_telefono?.replace(/[^\d+]/g, '')

  return (
    <>
      <Intestazione titolo={l.nome} sottotitolo={`#${l.numero}${l.cliente ? ` · ${l.cliente.ragione_sociale}` : ''}`} indietro azioni={modifica || undefined} />
      <div className="space-y-4 p-4">
        <Scheda>
          <div className="mb-3 flex items-center justify-between gap-3">
            <BadgeStato colore={stato.colore} etichetta={stato.etichetta} tratteggiato={stato.tratteggiato} />
            <span className="text-sm text-testo-tenue">{giorni} {giorni === 1 ? 'giorno' : 'giorni'} di noleggio</span>
          </div>
          <div className="space-y-2">
            <AzioniUscita lavoro={l} materiale={movimenti.data} />
            {admin && <CambioStato lavoro={l} rossi={rossi} secondario={l.stato === 'confermato'} />}
          </div>
        </Scheda>

        <Mancanti lavoro={l} materiale={movimenti.data} />

        <Scheda titolo="Quando e dove">
          <Dettagli
            righe={[
              ['Uscita', formatDataOra(l.data_uscita)],
              ['Evento', periodoEvento(l)],
              ['Rientro', formatDataOra(l.data_rientro_prevista)],
              [
                'Cliente',
                l.cliente && (
                  <Link to={`/clienti/${l.cliente.id}`} className="text-primario">
                    {l.cliente.ragione_sociale}
                  </Link>
                ),
              ],
              [
                'Luogo',
                l.luogo && (
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.luogo)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primario">
                    <MapPin className="size-4 shrink-0" /> {l.luogo}
                  </a>
                ),
              ],
              [
                'Referente',
                (l.referente || telefono) && (
                  <span className="inline-flex flex-wrap items-center justify-end gap-x-2">
                    {l.referente}
                    {telefono && (
                      <a href={`tel:${telefono}`} className="inline-flex items-center gap-1 text-primario">
                        <Phone className="size-4" /> {l.referente_telefono}
                      </a>
                    )}
                  </span>
                ),
              ],
              ['Note', l.note && <span className="whitespace-pre-line text-left">{l.note}</span>],
            ]}
          />
        </Scheda>

        <PlanimetrieLavoro lavoroId={l.id} admin={admin} />
        <SquadraLavoro lavoro={l} />
        <FurgoniLavoro lavoro={l} />
        <Materiale lavoro={l} conflitti={conflitti} avanzamento={movimenti.data} admin={admin} />
        {admin && <SubnoleggiLavoro lavoro={l} />}
        <Verbali lavoro={l} verbali={verbali.data} />
        {admin && <Preventivi lavoro={l} />}
      </div>
    </>
  )
}
