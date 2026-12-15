import { BarChart3 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Intestazione } from '../../components/layout/Intestazione'
import { Chips } from '../../components/ui/Chips'
import { Scheda } from '../../components/ui/Scheda'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { chiaveMese, inizioGiorno, nomeMese, nomeMeseBreve } from '../../lib/date'
import { formatEuro, formatNumero } from '../../lib/format'
import { useAnagrafiche } from '../anagrafiche/dati'
import { conteggio, descrizioneArticolo, useElencoInventario, type ArticoloConPezzi } from '../inventario/dati'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { importoRiga } from '../preventivi/calcolo'
import { lavoroSvolto, scontoMedio, useDatiStatistiche, type DatiStatistiche } from './dati'
import { BarreClassifica, GraficoColonne, Numero, type VoceBarra } from './Grafici'

type Periodo = '12m' | 'anno' | 'scorso' | 'tutto'
type Misura = 'fatturato' | 'lavori' | 'pezzi' | 'costi'
type Ordine = 'volte' | 'utilizzo' | 'ricavo'

const GIORNO = 86_400_000
const euroTondi = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const percento = (n: number) => `${formatNumero(Math.round(n))}%`

function intervallo(periodo: Periodo, dati: DatiStatistiche, ora: Date): { da: Date; a: Date } {
  const y = ora.getFullYear()
  switch (periodo) {
    case '12m':
      return { da: new Date(y, ora.getMonth() - 11, 1), a: ora }
    case 'anno':
      return { da: new Date(y, 0, 1), a: ora }
    case 'scorso':
      return { da: new Date(y - 1, 0, 1), a: new Date(y, 0, 1) }
    case 'tutto': {
      const primo = dati.lavori[0] ? new Date(dati.lavori[0].data_uscita) : ora
      return { da: new Date(primo.getFullYear(), primo.getMonth(), 1), a: ora }
    }
  }
}

function mesiTra(da: Date, a: Date): string[] {
  const mesi: string[] = []
  for (let d = new Date(da.getFullYear(), da.getMonth(), 1); d < a; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) mesi.push(chiaveMese(d))
  return mesi
}

type StatArticolo = { volte: number; pezziGiorni: number; ricavo: number }

function calcola(dati: DatiStatistiche, inventario: ArticoloConPezzi[], periodo: Periodo, ora: Date) {
  const { da, a } = intervallo(periodo, dati, ora)
  const nelPeriodo = (iso: string) => {
    const t = new Date(iso).getTime()
    return t >= da.getTime() && t < a.getTime()
  }
  const lavori = dati.lavori.filter((l) => lavoroSvolto(l.stato) && nelPeriodo(l.data_uscita))
  const giorniPeriodo = Math.max(1, Math.round((a.getTime() - da.getTime()) / GIORNO))

  // Mese per mese
  const mesi = new Map(mesiTra(da, a).map((m) => [m, { fatturato: 0, lavori: 0, pezzi: 0, costi: 0 }]))
  const perArticolo = new Map<string, StatArticolo>()
  const perCliente = new Map<string, { fatturato: number; lavori: number; costi: number }>()
  let fatturato = 0

  for (const l of lavori) {
    const m = mesi.get(chiaveMese(new Date(l.data_uscita)))
    const accettato = dati.accettatoPerLavoro.get(l.id)
    const valore = accettato?.totali.imponibile ?? 0
    fatturato += valore
    const pezzi = l.righe.reduce((s, r) => s + r.quantita, 0)
    if (m) {
      m.lavori++
      m.fatturato += valore
      m.pezzi += pezzi
    }
    if (l.cliente_id) {
      const c = perCliente.get(l.cliente_id) ?? { fatturato: 0, lavori: 0, costi: 0 }
      c.fatturato += valore
      c.costi += dati.costoSubPerLavoro.get(l.id) ?? 0
      c.lavori++
      perCliente.set(l.cliente_id, c)
    }
    for (const r of l.righe) {
      const s = perArticolo.get(r.articolo_id) ?? { volte: 0, pezziGiorni: 0, ricavo: 0 }
      s.volte++
      s.pezziGiorni += r.quantita * l.giorni
      perArticolo.set(r.articolo_id, s)
    }
    // Ricavo per articolo: il prezzo concordato diviso in proporzione al listino delle righe
    if (accettato && accettato.totali.listino > 0) {
      const fattore = accettato.totali.imponibile / accettato.totali.listino
      for (const r of accettato.righe) {
        if (!r.articolo_id) continue
        const s = perArticolo.get(r.articolo_id) ?? { volte: 0, pezziGiorni: 0, ricavo: 0 }
        s.ricavo += importoRiga(r, Number(accettato.coefficiente)) * fattore
        perArticolo.set(r.articolo_id, s)
      }
    }
  }

  // Sub-noleggi: col lavoro (se è tra quelli contati) nel suo mese, senza lavoro nel mese del ritiro
  const contati = new Map(lavori.map((l) => [l.id, l]))
  const tuttiLavori = new Map(dati.lavori.map((l) => [l.id, l]))
  const perFornitore = new Map<string, { costi: number; volte: number }>()
  const subLavoro = new Map<string, number>()
  let costi = 0
  let subContati = 0
  let senzaCosto = 0
  for (const x of dati.subnoleggi) {
    const l = x.lavoro_id ? tuttiLavori.get(x.lavoro_id) : undefined
    const conLavoro = !!l && lavoroSvolto(l.stato)
    if (conLavoro ? !contati.has(l.id) : !nelPeriodo(x.data_ritiro)) continue
    const costo = x.costo_eur ?? 0
    subContati++
    if (x.costo_eur === null) senzaCosto++
    costi += costo
    const m = mesi.get(chiaveMese(new Date(conLavoro ? l.data_uscita : x.data_ritiro)))
    if (m) m.costi += costo
    const fo = perFornitore.get(x.fornitore_id) ?? { costi: 0, volte: 0 }
    fo.costi += costo
    fo.volte++
    perFornitore.set(x.fornitore_id, fo)
    if (conLavoro) subLavoro.set(l.id, (subLavoro.get(l.id) ?? 0) + costo)
  }

  // Preventivi fatti nel periodo
  const preventivi = dati.preventivi.filter((p) => nelPeriodo(`${p.data}T12:00:00`))
  const accettati = preventivi.filter((p) => p.stato === 'accettato')
  const decisi = accettati.length + preventivi.filter((p) => p.stato === 'rifiutato').length

  return {
    da, a, lavori, fatturato, mesi, perArticolo, perCliente, giorniPeriodo, preventivi, accettati, decisi, inventario,
    costi, subContati, senzaCosto, perFornitore, subLavoro,
  }
}

