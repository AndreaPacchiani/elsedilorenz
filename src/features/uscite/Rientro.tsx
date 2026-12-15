import { useQueryClient } from '@tanstack/react-query'
import { CalendarX, Check, CircleCheck, CircleDashed, CircleX, ClipboardCheck, PackageCheck, TriangleAlert, Undo2 } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { Chips } from '../../components/ui/Chips'
import { Foglio } from '../../components/ui/Foglio'
import { Pulsante } from '../../components/ui/Pulsante'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { contati } from '../../lib/format'
import { useOnline } from '../../lib/online'
import type { Lavoro, LavoroPezzo, StatoPezzoLavoro } from '../../types/database'
import { useAuth } from '../auth/useAuth'
import { messaggioErrore } from '../inventario/azioni'
import { risolviCodice, useElencoInventario } from '../inventario/dati'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { useLavoro } from '../lavori/dati'
import { segnala, sbloccaAudio } from '../scanner/segnali'
import {
  chiama,
  chiaviUscite,
  codiceErrore,
  descriviPezzi,
  doveEPezzo,
  nonRientrati,
  useAggiornaUscite,
  useMaterialeLavoro,
  useTempoReale,
  type Materiale,
  type Voce,
} from './dati'
import { Contatore, FinestraDanno, Sessione, type Esito } from './Sessione'

type Filtro = 'mancano' | 'rientrati' | 'tutto'

const DA_SPUNTARE: StatoPezzoLavoro[] = ['caricato', 'mancante']
const SPUNTATI: StatoPezzoLavoro[] = ['rientrato_ok', 'rientrato_danneggiato', 'ritrovato']

const ETICHETTA_PEZZO: Partial<Record<StatoPezzoLavoro, { testo: string; classe: string }>> = {
  caricato: { testo: 'Fuori', classe: 'text-testo-tenue' },
  rientrato_ok: { testo: 'Rientrato', classe: 'text-disponibile' },
  rientrato_danneggiato: { testo: 'Danneggiato', classe: 'text-fuori' },
  mancante: { testo: 'Mancante', classe: 'text-guasto' },
  ritrovato: { testo: 'Ritrovato', classe: 'text-disponibile' },
  perso: { testo: 'Perso', classe: 'text-guasto' },
}

function IconaPezzo({ stato }: { stato: StatoPezzoLavoro }) {
  if (stato === 'rientrato_ok' || stato === 'ritrovato') return <CircleCheck className="size-6 shrink-0 text-disponibile" />
  if (stato === 'rientrato_danneggiato') return <TriangleAlert className="size-6 shrink-0 text-fuori" />
  if (stato === 'mancante' || stato === 'perso') return <CircleX className="size-6 shrink-0 text-guasto" />
  return <CircleDashed className="size-6 shrink-0 text-testo-tenue/60" />
}

type Danno = { cosa: string; pezzoId?: string; articoloId?: string; massimo?: number }

