import { Check, ChevronDown, Pencil, Plus, TriangleAlert, Truck } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { Chips } from '../../components/ui/Chips'
import { Pulsante } from '../../components/ui/Pulsante'
import { useElencoInventario, type ArticoloConPezzi } from '../inventario/dati'
import type { LavoroCompleto } from '../lavori/dati'
import {
  FORME,
  ORDINE_FORME,
  dettaglioStruttura,
  nuovaVoce,
  pezziPer,
  proposteStruttura,
  testoMisureModello,
  testoTorre,
  vociOrdinate,
  type FormaStruttura,
  type PropostaStruttura,
} from './allestimento'
import { CampoNumero } from './Campi'
import { formatta, type ArticoloRif, type Documento, type Simbolo, type Struttura, type Voce } from './modello'
import { useScorte, type StatoNuova } from './scorte'
import { linkSubnoleggiaRighe } from '../subnoleggi/dati'

/**
 * «Nuova struttura»: si sceglie la forma (ring, dritta, portale, ground
 * support), si scrivono le misure in metri d'americana per lato (15 × 8) e
 * la quota; l'app compone i lati con i pezzi liberi del magazzino (3 m, poi
 * 2 m, 1 m…), propone i sostegni secondo la campata e, se la misura non si
 * chiude esatta, le più vicine. Poi si tocca la pianta dove metterla.
 */

const fmtM = (n: number) => `${formatta(n)} m`

// ---------------------------------------------------------------------
// Tipi di sostegno nuovi (se nella legenda non ce ne sono)
// ---------------------------------------------------------------------

const RICERCA: Partial<Record<Simbolo, RegExp>> = {
  motore: /paranco|hoist|chain ?master|\bmotore (a catena|elettric)/i,
  elevatrice: /elevat|wind ?up|genie|\blift\b/i,
}

function trova(inventario: ArticoloConPezzi[], re: RegExp): ArticoloRif | null {
  const a = inventario.filter((x) => re.test(`${x.nome} ${x.modello ?? ''}`)).sort((x, y) => x.nome.localeCompare(y.nome, 'it', { numeric: true }))[0]
  return a ? { id: a.id, nome: a.nome, codice: a.codice_interno } : null
}

/** Tipo nuovo per i sostegni, con gli articoli del magazzino che sembrano giusti (da controllare nella legenda) */
function nuovoSostegno(doc: Documento, simbolo: Simbolo, americana: Voce | null, inventario: ArticoloConPezzi[]): Voce {
  const v = nuovaVoce(doc, 'struttura', simbolo)
  if (simbolo === 'torre') {
    const sez = americana?.larghezza ?? v.larghezza
    return {
      ...v,
      nome: americana ? `Torre ${americana.nome}` : v.nome,
      larghezza: sez,
      profondita: sez,
      alto: sez,
      base: trova(inventario, /\bbase(plate|ment)?\b|piastra|\bcroce\b/i),
      sleeve: trova(inventario, /sleeve/i),
      top: trova(inventario, /top ?section|cerniera|hinge/i),
    }
  }
  const articolo = RICERCA[simbolo] ? trova(inventario, RICERCA[simbolo]!) : null
  const kg = articolo ? /(\d+)\s*kg/i.exec(articolo.nome) : null
  return { ...v, articolo, nome: articolo?.nome ?? v.nome, portata: kg ? Number(kg[1]) : 0 }
}

// ---------------------------------------------------------------------
// Disegnino della forma
// ---------------------------------------------------------------------

function IconaForma({ forma }: { forma: FormaStruttura }) {
  const torre = (x: number, y: number) => <rect x={x - 2.5} y={y - 2.5} width={5} height={5} rx={1} fill="currentColor" />
  return (
    <svg viewBox="0 0 40 28" className="h-7 w-10" aria-hidden>
      {forma === 'dritta' && <line x1={4} y1={14} x2={36} y2={14} stroke="currentColor" strokeWidth={3} />}
      {forma === 'portale' && (
        <>
          <path d="M 6 26 V 6 H 34 V 26" fill="none" stroke="currentColor" strokeWidth={3} />
        </>
      )}
      {forma === 'ring-traverso' && <line x1={5} y1={14} x2={35} y2={14} stroke="currentColor" strokeWidth={2.5} />}
      {(forma === 'ring' || forma === 'ring-traverso' || forma === 'ground4' || forma === 'ground6') && <rect x={5} y={5} width={30} height={18} fill="none" stroke="currentColor" strokeWidth={3} />}
      {(forma === 'ground4' || forma === 'ground6') && [torre(5, 5), torre(35, 5), torre(35, 23), torre(5, 23)]}
      {forma === 'ground6' && [torre(20, 5), torre(20, 23)]}
    </svg>
  )
}

