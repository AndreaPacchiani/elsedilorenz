import { FlipHorizontal2, TriangleAlert, X } from 'lucide-react'
import { useDeferredValue, useMemo } from 'react'
import { Chips } from '../../components/ui/Chips'
import { curvaLato, eRing, latiStruttura, lunghezzaLatoDa, trattiStruttura } from './allestimento'
import { eVerticale } from './americane/asse'
import { Azione, CampoNumero } from './Campi'
import {
  altezzaNodo,
  alzaNodi,
  arcoEsatto,
  FORME_ARCO,
  formaArco,
  frecciaDa,
  frecciaDaGradi,
  frecciaIniziale,
  impostaArco,
  misureArco,
  nomePunti,
  pianoLato,
  proposteArco,
  saleCon,
  type FormaArco,
  type PropostaArco,
} from './inAltezza'
import { lungoLato, rimonta, type Errore, type Montata } from './montaggio'
import { formatta, metri, type Documento, type Struttura, type Voce } from './modello'

/** Su un montante «in alto» non vuol dire niente: si dice da che parte sporge */
const FORME_MONTANTE: Partial<Record<FormaArco, string>> = { piano: 'Curvo di lato', alto: 'Arco in fuori', basso: 'Arco in dentro' }

const gradiTesto = (g: number) => `${formatta(Math.round(g * 10) / 10, 1)}°`

/**
 * Un lato della struttura: quanto è lungo, a che altezza sta, se è dritto o ad
 * arco e da che parte sporge. Se l'arco non si fa con i curvi veri dice come si
 * può fare davvero e cosa cambia; niente si tocca finché non si sceglie.
 */
export function SchedaLato({
  s,
  doc,
  voce,
  i,
  montata,
  applica,
  usaProposta,
  chiudi,
}: {
  s: Struttura
  doc: Documento
  voce: Voce | null
  i: number
  /** la struttura torna con i pezzi veri */
  montata: boolean
  applica: (r: Montata | Errore) => void
  usaProposta: (p: PropostaArco) => void
  chiudi: () => void
}) {
  const { voci } = doc
  const l = s.lati[i]
  const asse = latiStruttura(s)[i]
  const m = misureArco(s, i)
  const forma = formaArco(l)
  const [ha, hb] = [altezzaNodo(s, voci, l.a), altezzaNodo(s, voci, l.b)]
  // di un anello non sale un angolo solo: il suo lato in piano va con lui
  const punti = (n: number) => (eRing(s) && saleCon(s, n)) || [n]
  const montante = eVerticale(asse.verso)
  const sale = (Math.asin(Math.max(-1, Math.min(1, asse.verso[2]))) * 180) / Math.PI
  const piano = pianoLato(l)

  const arco = (freccia: number, p = piano) => applica(impostaArco(s, voci, i, freccia, p))
  const scegli = (f: FormaArco) => {
    if (f === forma) return
    if (f === 'dritto') return arco(0, 0)
    const freccia = m.freccia || frecciaIniziale(voce, m.corda)
    // in piano sporge verso l'esterno della struttura, come si è sempre fatto
    if (f === 'piano') return applica(rimonta(curvaLato(s, i, (m.corda * m.corda) / 8 / freccia + freccia / 2), voci))
    arco(freccia, f === 'alto' ? 90 : f === 'basso' ? -90 : 45)
  }

  const dove = montante ? 'montante verticale' : Math.abs(sale) < 0.05 ? 'in piano' : `sale di ${gradiTesto(Math.abs(sale))} verso il punto ${(sale > 0 ? l.b : l.a) + 1}`
  return (
    <div className="mt-3 rounded-xl bg-superficie-2 p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">
            Lato {l.a + 1}–{l.b + 1}
          </p>
          <p className="text-nota text-testo-tenue tabular-nums">
            {dove}
            {m.raggio ? ` · largo ${metri(m.corda)}, lungo la curva ${metri(asse.lunghezza)}` : ''}
          </p>
        </div>
        <button type="button" onClick={chiudi} aria-label="Lascia il lato" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-testo/[0.08] text-testo-tenue">
          <X className="size-4" />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2 @md:grid-cols-3 [&_label>span:last-child]:bg-superficie">
        {l.pezzi && montata && !l.curva ? (
          <CampoNumero etichetta="Lungo, senza giunti" unita="m" valore={l.pezzi.reduce((t, x) => t + x, 0)} min={0.5} max={200} cambia={(n) => applica(lungoLato(s, voci, i, n))} />
        ) : (
          <CampoNumero etichetta={l.curva ? 'Lungo la curva' : 'Lungo'} unita="m" valore={asse.lunghezza} min={0.1} max={500} cambia={(n) => applica(rimonta(lunghezzaLatoDa(s, voce, i, l.a, n), voci))} />
        )}
        {Math.abs(ha - hb) < 0.005 ? (
          <CampoNumero etichetta="Altezza del lato" unita="m" valore={ha} min={0} max={60} cambia={(n) => applica(alzaNodi(s, voci, [l.a, l.b], n))} />
        ) : (
          <>
            <CampoNumero etichetta={`Altezza ${nomePunti(punti(l.a))}`} unita="m" valore={ha} min={0} max={60} cambia={(n) => applica(alzaNodi(s, voci, punti(l.a), n))} />
            <CampoNumero etichetta={`Altezza ${nomePunti(punti(l.b))}`} unita="m" valore={hb} min={0} max={60} cambia={(n) => applica(alzaNodi(s, voci, punti(l.b), n))} />
          </>
        )}
      </div>

      <div className="mt-3">
        <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">Forma</p>
        <Chips etichetta="Forma del lato" opzioni={FORME_ARCO.map((f) => ({ ...f, etichetta: (montante && FORME_MONTANTE[f.valore]) || f.etichetta }))} valore={forma} cambia={scegli} />
      </div>

      {forma !== 'dritto' && (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2 @md:grid-cols-3 [&_label>span:last-child]:bg-superficie">
            <CampoNumero
              etichetta="Raggio"
              unita="m"
              valore={Math.round(m.raggio * 1e4) / 1e4}
              min={m.corda / 2 - 0.01}
              max={500}
              // più di mezzo cerchio resta più di mezzo cerchio
              cambia={(r) => arco(m.freccia > m.corda / 2 + 1e-3 ? 2 * Math.max(r, m.corda / 2) - frecciaDa(m.corda, r) : frecciaDa(m.corda, r))}
            />
            <CampoNumero etichetta={forma === 'piano' ? 'Sporge di' : 'Altezza dell’arco'} unita="m" valore={m.freccia} min={0.05} max={200} cambia={(n) => arco(n)} />
            <CampoNumero etichetta="Gradi di curva" unita="°" cifre={1} valore={m.gradi} min={2} max={340} cambia={(n) => arco(frecciaDaGradi(m.corda, n))} />
            {forma === 'inclinato' && <CampoNumero etichetta="Inclinato di (90 = in alto)" unita="°" cifre={1} valore={piano} min={-180} max={180} cambia={(n) => arco(m.freccia, n)} />}
          </div>
          {(forma === 'piano' || forma === 'inclinato') && (
            <div className="mt-2 flex">
              <Azione icona={<FlipHorizontal2 className="size-4" />} onClick={() => arco(m.freccia, piano + 180)}>
                Dall’altra parte
              </Azione>
            </div>
          )}
          <ComeSiFa s={s} voci={voci} voce={voce} i={i} usa={usaProposta} />
        </>
      )}
    </div>
  )
}

