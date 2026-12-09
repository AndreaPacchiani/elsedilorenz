import { ChevronRight, Wrench } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Pulsante } from '../../components/ui/Pulsante'
import { useOnline } from '../../lib/online'
import { STATI_MANUTENZIONE } from '../../lib/stati'
import type { Manutenzione, Pezzo } from '../../types/database'
import { useAuth } from '../auth/useAuth'
import type { ArticoloConPezzi } from '../inventario/dati'
import { chiRipara, cosaGuasto, giorniDa, useManutenzioniArticolo } from './dati'

function testoDa(m: Manutenzione): string {
  const g = giorniDa(m.segnalato_at)
  return g === 0 ? 'segnalato oggi' : `da ${g} ${g === 1 ? 'giorno' : 'giorni'}`
}

function RigaRiparazione({ m, conCosa }: { m: Manutenzione; conCosa: boolean }) {
  const stato = STATI_MANUTENZIONE[m.stato]
  // la riparazione la segue il responsabile: il dipendente la vede soltanto
  const { admin } = useAuth()
  const contenuto = (
    <>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">
          {conCosa && <span className="font-mono">{cosaGuasto(m)} · </span>}
          {m.problema}
        </p>
        <p className="truncate text-sm text-testo-tenue">
          {chiRipara(m)} · {testoDa(m)}
        </p>
      </div>
      <BadgeStato colore={stato.colore} etichetta={stato.etichetta} />
      {admin && <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />}
    </>
  )
  return admin ? (
    <Link to={`/riparazioni/${m.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2 active:bg-superficie-2">
      {contenuto}
    </Link>
  ) : (
    <div className="flex min-h-16 items-center gap-3 px-4 py-2">{contenuto}</div>
  )
}

/** Scheda del pezzo: la riparazione in corso, oppure il pulsante per segnalare un guasto */
export function GuastoPezzo({ pezzo }: { pezzo: Pick<Pezzo, 'id' | 'articolo_id' | 'stato'> }) {
  const naviga = useNavigate()
  const online = useOnline()
  const riparazioni = useManutenzioniArticolo(pezzo.articolo_id)
  const aperta = riparazioni.data?.find((m) => m.pezzo_id === pezzo.id)

  if (aperta) {
    return (
      <section>
        <h2 className="titolo-gruppo">Riparazione in corso</h2>
        <div className="overflow-hidden rounded-2xl border border-guasto/40 bg-guasto/5">
          <RigaRiparazione m={aperta} conCosa={false} />
        </div>
      </section>
    )
  }
  if (pezzo.stato !== 'disponibile') return null
  return (
    <Pulsante
      variante="secondario"
      pieno
      icona={<Wrench className="size-5" />}
      disabled={!online}
      onClick={() => naviga(`/riparazioni/nuova?pezzo=${pezzo.id}`)}
    >
      Segnala guasto
    </Pulsante>
  )
}

/** Scheda dell'articolo: le riparazioni aperte e il pulsante per segnalare un guasto */
export function GuastiArticolo({ articolo }: { articolo: ArticoloConPezzi }) {
  const naviga = useNavigate()
  const online = useOnline()
  const riparazioni = useManutenzioniArticolo(articolo.id)
  const aperte = riparazioni.data ?? []
  const quantita = articolo.tipo === 'quantita'
  const segnalabili = quantita || articolo.pezzi.some((p) => p.stato === 'disponibile')

  return (
    <section>
      {aperte.length > 0 && (
        <>
          <h2 className="titolo-gruppo">
            In riparazione · {aperte.reduce((n, m) => n + m.quantita, 0)}
          </h2>
          <div className="mb-3 lista-ios overflow-hidden rounded-2xl border border-guasto/40 bg-guasto/5">
            {aperte.map((m) => (
              <RigaRiparazione key={m.id} m={m} conCosa />
            ))}
          </div>
        </>
      )}
      {segnalabili && (
        <Pulsante
          variante="secondario"
          pieno
          icona={<Wrench className="size-5" />}
          disabled={!online}
          onClick={() => naviga(`/riparazioni/nuova?articolo=${articolo.id}`)}
        >
          {quantita ? 'Segnala pezzi guasti' : 'Segnala un pezzo guasto'}
        </Pulsante>
      )}
    </section>
  )
}