export function Statistiche() {
  const statistiche = useDatiStatistiche()
  const inventario = useElencoInventario()
  const anagrafiche = useAnagrafiche()
  const [parametri, setParametri] = useSearchParams()
  const periodo = (parametri.get('periodo') ?? '12m') as Periodo
  const [misura, setMisura] = useState<Misura>('fatturato')
  const [ordine, setOrdine] = useState<Ordine>('volte')
  const [tuttiArticoli, setTuttiArticoli] = useState(false)
  const [ora] = useState(() => new Date())

  const conti = useMemo(
    () => (statistiche.data && inventario.data ? calcola(statistiche.data, inventario.data, periodo, ora) : null),
    [statistiche.data, inventario.data, periodo, ora],
  )

  // In arrivo: non dipende dal periodo scelto
  const inArrivo = useMemo(() => {
    if (!statistiche.data) return null
    const oggi = inizioGiorno(ora).getTime()
    const fra60 = oggi + 60 * GIORNO
    const prossimi = statistiche.data.lavori.filter((l) => {
      const t = new Date(l.data_uscita).getTime()
      return t >= oggi && t < fra60
    })
    const valore = (stato: 'confermato' | 'opzione') =>
      prossimi
        .filter((l) => l.stato === stato)
        .reduce((s, l) => {
          // accettato, altrimenti l'ultimo preventivo non rifiutato
          const p =
            statistiche.data.accettatoPerLavoro.get(l.id) ??
            statistiche.data.preventivi.filter((x) => x.lavoro_id === l.id && x.stato !== 'rifiutato').at(-1)
          return s + (p?.totali.imponibile ?? 0)
        }, 0)
    return {
      confermati: prossimi.filter((l) => l.stato === 'confermato').length,
      opzioni: prossimi.filter((l) => l.stato === 'opzione').length,
      valoreConfermati: valore('confermato'),
      valoreOpzioni: valore('opzione'),
    }
  }, [statistiche.data, ora])

  const errore = (statistiche.isError && !statistiche.data) || (inventario.isError && !inventario.data)
  if (errore) {
    return (
      <>
        <Intestazione titolo="Statistiche" indietro />
        <SchermataErrore errore={statistiche.error ?? inventario.error} riprova={() => void Promise.all([statistiche.refetch(), inventario.refetch()])} />
      </>
    )
  }
  if (!conti || !inArrivo) {
    return (
      <>
        <Intestazione titolo="Statistiche" sottotitolo="Caricamento…" indietro />
        <div className="grid grid-cols-2 gap-3 p-4" role="status" aria-label="Caricamento">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className={`animate-pulse rounded-2xl bg-superficie ${i > 3 ? 'col-span-2 h-56' : 'h-24'}`} />
          ))}
        </div>
      </>
    )
  }
  if (statistiche.data!.lavori.length === 0) {
    return (
      <>
        <Intestazione titolo="Statistiche" indietro />
        <StatoVuoto icona={<BarChart3 />} titolo="Ancora niente da contare" testo="Le statistiche arrivano con i primi lavori e preventivi." />
      </>
    )
  }

  const nomeCliente = new Map((anagrafiche.data ?? []).map((a) => [a.id, a.ragione_sociale]))
  const etichettaPeriodo = `${new Intl.DateTimeFormat('it-IT', { month: 'short', year: 'numeric' }).format(conti.da)} – ${new Intl.DateTimeFormat('it-IT', { month: 'short', year: 'numeric' }).format(new Date(conti.a.getTime() - 1))}`

  // --- Grafico mensile
  const formatta: Record<Misura, (n: number) => string> = {
    fatturato: (n) => euroTondi.format(n),
    lavori: (n) => `${formatNumero(n)} ${n === 1 ? 'lavoro' : 'lavori'}`,
    pezzi: (n) => `${formatNumero(n)} pezzi`,
    costi: (n) => euroTondi.format(n),
  }
  const colonne = [...conti.mesi].map(([chiave, v]) => ({ chiave, breve: nomeMeseBreve(chiave), lunga: nomeMese(chiave), valore: v[misura] }))

  // --- Articoli
  const articoli = conti.inventario.map((a) => {
    const s = conti.perArticolo.get(a.id) ?? { volte: 0, pezziGiorni: 0, ricavo: 0 }
    const totale = conteggio(a).totale
    return { a, ...s, utilizzo: totale > 0 ? (s.pezziGiorni / (totale * conti.giorniPeriodo)) * 100 : 0 }
  })
  const usati = articoli.filter((x) => x.volte > 0).sort((x, y) => y[ordine] - x[ordine] || y.volte - x.volte)
  const maiUsati = articoli.filter((x) => x.volte === 0).sort((x, y) => Number(y.a.valore_eur ?? 0) - Number(x.a.valore_eur ?? 0))
  const vociArticoli: VoceBarra[] = (tuttiArticoli ? usati : usati.slice(0, 12)).map((x) => ({
    id: x.a.id,
    nome: x.a.nome,
    sotto:
      ordine === 'volte'
        ? `${descrizioneArticolo(x.a) || x.a.codice_interno} · utilizzo ${percento(x.utilizzo)}`
        : `${formatNumero(x.volte)} ${x.volte === 1 ? 'lavoro' : 'lavori'} · ${descrizioneArticolo(x.a) || x.a.codice_interno}`,
    valore: x[ordine],
    etichetta: ordine === 'volte' ? `${formatNumero(x.volte)}×` : ordine === 'utilizzo' ? percento(x.utilizzo) : euroTondi.format(x.ricavo),
    a: `/inventario/${x.a.id}`,
  }))

  // --- Categorie (ricavo)
  const perCategoria = new Map<string, { nome: string; ricavo: number; volte: number }>()
  for (const x of articoli) {
    const c = perCategoria.get(x.a.categoria.id) ?? { nome: x.a.categoria.nome, ricavo: 0, volte: 0 }
    c.ricavo += x.ricavo
    c.volte += x.volte
    perCategoria.set(x.a.categoria.id, c)
  }
  const totaleRicavoCategorie = [...perCategoria.values()].reduce((s, c) => s + c.ricavo, 0)
  const vociCategorie: VoceBarra[] = [...perCategoria]
    .filter(([, c]) => c.ricavo > 0)
    .sort((x, y) => y[1].ricavo - x[1].ricavo)
    .map(([id, c]) => ({
      id,
      nome: c.nome,
      sotto: `${euroTondi.format(c.ricavo)} · ${formatNumero(c.volte)} noleggi`,
      valore: c.ricavo,
      etichetta: percento(totaleRicavoCategorie ? (c.ricavo / totaleRicavoCategorie) * 100 : 0),
    }))

  // --- Clienti
  const vociClienti: VoceBarra[] = [...conti.perCliente]
    .sort((x, y) => y[1].fatturato - x[1].fatturato || y[1].lavori - x[1].lavori)
    .slice(0, 10)
    .map(([id, c]) => ({
      id,
      nome: nomeCliente.get(id) ?? 'Cliente archiviato',
      sotto: `${formatNumero(c.lavori)} ${c.lavori === 1 ? 'lavoro' : 'lavori'}${c.costi > 0 ? ` · margine ${euroTondi.format(c.fatturato - c.costi)}` : ''}`,
      valore: c.fatturato,
      etichetta: euroTondi.format(c.fatturato),
      a: nomeCliente.has(id) ? `/clienti/${id}` : undefined,
    }))

  // --- Sub-noleggi: lavori (dal margine più basso) e fornitori
  const vociSubLavori: VoceBarra[] = [...conti.subLavoro]
    .map(([id, costo]) => {
      const l = conti.lavori.find((x) => x.id === id)!
      const fatt = statistiche.data?.accettatoPerLavoro.get(id)?.totali.imponibile ?? 0
      return { l, costo, fatt, margine: fatt - costo }
    })
    .sort((x, y) => x.margine - y.margine)
    .slice(0, 10)
    .map((x) => ({
      id: x.l.id,
      nome: `#${x.l.numero} ${x.l.nome}`,
      sotto: `fatturato ${euroTondi.format(x.fatt)} − sub-noleggi ${euroTondi.format(x.costo)}`,
      valore: x.costo,
      etichetta: euroTondi.format(x.margine),
      a: `/lavori/${x.l.id}`,
    }))
  const vociFornitori: VoceBarra[] = [...conti.perFornitore]
    .sort((x, y) => y[1].costi - x[1].costi || y[1].volte - x[1].volte)
    .slice(0, 10)
    .map(([id, f]) => ({
      id,
      nome: nomeCliente.get(id) ?? 'Fornitore archiviato',
      sotto: `${formatNumero(f.volte)} ${f.volte === 1 ? 'sub-noleggio' : 'sub-noleggi'}`,
      valore: f.costi,
      etichetta: euroTondi.format(f.costi),
      a: nomeCliente.has(id) ? `/clienti/${id}` : undefined,
    }))

  const sconto = scontoMedio(conti.accettati)
  const mediaLavoro = conti.lavori.length ? conti.fatturato / conti.lavori.length : 0

  return (
    <>
      <Intestazione titolo="Statistiche" sottotitolo="Lavori, preventivi e materiale" indietro />
      <div className="space-y-5 p-4">
        <section>
          <h2 className="titolo-gruppo">Prossimi 60 giorni</h2>
          <div className="grid grid-cols-2 gap-3">
            <Numero etichetta="Lavori confermati" valore={formatNumero(inArrivo.confermati)} nota={`${euroTondi.format(inArrivo.valoreConfermati)} a preventivo`} />
            <Numero etichetta="Opzioni da confermare" valore={formatNumero(inArrivo.opzioni)} nota={`${euroTondi.format(inArrivo.valoreOpzioni)} in ballo`} />
          </div>
        </section>

        {/* Il periodo vale per tutto quello che segue */}
        <div className="space-y-1">
          <Chips<Periodo>
            etichetta="Periodo"
            valore={periodo}
            cambia={(v) => setParametri(v === '12m' ? {} : { periodo: v }, { replace: true })}
            opzioni={[
              { valore: '12m', etichetta: 'Ultimi 12 mesi' },
              { valore: 'anno', etichetta: String(ora.getFullYear()) },
              { valore: 'scorso', etichetta: String(ora.getFullYear() - 1) },
              { valore: 'tutto', etichetta: 'Tutto' },
            ]}
          />
          <p className="px-1 text-sm text-testo-tenue">
            {etichettaPeriodo} · lavori confermati o svolti; fatturato = preventivi accettati, IVA esclusa
          </p>
        </div>

        <div className={`grid grid-cols-2 gap-3 transition-opacity lg:grid-cols-3 ${statistiche.isFetching ? 'opacity-70' : ''}`}>
          <Numero etichetta="Fatturato" valore={euroTondi.format(conti.fatturato)} nota={mediaLavoro ? `${euroTondi.format(mediaLavoro)} a lavoro` : undefined} />
          <Numero etichetta="Lavori" valore={formatNumero(conti.lavori.length)} nota={`${formatNumero(conti.lavori.reduce((s, l) => s + l.righe.reduce((t, r) => t + r.quantita, 0), 0))} pezzi noleggiati`} />
          <Numero
            etichetta="Preventivi accettati"
            valore={conti.decisi ? percento((conti.accettati.length / conti.decisi) * 100) : '—'}
            nota={`${conti.accettati.length} su ${conti.decisi} decisi · ${conti.preventivi.length} fatti`}
          />
          <Numero etichetta="Sconto medio concesso" valore={sconto === null ? '—' : percento(sconto)} nota="sul listino, preventivi accettati" />
          <Numero
            etichetta="Margine"
            valore={euroTondi.format(conti.fatturato - conti.costi)}
            nota={conti.fatturato > 0 ? `${percento(((conti.fatturato - conti.costi) / conti.fatturato) * 100)} del fatturato` : 'fatturato − sub-noleggi'}
          />
          <Numero
            etichetta="Spesa sub-noleggi"
            valore={euroTondi.format(conti.costi)}
            nota={`${formatNumero(conti.subContati)} ${conti.subContati === 1 ? 'sub-noleggio' : 'sub-noleggi'}${conti.senzaCosto ? ` · ${conti.senzaCosto} senza costo` : ''}`}
          />
        </div>

        <Scheda titolo="Andamento mese per mese">
          <div className="mb-3">
            <Chips<Misura>
              etichetta="Cosa mostrare"
              valore={misura}
              cambia={setMisura}
              opzioni={[
                { valore: 'fatturato', etichetta: 'Fatturato' },
                { valore: 'lavori', etichetta: 'Lavori' },
                { valore: 'pezzi', etichetta: 'Pezzi' },
                { valore: 'costi', etichetta: 'Sub-noleggi' },
              ]}
            />
          </div>
          <GraficoColonne dati={colonne} formatta={formatta[misura]} misura={misura} />
        </Scheda>

        <Scheda titolo="Materiale più noleggiato">
          <div className="mb-3">
            <Chips<Ordine>
              etichetta="Ordina per"
              valore={ordine}
              cambia={setOrdine}
              opzioni={[
                { valore: 'volte', etichetta: 'Volte' },
                { valore: 'utilizzo', etichetta: 'Utilizzo' },
                { valore: 'ricavo', etichetta: 'Ricavo' },
              ]}
            />
            <p className="mt-2 text-sm text-testo-tenue">
              {ordine === 'volte'
                ? 'In quanti lavori è uscito.'
                : ordine === 'utilizzo'
                  ? 'Giorni fuori rispetto ai giorni del periodo, per tutti i pezzi che hai.'
                  : 'Quota del prezzo accettato, divisa in base al listino.'}
            </p>
          </div>
          <BarreClassifica voci={vociArticoli} />
          {usati.length > 12 && (
            <button type="button" onClick={() => setTuttiArticoli((t) => !t)} className="mt-3 min-h-10 w-full rounded-full text-center text-sm font-semibold text-primario">
              {tuttiArticoli ? 'Mostra solo i primi 12' : `Mostra tutti i ${usati.length}`}
            </button>
          )}
        </Scheda>

        <Scheda titolo="Mai noleggiati nel periodo" azione={<span className="text-sm text-testo-tenue">{maiUsati.length}</span>}>
          {maiUsati.length === 0 ? (
            <p className="text-testo-tenue">Tutto il materiale è uscito almeno una volta.</p>
          ) : (
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-primario">
                Vedi l'elenco (dal più costoso: valuta se venderlo)
              </summary>
              <ul className="mt-2 lista-ios text-sm">
                {maiUsati.map(({ a }) => (
                  <li key={a.id} className="flex justify-between gap-3 py-2">
                    <span className="min-w-0 truncate">
                      {a.nome} <span className="text-testo-tenue">· {descrizioneArticolo(a) || a.codice_interno}</span>
                    </span>
                    <span className="shrink-0 text-testo-tenue tabular-nums">{a.valore_eur ? formatEuro(Number(a.valore_eur)) : ''}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Scheda>

        <Scheda titolo="Ricavo per categoria">
          <BarreClassifica voci={vociCategorie} vuoto="Nessun preventivo accettato nel periodo" />
        </Scheda>

        <Scheda titolo="Clienti migliori">
          <BarreClassifica voci={vociClienti} />
        </Scheda>

        {conti.subContati > 0 && (
          <>
            <Scheda titolo="Lavori con sub-noleggi">
              <p className="mb-3 text-sm text-testo-tenue">Margine di ogni lavoro (fatturato − sub-noleggi), dal più basso. La barra è la spesa.</p>
              <BarreClassifica voci={vociSubLavori} vuoto="Nessun lavoro con sub-noleggi nel periodo" />
            </Scheda>
            <Scheda titolo="Spesa per fornitore">
              <BarreClassifica voci={vociFornitori} />
            </Scheda>
          </>
        )}
      </div>
    </>
  )
}