/** Con che pezzi si fa l'arco; se così com'è non si fa, le strade possibili */
function ComeSiFa({ s: ora, voci, voce, i, usa }: { s: Struttura; voci: Voce[]; voce: Voce | null; i: number; usa: (p: PropostaArco) => void }) {
  // mentre si trascina i conti aspettano
  const s = useDeferredValue(ora)
  const proposte = useMemo(() => (s.lati[i]?.curva && !arcoEsatto(s, voci, i) ? proposteArco(s, voci, i) : null), [s, voci, i])
  if (!s.lati[i]?.curva) return null
  if (!proposte) {
    const nomi = trattiStruttura(s, voci)[i].tratti.flatMap((t) => t.pezzi.map((p) => p.articolo.codice || p.articolo.nome))
    return (
      <p className="mt-2 ml-1 text-[13px] text-testo-tenue">
        Si fa con {[...new Set(nomi)].map((n) => `${nomi.filter((x) => x === n).length} × ${n}`).join(' + ')}.
      </p>
    )
  }
  return (
    <div className="mt-3 rounded-xl bg-fuori/12 px-3 py-2.5 text-[14px]">
      <p className="flex items-start gap-1.5">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-fuori" />
        <span>
          <b>Così com’è non si fa con i pezzi veri.</b> {proposte.length ? 'Ecco come si può fare:' : `Nessun curvo ci va vicino: prova un altro raggio, o scegli i tuoi curvi nel tipo${voce ? ` ${voce.sigla}` : ''}.`}
        </span>
      </p>
      {proposte.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {proposte.map((p) => (
            <li key={p.titolo}>
              <button type="button" onClick={() => usa(p)} className="w-full rounded-lg bg-superficie px-3 py-2 text-left active:opacity-70">
                <span className="block font-semibold tabular-nums">{p.titolo}</span>
                <span className="block text-[13px] text-testo-tenue">{p.nota}</span>
                <span className="block text-[13px] tabular-nums">{p.cambia.length ? `Cambia: ${p.cambia.join(' · ')}` : 'Le misure restano quelle'}</span>
                {p.daAggiungere.length > 0 && <span className="block text-[13px] text-fuori">Nel tipo non ci sono ancora: si aggiungono, da collegare al magazzino o da noleggiare</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