// ---------------------------------------------------------------------
// Proposte (anche nella scheda della struttura, cambiando le misure)
// ---------------------------------------------------------------------

/** «2 lati da 15 m: 3 + 3 + 3 + 3 + 3» */
function testoLato(l: PropostaStruttura['lati'][number], rett: boolean): string {
  const pezzi = l.pezzi.map((x) => formatta(x)).join(' + ')
  if (!rett) return `${fmtM(l.lunghezza)}: ${pezzi}`
  return `${l.quanti} ${l.quanti === 1 ? 'lato' : 'lati'} da ${fmtM(l.lunghezza)}: ${pezzi}`
}

/** Pulsante per sub-noleggiare quello che manca (nuovo sub-noleggio già compilato col lavoro e i pezzi) */
export function Subnoleggia({ lavoro, mancano, className = '' }: { lavoro: LavoroCompleto | null; mancano: { articolo_id: string; quantita: number }[]; className?: string }) {
  const naviga = useNavigate()
  const righe = mancano.filter((m) => m.quantita > 0)
  if (!lavoro || !righe.length) return null
  const pezzi = righe.reduce((t, m) => t + m.quantita, 0)
  return (
    <button
      type="button"
      onClick={() => naviga(linkSubnoleggiaRighe(lavoro.id, righe))}
      className={`flex min-h-11 items-center gap-1.5 font-semibold text-primario ${className}`}
    >
      <Truck className="size-4 shrink-0" /> Sub-noleggia quello che manca ({pezzi} {pezzi === 1 ? 'pezzo' : 'pezzi'})
    </button>
  )
}