/** Finestra di chiusura: riepilogo dei mancanti e scelta */
function Chiusura({ materiale, chiudi, conferma }: { materiale: Materiale; chiudi: () => void; conferma: (persi: boolean) => Promise<void> }) {
  const { admin } = useAuth()
  const [occupato, setOccupato] = useState<'mancanti' | 'persi' | null>(null)
  const mancano = nonRientrati(materiale)
  const n = mancano.reduce((s, m) => s + m.quantita, 0)

  async function esegui(persi: boolean) {
    if (persi && !window.confirm(`Dare per persi ${contati(n, 'pezzo', 'pezzi')}? Escono dall'inventario (si possono ancora ritrovare scansionandoli).`)) return
    setOccupato(persi ? 'persi' : 'mancanti')
    try {
      await conferma(persi)
    } finally {
      setOccupato(null)
    }
  }

  return (
    <Foglio etichetta="Chiudi rientro" chiudi={chiudi}>
      {(esci) => (
        <div className="space-y-3 px-4 pb-4 pt-1">
          <h2 className="text-[22px] font-bold tracking-tight">Chiudi rientro</h2>
          {n === 0 ? (
            <p className="flex items-center gap-2 rounded-xl bg-disponibile/12 p-3 font-semibold text-disponibile">
              <CircleCheck className="size-5" /> Tutto rientrato: {materiale.rientrati} su {materiale.usciti}
            </p>
          ) : (
            <p className="rounded-xl bg-guasto/12 p-3 text-sm">
              <span className="block font-semibold text-guasto">
                {n === 1 ? 'Manca 1 pezzo' : `Mancano ${n} pezzi`}
              </span>
              {descriviPezzi(mancano)}
            </p>
          )}
          {n === 0 ? (
            <Pulsante grande pieno caricamento={occupato === 'mancanti'} onClick={() => void esegui(false)}>
              Chiudi rientro
            </Pulsante>
          ) : (
            <>
              <Pulsante grande pieno caricamento={occupato === 'mancanti'} disabled={!!occupato} onClick={() => void esegui(false)}>
                Chiudi: i mancanti restano da cercare
              </Pulsante>
              <p className="px-1 text-sm text-testo-tenue">
                {admin
                  ? 'Restano in rosso sulla scheda del lavoro e sulla dashboard finché non li scansioni (ritrovati) o li segni persi.'
                  : 'Restano in rosso sulla scheda del lavoro finché non li scansioni (ritrovati). Il responsabile vede cosa manca.'}
              </p>
              {admin && (
                <Pulsante variante="pericolo" pieno caricamento={occupato === 'persi'} disabled={!!occupato} onClick={() => void esegui(true)}>
                  Chiudi e dai per persi
                </Pulsante>
              )}
            </>
          )}
          <Pulsante variante="fantasma" pieno onClick={esci}>
            {n === 0 ? 'Annulla' : 'Continua più tardi'}
          </Pulsante>
        </div>
      )}
    </Foglio>
  )
}

