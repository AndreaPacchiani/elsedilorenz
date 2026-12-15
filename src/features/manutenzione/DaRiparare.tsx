import { ChevronRight, ScanLine, Wrench } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Chips } from '../../components/ui/Chips'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatData, formatEuro } from '../../lib/format'
import { conMouse } from '../../lib/mouse'
import { ESITI_MANUTENZIONE, STATI_MANUTENZIONE } from '../../lib/stati'
import type { Manutenzione } from '../../types/database'
import { useUrlFotoElenco } from '../inventario/foto'
import { Miniatura } from '../inventario/Miniatura'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { chiRipara, cosaGuasto, giorniDa, GIORNI_CHIUSE, useManutenzioniAperte, useManutenzioniChiuse } from './dati'

type Vista = 'aperte' | 'interno' | 'esterno' | 'chiuse'

function Riga({ m, foto }: { m: Manutenzione; foto?: string }) {
  const chiusa = m.stato === 'chiusa'
  const stato = chiusa && m.esito ? ESITI_MANUTENZIONE[m.esito] : STATI_MANUTENZIONE[m.stato]
  const giorni = giorniDa(m.segnalato_at)
  return (
    <Link to={`/riparazioni/${m.id}`} className="flex min-h-18 items-center gap-3 px-3 py-2.5 active:bg-superficie-2">
      <Miniatura url={foto} className="size-12" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">
          {m.articolo.nome} <span className="font-mono text-sm font-normal text-testo-tenue">{cosaGuasto(m)}</span>
        </p>
        <p className="truncate text-sm">{m.problema}</p>
        <p className="truncate text-xs text-testo-tenue">
          {chiRipara(m)} ·{' '}
          {chiusa && m.chiuso_at
            ? `chiusa il ${formatData(m.chiuso_at)}${m.costo_eur ? ` · ${formatEuro(m.costo_eur)}` : ''}`
            : giorni === 0
              ? 'segnalato oggi'
              : `da ${giorni} ${giorni === 1 ? 'giorno' : 'giorni'}`}
        </p>
      </div>
      <BadgeStato colore={stato.colore} etichetta={stato.etichetta} />
      <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
    </Link>
  )
}

export function DaRiparare() {
  const naviga = useNavigate()
  const [parametri, setParametri] = useSearchParams()
  const vista = (parametri.get('vista') ?? 'aperte') as Vista
  const aperte = useManutenzioniAperte()
  const chiuse = useManutenzioniChiuse(vista === 'chiuse')
  const sorgente = vista === 'chiuse' ? chiuse : aperte

  const elenco = useMemo(() => {
    const tutte = sorgente.data ?? []
    if (vista === 'interno' || vista === 'esterno') return tutte.filter((m) => m.riparatore_tipo === vista)
    return tutte
  }, [sorgente.data, vista])

  const fotoDi = useUrlFotoElenco(elenco.map((m) => m.articolo.foto_path).filter((p): p is string => !!p))
  const conta = (tipo: 'interno' | 'esterno') => aperte.data?.filter((m) => m.riparatore_tipo === tipo).length
  const spesa = vista === 'chiuse' ? elenco.reduce((s, m) => s + (m.costo_eur ?? 0), 0) : 0

  function cambiaVista(v: Vista) {
    setParametri(v === 'aperte' ? {} : { vista: v }, { replace: true })
  }

  const scansiona = (
    <Link to="/scansiona?azione=guasto" aria-label="Segnala un guasto scansionando" className="flex size-12 items-center justify-center rounded-full text-primario active:bg-superficie-2">
      <ScanLine className="size-6" />
    </Link>
  )

  const nAperte = aperte.data?.length
  const sottotitolo = nAperte === undefined ? 'Caricamento…' : nAperte === 0 ? 'Niente da riparare' : `${nAperte} ${nAperte === 1 ? 'riparazione aperta' : 'riparazioni aperte'}`

  return (
    <>
      <Intestazione titolo="Da riparare" sottotitolo={sottotitolo} indietro azioni={scansiona} />
      <div className="px-4 pt-3">
        <Chips<Vista>
          etichetta="Quali riparazioni"
          valore={vista}
          cambia={cambiaVista}
          opzioni={[
            { valore: 'aperte', etichetta: 'Aperte', n: nAperte },
            { valore: 'interno', etichetta: 'Interne', n: conta('interno') },
            { valore: 'esterno', etichetta: 'Esterne', n: conta('esterno') },
            { valore: 'chiuse', etichetta: 'Chiuse' },
          ]}
        />
      </div>

      {sorgente.isError && !sorgente.data ? (
        <SchermataErrore errore={sorgente.error} riprova={() => void sorgente.refetch()} />
      ) : sorgente.isPending ? (
        <div className="space-y-2 p-4" role="status" aria-label="Caricamento">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-18 animate-pulse rounded-2xl bg-superficie" />
          ))}
        </div>
      ) : elenco.length === 0 ? (
        <StatoVuoto
          icona={<Wrench />}
          titolo={vista === 'chiuse' ? 'Nessuna riparazione chiusa' : 'Niente da riparare'}
          testo={
            vista === 'chiuse'
              ? `Qui compaiono le riparazioni chiuse negli ultimi ${GIORNI_CHIUSE} giorni.`
              : vista === 'aperte'
                ? conMouse('Per segnalare un guasto scansiona il pezzo, oppure apri la sua scheda e tocca «Segnala guasto».')
                : `Nessuna riparazione ${vista === 'interno' ? 'interna' : 'esterna'} aperta.`
          }
          azione={
            vista === 'aperte' && (
              <Pulsante icona={<ScanLine className="size-5" />} onClick={() => naviga('/scansiona?azione=guasto')}>
                Scansiona e segnala
              </Pulsante>
            )
          }
        />
      ) : (
        <div className="space-y-3 p-4">
          {vista === 'chiuse' && (
            <p className="px-1 text-sm text-testo-tenue">
              Ultimi {GIORNI_CHIUSE} giorni: {elenco.length} {elenco.length === 1 ? 'riparazione' : 'riparazioni'}
              {spesa > 0 && <>, spesa <span className="font-semibold text-testo">{formatEuro(spesa)}</span></>}
            </p>
          )}
          <div className="lista-ios overflow-hidden rounded-2xl bg-superficie">
            {elenco.map((m) => (
              <Riga key={m.id} m={m} foto={fotoDi(m.articolo.foto_path)} />
            ))}
          </div>
        </div>
      )}
    </>
  )
}