export function SchedaProposta({
  p,
  voci,
  forma,
  scelta,
  scegli,
  lavoro = null,
}: {
  p: PropostaStruttura
  voci: Voce[]
  forma: FormaStruttura
  scelta: boolean
  scegli: () => void
  /** il lavoro della planimetria: per sub-noleggiare quello che manca */
  lavoro?: LavoroCompleto | null
}) {
  const d = useMemo(() => dettaglioStruttura(p.struttura, voci), [p, voci])
  const rett = FORME[forma].rettangolo
  const giunti = [d.cubi ? `${d.cubi} ${d.cubi === 1 ? 'cubo' : 'cubi'}` : '', d.angoli ? `${d.angoli} ${d.angoli === 1 ? 'angolo' : 'angoli'}` : '']
  const sostegni = d.sostegni.map(({ voce, numeri, torre }) => `${numeri.length} ${voce.sigla} ${voce.nome}${torre?.pezzi.length ? ` (${testoTorre(torre, voce)})` : ''}`)
  return (
    <div className={`rounded-2xl p-3 ring-2 ${scelta ? 'bg-primario/8 ring-primario' : 'bg-superficie-2 ring-transparent'}`}>
      <button type="button" role="radio" aria-checked={scelta} onClick={scegli} className="block w-full text-left">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className={`flex size-5 shrink-0 items-center justify-center rounded-full ${scelta ? 'bg-primario text-white' : 'ring-2 ring-testo/25'}`}>{scelta && <Check className="size-3.5" />}</span>
          <span className="text-[17px] font-bold tabular-nums">{testoMisureModello(forma, p.larghezza, p.profondita)}</span>
          <span className={`min-w-0 text-[13px] ${p.esatta ? 'text-disponibile' : 'text-fuori'}`}>{p.nota}</span>
        </span>
        <span className="mt-1.5 block space-y-0.5 text-[14px] tabular-nums">
          {p.lati.map((l, i) => (
            <span key={i} className="block">
              {testoLato(l, rett)}
            </span>
          ))}
        </span>
        <span className="mt-1.5 flex flex-wrap gap-1.5">
          {p.pezzi.map((x) => (
            <span key={x.lunghezza} className="rounded-full bg-testo/[0.08] px-2.5 py-1 text-[13px] font-semibold tabular-nums">
              {x.n} da {fmtM(x.lunghezza)}
            </span>
          ))}
        </span>
        <span className="mt-1.5 block text-nota text-testo-tenue tabular-nums">
          {[...giunti, ...sostegni].filter(Boolean).join(' · ') || 'Senza giunti'} · fuori tutto {rett ? `${formatta(p.fuori.larghezza)} × ${formatta(p.fuori.profondita)} m` : fmtM(p.fuori.larghezza)}
        </span>
      </button>
      {p.mancano.length > 0 && (
        <div className="mt-2 rounded-xl bg-fuori/12 px-2.5 py-1.5 text-[13px]">
          <p className="flex items-center gap-1.5 font-semibold text-fuori">
            <TriangleAlert className="size-4 shrink-0" /> Non bastano
          </p>
          {p.mancano.map((r) => (
            <p key={r.articolo.id} className="tabular-nums">
              <b>{r.articolo.nome}: ne mancano {r.quantita - Math.max(0, r.liberi ?? 0)}</b> (ne servono {r.quantita}, liberi {Math.max(0, r.liberi ?? 0)})
            </p>
          ))}
          <Subnoleggia lavoro={lavoro} mancano={p.mancano.map((r) => ({ articolo_id: r.articolo.id, quantita: r.quantita - Math.max(0, r.liberi ?? 0) }))} />
        </div>
      )}
      {scelta && p.righe.length > 0 && (
        <details className="group mt-2 text-[13px]">
          <summary className="flex cursor-pointer list-none items-center gap-1 font-semibold text-primario">
            Tutto il materiale <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="mt-1 space-y-0.5">
            {p.righe.map((r) => (
              <li key={r.articolo.id} className={`flex gap-2 tabular-nums ${r.liberi !== null && r.quantita > r.liberi ? 'font-semibold text-fuori' : ''}`}>
                <span className="w-8 shrink-0 text-right font-semibold">{r.quantita}</span>
                <span className="min-w-0 flex-1 truncate">{r.articolo.nome}</span>
                {r.liberi !== null && <span className="shrink-0 text-testo-tenue">liberi {Math.max(0, r.liberi)}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------
// Foglio «Nuova struttura»
// ---------------------------------------------------------------------

type Props = {
  doc: Documento
  lavoro: LavoroCompleto | null
  stato: StatoNuova
  setStato: (s: StatoNuova) => void
  /** crea un tipo d'americana (si torna qui dopo averlo salvato) */
  creaAmericana: () => void
  modificaVoce: (v: Voce) => void
  /** struttura pronta (centrata in 0,0) da mettere sulla pianta; d = documento con i tipi nuovi */
  metti: (s: Struttura, d: Documento) => void
}

export function NuovaStruttura({ doc, lavoro, stato, setStato, creaAmericana, modificaVoce, metti }: Props) {
  const inventario = useElencoInventario()
  const { scorte, fonte } = useScorte(doc, lavoro)
  const info = FORME[stato.forma]
  const americane = useMemo(() => vociOrdinate(doc.voci.filter((v) => v.simbolo === 'americana')), [doc.voci])
  const americana = useMemo(
    () => americane.find((v) => v.id === stato.americana) ?? americane.find((v) => pezziPer(v, 0).length) ?? americane[0] ?? null,
    [americane, stato.americana],
  )
  const cambia = (x: Partial<StatoNuova>) => setStato({ ...stato, scelta: 0, ...x })

  // sostegni che vanno con la forma: i tipi che ci sono, o uno nuovo per simbolo se manca
  const opzioniSostegno = useMemo(() => {
    const o: { valore: string; etichetta: string }[] = []
    for (const s of info.sostegni) {
      const tipi = vociOrdinate(doc.voci.filter((v) => v.simbolo === s))
      for (const t of tipi) o.push({ valore: t.id, etichetta: `${t.sigla} ${t.nome}` })
      if (!tipi.length) o.push({ valore: `nuovo:${s}`, etichetta: `${s === 'torre' ? 'Torri' : s === 'motore' ? 'Motori' : 'Torri elevatrici'} (tipo nuovo)` })
    }
    if (info.senza) o.push({ valore: '', etichetta: 'Senza, li metto dopo' })
    return o
  }, [doc.voci, info])
  const sostegnoScelto = stato.sostegno !== null && opzioniSostegno.some((o) => o.valore === stato.sostegno) ? stato.sostegno : (opzioniSostegno[0]?.valore ?? '')
  // tipo nuovo di sostegno: lo stesso oggetto (e id) per le proposte e per «Metti»
  const tipoNuovo = useMemo(
    () => (sostegnoScelto.startsWith('nuovo:') ? nuovoSostegno(doc, sostegnoScelto.slice(6) as Simbolo, americana, inventario.data ?? []) : null),
    [sostegnoScelto, doc, americana, inventario.data],
  )
  const sostegno = tipoNuovo ?? (sostegnoScelto ? (doc.voci.find((v) => v.id === sostegnoScelto) ?? null) : null)
  const voci = useMemo(() => (tipoNuovo ? [...doc.voci, tipoNuovo] : doc.voci), [doc.voci, tipoNuovo])

  const proposte = useMemo(
    () =>
      americana
        ? proposteStruttura({ forma: stato.forma, larghezza: stato.larghezza, profondita: stato.profondita, quota: stato.quota, traversi: stato.traversi, inCorto: stato.inCorto, americana, sostegno, voci, scorte })
        : [],
    [americana, stato.forma, stato.larghezza, stato.profondita, stato.quota, stato.traversi, stato.inCorto, sostegno, voci, scorte],
  )
  const scelta = proposte[Math.min(stato.scelta, proposte.length - 1)] ?? null
  const senzaPezzi = !!americana && !pezziPer(americana, 0).length

  return (
    <div className="px-4 pt-1 pb-4">
      <h2 className="mb-1 text-xl font-bold">Nuova struttura</h2>
      <p className="mb-3 text-[14px] text-testo-tenue">Scrivi le misure: i pezzi li sceglie l’app con quelli liberi in magazzino.</p>

      <div role="radiogroup" aria-label="Forma" className="mb-3 grid grid-cols-3 gap-2">
        {ORDINE_FORME.map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={stato.forma === f}
            onClick={() => cambia({ forma: f, sostegno: null })}
            className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-nota font-semibold ${stato.forma === f ? 'bg-primario-pieno text-su-primario' : 'bg-superficie-2 text-testo active:bg-testo/10'}`}
          >
            <IconaForma forma={f} />
            {FORME[f].nome}
          </button>
        ))}
      </div>
      <p className="mb-3 text-[13px] text-testo-tenue">{info.aiuto}.</p>

      {/* Americana */}
      {americane.length === 0 ? (
        <div className="mb-3 rounded-xl bg-fuori/12 p-3 text-[14px]">
          <p className="mb-2">Serve un tipo d’americana con i pezzi del magazzino (3 m, 2 m, 1 m…), i cubi o gli angoli.</p>
          <Pulsante pieno icona={<Plus className="size-5" />} onClick={creaAmericana}>
            Crea il tipo d’americana
          </Pulsante>
        </div>
      ) : (
        <div className="mb-3">
          <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">Americana</p>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Chips etichetta="Americana" opzioni={americane.map((v) => ({ valore: v.id, etichetta: `${v.sigla} ${v.nome}` }))} valore={americana?.id ?? ''} cambia={(id) => cambia({ americana: id })} />
            </div>
            {americana && (
              <button type="button" onClick={() => modificaVoce(americana)} aria-label={`Modifica ${americana.sigla}`} className="flex size-10 shrink-0 items-center justify-center rounded-full text-primario active:bg-testo/10">
                <Pencil className="size-5" />
              </button>
            )}
          </div>
          {senzaPezzi && <p className="mt-1 ml-1 text-[13px] text-fuori">Il tipo {americana!.sigla} non ha ancora i pezzi dritti del magazzino: toccane la matita e scegli i pezzi.</p>}
        </div>
      )}

      {/* Misure */}
      <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">Misure già pronte</p>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {info.rapide.map(([l, p]) => {
          const attiva = Math.abs(stato.larghezza - l) < 1e-6 && (!info.rettangolo || Math.abs(stato.profondita - p) < 1e-6)
          return (
            <button
              key={`${l}x${p}`}
              type="button"
              aria-pressed={attiva}
              onClick={() => cambia(info.rettangolo ? { larghezza: l, profondita: p } : { larghezza: l })}
              className={`h-9 rounded-full px-3.5 text-[14px] font-semibold tabular-nums ${attiva ? 'bg-primario-pieno text-su-primario' : 'bg-testo/[0.07] active:bg-testo/[0.12]'}`}
            >
              {testoMisureModello(stato.forma, l, p)}
            </button>
          )
        })}
      </div>
      <div className={`mb-1 grid gap-2 ${info.rettangolo ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <CampoNumero etichetta="Lunghezza" unita="m" valore={stato.larghezza} min={1} max={100} cambia={(n) => cambia({ larghezza: n })} />
        {info.rettangolo && <CampoNumero etichetta="Profondità" unita="m" valore={stato.profondita} min={1} max={100} cambia={(n) => cambia({ profondita: n })} />}
        <CampoNumero etichetta="Altezza" unita="m" valore={stato.quota} min={0.5} max={30} cambia={(n) => cambia({ quota: n })} />
      </div>
      <p className="mb-3 ml-1 text-nota text-testo-tenue">Metri d’americana dritta per lato, giunti esclusi; altezza da terra del fondo dell’americana.</p>

      {/* Traversi */}
      {stato.forma === 'ring-traverso' && (
        <div className="mb-3 space-y-2">
          <div>
            <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">Traversi</p>
            <Chips etichetta="Quanti traversi" opzioni={['1', '2', '3'].map((n) => ({ valore: n, etichetta: n === '1' ? '1 traverso' : `${n} traversi` }))} valore={String(stato.traversi)} cambia={(n) => cambia({ traversi: Number(n) })} />
          </div>
          <Chips
            etichetta="Direzione dei traversi"
            opzioni={[
              { valore: 'lungo', etichetta: 'Paralleli al lato lungo' },
              { valore: 'corto', etichetta: 'Paralleli al lato corto' },
            ]}
            valore={stato.inCorto ? 'corto' : 'lungo'}
            cambia={(v) => cambia({ inCorto: v === 'corto' })}
          />
          <p className="ml-1 text-nota text-testo-tenue">Dove il traverso tocca il lato va un cubo a T (3 vie); il lato si divide in tratti uguali.</p>
        </div>
      )}

      {/* Sostegni */}
      {opzioniSostegno.length > 0 && (
        <div className="mb-3">
          <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">{info.soloNodi ? 'Torri' : 'Sostegni'}</p>
          <Chips etichetta="Sostegni" opzioni={opzioniSostegno} valore={sostegnoScelto} cambia={(v) => cambia({ sostegno: v })} />
          {tipoNuovo && (
            <p className="mt-1 ml-1 text-nota text-testo-tenue">
              Si crea il tipo {tipoNuovo.sigla} «{tipoNuovo.nome}»
              {tipoNuovo.simbolo === 'torre' ? `: base ${tipoNuovo.base?.nome ?? 'da scegliere'}, sleeve ${tipoNuovo.sleeve?.nome ?? 'da scegliere'}` : tipoNuovo.articolo ? '' : ': articolo del magazzino da scegliere'}. Controllalo poi nella legenda.
            </p>
          )}
          {!info.soloNodi && sostegno && americana && <p className="mt-1 ml-1 text-nota text-testo-tenue">Sugli angoli e lungo i lati, al massimo ogni {fmtM(americana.campata)} (campata indicativa del tipo {americana.sigla}).</p>}
        </div>
      )}

      {/* Proposte */}
      {americana && !senzaPezzi && (
        <>
          <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">{proposte.length > 1 ? 'Proposte' : 'Proposta'} · pezzi {fonte}</p>
          {proposte.length === 0 ? (
            <p className="mb-3 rounded-xl bg-superficie-2 p-3 text-[14px] text-testo-tenue">Con i pezzi del tipo {americana.sigla} questa misura non si fa: prova un’altra misura.</p>
          ) : (
            <div role="radiogroup" aria-label="Proposte" className="mb-3 space-y-2">
              {proposte.map((p, i) => (
                <SchedaProposta key={`${p.larghezza}x${p.profondita}`} p={p} voci={voci} forma={stato.forma} scelta={p === scelta} scegli={() => setStato({ ...stato, scelta: i })} lavoro={lavoro} />
              ))}
            </div>
          )}
          <p className="mb-3 text-mini text-testo-tenue">Campate e sostegni sono indicazioni prudenti, non un calcolo strutturale: per portate e campate valgono le tabelle del costruttore.</p>
        </>
      )}

      <Pulsante
        pieno
        disabled={!scelta}
        onClick={() => {
          if (!scelta) return
          const d = tipoNuovo ? { ...doc, voci: [...doc.voci, tipoNuovo] } : doc
          metti({ ...scelta.struttura, quota: stato.quota }, d)
        }}
      >
        {scelta ? `Metti sulla pianta: ${testoMisureModello(stato.forma, scelta.larghezza, scelta.profondita)}` : 'Metti sulla pianta'}
      </Pulsante>
    </div>
  )
}