function SessioneRientro({ lavoro, materiale }: { lavoro: Lavoro; materiale: Materiale }) {
  const { admin } = useAuth()
  const naviga = useNavigate()
  const online = useOnline()
  const queryClient = useQueryClient()
  const inventario = useElencoInventario()
  const aggiorna = useAggiornaUscite(lavoro.id)
  const [esito, setEsito] = useState<Esito | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('mancano')
  const [danno, setDanno] = useState<Danno | null>(null)
  const [chiusura, setChiusura] = useState(false)
  const [occupato, setOccupato] = useState<string | null>(null)
  const aperto = lavoro.stato === 'fuori'

  /** pezzo → voce e riga del lavoro, per rispondere subito a ogni scansione */
  const indice = useMemo(() => {
    const m = new Map<string, { voce: Voce; lp: LavoroPezzo }>()
    for (const v of materiale.voci) for (const lp of v.pezzi) m.set(lp.pezzo_id, { voce: v, lp })
    return m
  }, [materiale])

  const mostra = useCallback((e: Omit<Esito, 'n'>, suono = true) => {
    setEsito({ ...e, n: Date.now() })
    if (suono) segnala(e.tipo)
  }, [])

  const fresco = useCallback(
    () => queryClient.getQueryData<Materiale>(chiaviUscite.materiale(lavoro.id)),
    [queryClient, lavoro.id],
  )

  function codiceDi(pezzoId: string): string {
    const trovato = indice.get(pezzoId)?.lp.pezzo.codice
    if (trovato) return trovato
    for (const a of inventario.data ?? []) {
      const p = a.pezzi.find((x) => x.id === pezzoId)
      if (p) return p.codice
    }
    return 'Pezzo'
  }

  async function annullaRientro(pezzoId: string) {
    try {
      await chiama('annulla_rientro_pezzo', { p_lavoro_id: lavoro.id, p_pezzo_id: pezzoId })
      await aggiorna()
      mostra({ tipo: 'gia', titolo: `${codiceDi(pezzoId)}: spunta tolta`, testo: 'Risulta di nuovo fuori' }, false)
    } catch (e) {
      mostra({ tipo: 'avviso', titolo: 'Spunta non tolta', testo: messaggioErrore(e) })
    }
  }

  async function rientraPezzo(pezzoId: string, suono = true) {
    const codice = codiceDi(pezzoId)
    const noto = indice.get(pezzoId)
    if (!noto || noto.lp.stato === 'da_caricare') {
      // non era in questo lavoro: dov'è?
      try {
        const dove = await doveEPezzo(pezzoId)
        if (dove && dove.lavoro_id !== lavoro.id) {
          mostra({
            tipo: 'avviso',
            titolo: `${codice} appartiene a #${dove.numero}`,
            testo: `${dove.nome}${dove.stato === 'mancante' ? ' (era mancante)' : ''}`,
            azioni: [{ etichetta: `Apri #${dove.numero}`, fai: () => naviga(`/lavori/${dove.lavoro_id}`) }],
          })
        } else mostra({ tipo: 'avviso', titolo: `${codice} non era uscito`, testo: 'Non è tra il materiale uscito con questo lavoro' })
      } catch (e) {
        mostra({ tipo: 'errore', titolo: codice, testo: messaggioErrore(e) })
      }
      return
    }
    const articolo = noto.voce.riga.articolo.nome
    if (SPUNTATI.includes(noto.lp.stato)) {
      mostra({ tipo: 'gia', titolo: `${codice} già spuntato`, testo: articolo }, suono)
      return
    }
    try {
      const r = await chiama<string>('rientra_pezzo', { p_lavoro_id: lavoro.id, p_pezzo_id: pezzoId })
      await aggiorna()
      if (r === 'gia') {
        mostra({ tipo: 'gia', titolo: `${codice} già spuntato`, testo: articolo }, suono)
        return
      }
      const v = fresco()?.voci.find((x) => x.riga.id === noto.voce.riga.id)
      mostra(
        {
          tipo: 'ok',
          titolo: `${codice} ${r === 'ritrovato' ? 'ritrovato' : 'rientrato'}`,
          testo: v ? `${articolo} · ${v.rientrati} / ${v.usciti}` : articolo,
          azioni: [
            { etichetta: 'Segnala danno', fai: () => setDanno({ cosa: `${codice} · ${articolo}`, pezzoId }), pericolo: true },
            ...(r === 'rientrato' ? [{ etichetta: 'Annulla', fai: () => annullaRientro(pezzoId) }] : []),
          ],
        },
        suono,
      )
    } catch (e) {
      mostra({ tipo: codiceErrore(e) === 'P0001' ? 'avviso' : 'errore', titolo: `${codice}: non spuntato`, testo: messaggioErrore(e) })
    }
  }

  async function rientraQuantita(voce: Voce, delta: number, suono = true) {
    const nome = voce.riga.articolo.nome
    try {
      const n = await chiama<number>('rientra_quantita', { p_lavoro_id: lavoro.id, p_articolo_id: voce.riga.articolo_id, p_delta: delta })
      await aggiorna()
      const v = fresco()?.voci.find((x) => x.riga.id === voce.riga.id)
      mostra(
        {
          tipo: delta > 0 ? 'ok' : 'gia',
          titolo: `${nome}: ${n} / ${v?.usciti ?? voce.usciti}`,
          testo: delta > 0 ? (aperto ? 'rientrati' : 'ritrovati') : 'tolti dai rientrati',
          azioni:
            delta > 0 && aperto
              ? [
                  { etichetta: 'Segnala danno', fai: () => setDanno({ cosa: nome, articoloId: voce.riga.articolo_id, massimo: (v ?? voce).riga.qta_rientrata_ok + (v ?? voce).fuori }), pericolo: true },
                  { etichetta: 'Annulla', fai: () => rientraQuantita(voce, -delta, false) },
                ]
              : undefined,
        },
        suono,
      )
    } catch (e) {
      const testo = messaggioErrore(e)
      mostra({ tipo: testo.startsWith('Sono già rientrati') ? 'gia' : 'avviso', titolo: nome, testo }, suono)
    }
  }

  async function onCodice(codice: string) {
    sbloccaAudio()
    const r = await risolviCodice(queryClient, codice)
    if (!r) {
      mostra({ tipo: 'errore', titolo: 'Codice sconosciuto', testo: codice })
      return
    }
    if (r.tipo === 'pezzo') {
      await rientraPezzo(r.id)
      return
    }
    const voce = materiale.voci.find((v) => v.riga.articolo_id === r.id)
    const art = inventario.data?.find((a) => a.id === r.id)
    if (voce?.serializzato || art?.tipo === 'serializzato') {
      mostra({ tipo: 'avviso', titolo: 'Questo è il codice dell\'articolo', testo: 'Scansiona il QR del singolo pezzo' })
    } else if (!voce || voce.usciti === 0) {
      mostra({ tipo: 'avviso', titolo: `${art?.nome ?? codice} non era uscito`, testo: 'Non è tra il materiale uscito con questo lavoro' })
    } else await rientraQuantita(voce, 1)
  }

  async function segnalaDanno(problema: string, quantita: number) {
    if (!danno) return
    try {
      const id = await chiama<string>('segnala_danno_rientro', {
        p_lavoro_id: lavoro.id,
        p_problema: problema,
        p_pezzo_id: danno.pezzoId ?? null,
        p_articolo_id: danno.articoloId ?? null,
        p_quantita: quantita,
      })
      await aggiorna(true)
      setEsito(null)
      toast.success('Danno segnalato: aperta la riparazione', {
        description: danno.cosa,
        action: { label: 'Apri', onClick: () => naviga(`/riparazioni/${id}`) },
      })
    } catch (e) {
      toast.error('Danno non segnalato', { description: messaggioErrore(e) })
      throw e
    }
  }

  async function rientraTutto() {
    sbloccaAudio()
    if (!window.confirm(`Segnare rientrato tutto ciò che è ancora fuori (${contati(materiale.fuori, 'pezzo', 'pezzi')}) senza scansionarlo?`)) return
    setOccupato('tutto')
    try {
      const n = await chiama<number>('rientra_tutto', { p_lavoro_id: lavoro.id })
      await aggiorna()
      mostra({ tipo: 'ok', titolo: `${n} ${n === 1 ? 'pezzo segnato' : 'pezzi segnati'} rientrati` })
    } catch (e) {
      mostra({ tipo: 'errore', titolo: 'Non riuscito', testo: messaggioErrore(e) })
    } finally {
      setOccupato(null)
    }
  }

  async function chiudiRientro(persi: boolean) {
    try {
      await chiama('chiudi_rientro', { p_lavoro_id: lavoro.id, p_persi: persi })
      await aggiorna()
      toast.success('Rientro chiuso', { description: 'Il verbale è sulla scheda del lavoro' })
      naviga(`/lavori/${lavoro.id}`, { replace: true })
    } catch (e) {
      toast.error('Rientro non chiuso', { description: messaggioErrore(e) })
    }
  }

  async function risolviPerso(lp: LavoroPezzo) {
    if (!window.confirm(`Dare per perso ${lp.pezzo.codice}? Esce dall'inventario (se lo ritrovi basta scansionarlo).`)) return
    try {
      await chiama('risolvi_mancante', { p_lavoro_id: lavoro.id, p_esito: 'perso', p_pezzo_id: lp.pezzo_id })
      await aggiorna()
      mostra({ tipo: 'gia', titolo: `${lp.pezzo.codice} dato per perso` }, false)
    } catch (e) {
      mostra({ tipo: 'errore', titolo: 'Non riuscito', testo: messaggioErrore(e) })
    }
  }

  const visibili = materiale.voci
    .filter((v) => v.usciti > 0)
    .map((v) => {
      const pezzi = v.pezzi.filter((p) =>
        filtro === 'mancano' ? DA_SPUNTARE.includes(p.stato) : filtro === 'rientrati' ? SPUNTATI.includes(p.stato) : p.stato !== 'da_caricare',
      )
      const mostraRiga = v.serializzato
        ? pezzi.length > 0
        : filtro === 'mancano'
          ? v.fuori + v.mancanti > 0
          : filtro === 'rientrati'
            ? v.rientrati > 0
            : true
      return { v, pezzi, mostraRiga }
    })
    .filter((x) => x.mostraRiga)

  const daSpuntare = materiale.fuori + (aperto ? 0 : materiale.mancanti)

  return (
    <>
      <Sessione
        titolo={aperto ? `Rientro #${lavoro.numero}` : `Mancanti #${lavoro.numero}`}
        sottotitolo={lavoro.nome}
        fatti={materiale.rientrati}
        totale={materiale.usciti}
        etichetta="rientrati"
        esito={esito}
        chiudiEsito={() => setEsito(null)}
        onCodice={onCodice}
        pausa={!!danno || chiusura}
        filtri={
          <Chips<Filtro>
            etichetta="Cosa mostrare"
            valore={filtro}
            cambia={setFiltro}
            opzioni={[
              { valore: 'mancano', etichetta: 'Mancano', n: daSpuntare },
              { valore: 'rientrati', etichetta: 'Rientrati', n: materiale.rientrati },
              { valore: 'tutto', etichetta: 'Tutto', n: materiale.usciti },
            ]}
          />
        }
        barra={
          aperto ? (
            <div className="flex items-center gap-2">
              <Pulsante variante="secondario" className="flex-1" icona={<Check className="size-5" />} caricamento={occupato === 'tutto'} disabled={!online || !!occupato || materiale.fuori === 0} onClick={() => void rientraTutto()}>
                Segna tutto
              </Pulsante>
              <Pulsante className="flex-1" icona={<ClipboardCheck className="size-5" />} disabled={!online || !!occupato} onClick={() => setChiusura(true)}>
                Chiudi rientro
              </Pulsante>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <p className="min-w-0 flex-1 text-sm text-testo-tenue">Rientro chiuso: scansiona un mancante per segnarlo ritrovato.</p>
              <Pulsante onClick={() => naviga(`/lavori/${lavoro.id}`, { replace: true })}>Fatto</Pulsante>
            </div>
          )
        }
      >
        {visibili.length === 0 ? (
          <StatoVuoto
            icona={<PackageCheck />}
            titolo={filtro === 'mancano' ? 'Non manca niente' : 'Niente qui'}
            testo={filtro === 'mancano' && aperto ? 'È tutto spuntato: chiudi il rientro.' : undefined}
          />
        ) : (
          <ul className="space-y-3">
            {visibili.map(({ v, pezzi }) => (
              <li key={v.riga.id} className="overflow-hidden rounded-2xl bg-superficie">
                <div className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{v.riga.articolo.nome}</p>
                    <p className="truncate text-sm text-testo-tenue">
                      <span className="font-mono">{v.riga.articolo.codice_interno}</span>
                      {v.danneggiati > 0 && <span className="text-fuori"> · {v.danneggiati} danneggiat{v.danneggiati === 1 ? 'o' : 'i'}</span>}
                      {v.mancanti > 0 && <span className="text-guasto"> · {v.mancanti} mancant{v.mancanti === 1 ? 'e' : 'i'}</span>}
                      {v.persi > 0 && <span className="text-guasto"> · {v.persi} pers{v.persi === 1 ? 'o' : 'i'}</span>}
                    </p>
                  </div>
                  {v.serializzato ? (
                    <span className={`text-lg font-bold tabular-nums ${v.rientrati >= v.usciti ? 'text-disponibile' : ''}`}>
                      {v.rientrati} <span className="font-normal text-testo-tenue">/ {v.usciti}</span>
                    </span>
                  ) : (
                    <Contatore
                      valore={v.rientrati}
                      totale={v.usciti}
                      etichetta={v.riga.articolo.nome}
                      disabilitato={!online || (!aperto && v.mancanti === 0)}
                      cambia={(d) => rientraQuantita(v, d, false)}
                    />
                  )}
                </div>

                {!v.serializzato && aperto && v.riga.qta_rientrata_ok + v.fuori > 0 && (
                  <div className="border-t border-bordo px-4 py-2">
                    <button
                      type="button"
                      onClick={() => setDanno({ cosa: v.riga.articolo.nome, articoloId: v.riga.articolo_id, massimo: v.riga.qta_rientrata_ok + v.fuori })}
                      disabled={!online}
                      className="flex min-h-10 items-center gap-1.5 text-sm font-semibold text-fuori"
                    >
                      <TriangleAlert className="size-4" /> Segnala danno
                    </button>
                  </div>
                )}

                {pezzi.length > 0 && (
                  <ul className="lista-ios border-t border-bordo">
                    {pezzi.map((lp) => {
                      const e = ETICHETTA_PEZZO[lp.stato]
                      return (
                        <li key={lp.id} className="flex min-h-14 items-center gap-3 px-4 py-1.5">
                          <IconaPezzo stato={lp.stato} />
                          <div className="min-w-0 flex-1">
                            <p className="font-mono font-semibold">{lp.pezzo.codice}</p>
                            {e && <p className={`text-xs font-semibold ${e.classe}`}>{e.testo}</p>}
                          </div>
                          {(lp.stato === 'caricato' || lp.stato === 'mancante') && (
                            <button
                              type="button"
                              onClick={() => void rientraPezzo(lp.pezzo_id, false)}
                              disabled={!online}
                              aria-label={`Segna ${lp.pezzo.codice} ${lp.stato === 'mancante' ? 'ritrovato' : 'rientrato'}`}
                              className="flex h-11 items-center gap-1 rounded-xl bg-disponibile/15 px-3 text-sm font-semibold text-disponibile active:bg-disponibile/25"
                            >
                              <Check className="size-4" /> {lp.stato === 'mancante' ? 'Ritrovato' : 'Rientrato'}
                            </button>
                          )}
                          {lp.stato === 'rientrato_ok' && aperto && (
                            <button
                              type="button"
                              onClick={() => void annullaRientro(lp.pezzo_id)}
                              disabled={!online}
                              aria-label={`Togli la spunta a ${lp.pezzo.codice}`}
                              className="flex size-11 items-center justify-center rounded-xl text-testo-tenue active:bg-superficie-2"
                            >
                              <Undo2 className="size-5" />
                            </button>
                          )}
                          {lp.stato === 'mancante' && admin && (
                            <button
                              type="button"
                              onClick={() => void risolviPerso(lp)}
                              disabled={!online}
                              className="h-11 rounded-xl px-3 text-sm font-semibold text-guasto active:bg-guasto/10"
                            >
                              Perso
                            </button>
                          )}
                          {['caricato', 'rientrato_ok', 'mancante', 'ritrovato'].includes(lp.stato) && (
                            <button
                              type="button"
                              onClick={() => setDanno({ cosa: `${lp.pezzo.codice} · ${v.riga.articolo.nome}`, pezzoId: lp.pezzo_id })}
                              disabled={!online}
                              aria-label={`Segnala danno su ${lp.pezzo.codice}`}
                              className="flex size-11 items-center justify-center rounded-xl text-fuori active:bg-fuori/10"
                            >
                              <TriangleAlert className="size-5" />
                            </button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </Sessione>

      {danno && <FinestraDanno cosa={danno.cosa} massimo={danno.massimo} conferma={segnalaDanno} chiudi={() => setDanno(null)} />}
      {chiusura && <Chiusura materiale={materiale} chiudi={() => setChiusura(false)} conferma={chiudiRientro} />}
    </>
  )
}

export function Rientro() {
  const { id = '' } = useParams()
  const lavoro = useLavoro(id)
  const materiale = useMaterialeLavoro(id)
  useTempoReale(id)
  const l = lavoro.data
  const titolo = <Intestazione titolo="Rientro" sottotitolo={l ? `#${l.numero} · ${l.nome}` : undefined} indietro />

  if ((lavoro.isError && !l) || (materiale.isError && !materiale.data)) {
    return (
      <>
        {titolo}
        <SchermataErrore errore={lavoro.error ?? materiale.error} riprova={() => void Promise.all([lavoro.refetch(), materiale.refetch()])} />
      </>
    )
  }
  if (l === null) {
    return (
      <>
        {titolo}
        <StatoVuoto icona={<CalendarX />} titolo="Lavoro non trovato" />
      </>
    )
  }
  if (l && !['fuori', 'rientrato', 'chiuso'].includes(l.stato)) {
    return (
      <>
        {titolo}
        <StatoVuoto icona={<CalendarX />} titolo="Il materiale non è ancora uscito" testo="Il controllo rientro si fa dopo aver confermato l'uscita." />
      </>
    )
  }
  if (!l || !materiale.data) {
    return (
      <>
        {titolo}
        <div className="space-y-2 p-4" role="status" aria-label="Caricamento">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-superficie" />
          ))}
        </div>
      </>
    )
  }
  return <SessioneRientro lavoro={l} materiale={materiale.data} />
}
