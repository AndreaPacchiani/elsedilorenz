import { AlignHorizontalJustifyEnd, Check, ChevronDown, Copy, Eye, EyeOff, Lock, LockOpen, Pencil, Plus, RectangleHorizontal, Replace, RotateCw, Ruler, Spline, SquareStack, Trash2, TriangleAlert, Unlink, Wrench, X } from 'lucide-react'
import { conMouse } from '../../lib/mouse'
import { useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Chips } from '../../components/ui/Chips'
import { senzaVecchi } from './americane/converti'
import {
  apriAnello,
  appesiA,
  chiudiAnello,
  conTorri,
  dettaglioStruttura,
  ePiatta,
  eRing,
  giraSezione,
  giunti,
  latiStruttura,
  misureStruttura,
  nodoSostegno,
  ruotaStruttura,
  scegliGiunto,
  sostegnoSulNodo,
  sostegniAiNodi,
  togliNodo,
  vociOrdinate,
  FORME,
  eForma,
  proposteStruttura,
  richiestaDa,
  rifaiStruttura,
  sostegnoPrincipale,
  testoAltezze,
  testoMisure,
  testoMisureModello,
  versoSezione,
  type FormaStruttura,
  type MappaLati,
  type PropostaStruttura,
  type VersoSezione,
} from './allestimento'
import { copiaLibera, quotaLibera, scontriDi, testoScontri } from './americane/scontri'
import { pendenza } from './americane/sezioni'
import { altezzaNodo, alzaNodi, conPendenza, inPianoTutta, nomePunti, saleCon, usaProposta } from './inAltezza'
import { LatiStruttura } from './LatiStruttura'
import { SchedaLato } from './SchedaLato'
import { aggiungiSostegni, cambiaGiunti, monta, pronta, rimettiSostegni, rimonta, togliSostegni, type Errore, type Montata } from './montaggio'
import type { LavoroCompleto } from '../lavori/dati'
import { Azione, CampoNumero, CampoTesto } from './Campi'
import { SOSTEGNI, distanza, formatta, gradi, metri, trovaVoce, type Documento, type Struttura, type Voce } from './modello'
import { SchedaProposta } from './NuovaStruttura'
import { PezziTorre } from './PezziTorre'
import { useDentroLaterale } from './contestoLaterale'
import { useScorte } from './scorte'
import { IconaVoce } from './Simboli'

/**
 * Proprietà di una struttura selezionata (ring, americana, portale…): nome,
 * quota, lati e curve del punto scelto, sostegni, pezzi e avvisi. Ogni
 * modifica passa da «trasforma», così gli apparecchi appesi seguono.
 */

export type AzioniStruttura = {
  /** la struttura cambia: gli apparecchi appesi la seguono («mappa» se cambiano i lati). False = passerebbe dentro un'altra, non si è fatto niente */
  trasforma: (dopo: Struttura, mappa?: MappaLati) => boolean
  /** documento nuovo (es. dopo «Duplica») e cosa selezionare */
  applica: (d: Documento, seleziona?: string) => boolean
  /** strumento per mettere sostegni di quel tipo toccando la struttura */
  mettiSostegno: (voce: Voce) => void
  /** mette subito un sostegno in quel punto della struttura (una torre porta il suo cubo) */
  mettiIn: (s: Struttura, voce: Voce, dove: { lato: number; t: number }) => void
  /** strumento per aggiungere un traverso toccando due punti della struttura */
  traverso: () => void
  /** elenco dei tipi di struttura (per crearne uno di sostegno) */
  apriTipi: () => void
  modificaVoce: (id: string) => void
  /** lavoro della planimetria: i pezzi liberi nelle sue date (per ricomporre con le misure) */
  lavoro: LavoroCompleto | null
  /** passa la struttura a un altro tipo d'americana */
  cambiaTipo: () => void
  elimina: () => void
  chiudi: () => void
  setVertice: (i: number | null) => void
  /** lato scelto (lascia il punto) */
  setLato: (i: number | null) => void
  /** apre la struttura vista di lato (manca se è già aperta) */
  vistaLato: (() => void) | null
}

type Props = {
  s: Struttura
  doc: Documento
  vertice: number | null
  lato: number | null
  verificata: boolean
  modificabile: boolean
  azioni: AzioniStruttura
}

const VERSI: { valore: VersoSezione; etichetta: string }[] = [
  { valore: 'su', etichetta: 'In su' },
  { valore: 'giu', etichetta: 'In giù' },
  { valore: 'dentro', etichetta: 'Dentro' },
  { valore: 'fuori', etichetta: 'Fuori' },
]

const NOMI: Record<string, string> = { torre: 'Torre', elevatrice: 'Torre elevatrice', motore: 'Motore' }

export function ProprietaStruttura({ s: disegnata, doc, vertice, lato: latoScelto, verificata: v, modificabile, azioni: z }: Props) {
  const dentro = useDentroLaterale()
  // con i pezzi segnati, se tornano senza spostare niente; altrimenti com'è disegnata
  const montata = useMemo(() => pronta(disegnata, doc.voci), [disegnata, doc.voci])
  const s = montata ?? disegnata
  const voce = trovaVoce(doc, s.voce)
  const d = useMemo(() => dettaglioStruttura(s, doc.voci), [s, doc.voci])
  const appesi = useMemo(() => appesiA(doc, s).length, [doc, s])
  const libera = modificabile && !s.bloccata
  /** americane che occupano lo stesso posto (disegni fatti prima del controllo) */
  const scontri = useMemo(() => scontriDi(doc, s.id), [doc, s.id])
  const libero = useMemo(() => (scontri.length ? quotaLibera(doc, s) : null), [scontri, doc, s])
  const { scorte } = useScorte(doc, z.lavoro, s.id)
  const tipiSostegno = vociOrdinate(doc.voci.filter((x) => SOSTEGNI.has(x.simbolo)))
  const nodo = vertice !== null && vertice < s.nodi.length ? vertice : null
  const lato = nodo === null && latoScelto !== null && latoScelto < s.lati.length ? latoScelto : null
  /** niente di scelto dentro la struttura: si parla di tutta */
  const tutta = nodo === null && lato === null
  const piatta = ePiatta(s)
  const principale = sostegnoPrincipale(doc, s)

  /** Cambio passato dal montaggio: si applica, o si dice perché non si può */
  const applica = (r: Montata | Errore, fatto?: string) => {
    if ('errore' in r) {
      toast.error(r.errore)
      return
    }
    if (!z.trasforma(r.struttura, r.mappa)) return
    if (r.struttura.nodi.length !== s.nodi.length || r.struttura.lati.length !== s.lati.length) z.setVertice(null)
    if (!r.chiude) toast.warning('Con questi pezzi l’anello non si chiude preciso: controlla le misure')
    else if (fatto) toast.success(fatto)
  }
  const togli = (id: string) => {
    const r = togliSostegni(s, doc.voci, new Set([id]))
    applica(r)
    if (r.cuboResta) toast.info('Il cubo resta: serve a chiudere l’anello con il lato di fronte')
  }

  /** Pezzo scelto per un punto. In un anello gli angoli uguali cambiano insieme, o non si chiude */
  const cambiaGiunto = (n: number, pezzo: string | null) => {
    const g = giunti(s, voce, doc.voci)
    const uguali = g.flatMap((x, i) => (i === n || (eRing(s) && x?.incastro && x.incastro.pezzo.id === g[n]?.incastro?.pezzo.id && (!pezzo || x.altri.some((a) => a.pezzo.id === pezzo))) ? [i] : []))
    applica(cambiaGiunti(s, doc.voci, (x) => uguali.reduce((q, i) => scegliGiunto(q, i, pezzo), x)), uguali.length > 1 ? `Cambiati insieme ${uguali.length} angoli uguali, così l’anello si chiude` : undefined)
  }

  const campi: ReactNode[] = []
  const azioni: ReactNode[] = []
  /** cose che si usano di rado: stanno chiuse sotto «Altre azioni» */
  const altre: ReactNode[] = []

  if (libera) {
    campi.push(<CampoTesto key="n" etichetta="Nome" valore={s.nome} cambia={(t) => t && z.trasforma({ ...s, nome: t })} />)
    campi.push(<CampoNumero key="q" etichetta={piatta ? 'Altezza da terra' : 'Punto più basso'} unita="m" valore={s.quota} min={0} max={60} cambia={(n) => z.trasforma({ ...s, quota: n })} />)
  }

  // ----- punto scelto: la sua altezza e i suoi lati -----
  // senza un punto scelto: l'unico lato, o tutti quando si guarda di lato (lì si fanno archi e altezze)
  const tuttiLati = lato === null && s.lati.length <= (z.vistaLato ? 1 : 6)
  const latiNodo = nodo === null ? (tuttiLati ? s.lati.map((l, i) => ({ l, i })) : []) : s.lati.flatMap((l, i) => (l.a === nodo || l.b === nodo ? [{ l, i }] : []))
  /** i punti che dall'alto si vedono nello stesso posto (i capi di un montante) */
  const impilati = nodo === null || piatta ? [] : s.nodi.flatMap((p, i) => (distanza(p, s.nodi[nodo]) < 0.01 ? [i] : [])).sort((x, y) => (s.nodi[x].z ?? 0) - (s.nodi[y].z ?? 0))
  if (libera && nodo !== null) {
    const insieme = saleCon(s, nodo)
    if (insieme) campi.push(<CampoNumero key={`h${nodo}`} etichetta={`Altezza ${nomePunti(insieme)}`} unita="m" valore={altezzaNodo(s, doc.voci, nodo)} min={0} max={60} cambia={(n) => applica(alzaNodi(s, doc.voci, insieme, n))} />)
    const tolto = togliNodo(s, nodo)
    azioni.push(
      <Azione
        key="togli"
        icona={<X className="size-4" />}
        disabled={!tolto}
        onClick={() => {
          if (!tolto) return
          applica(rimonta(tolto.struttura, doc.voci, tolto.mappa))
          z.setVertice(null)
        }}
      >
        Togli punto {nodo + 1}
      </Azione>,
    )
    for (const t of tipiSostegno) {
      const x = sostegnoSulNodo(doc, s, t, nodo)
      azioni.push(
        <Azione key={`sn${t.id}`} icona={<Plus className="size-4" />} disabled={!x} onClick={() => x && z.mettiIn(s, t, x)}>
          {t.sigla} qui
        </Azione>,
      )
    }
  }

  // ----- tutta la struttura -----
  if (z.vistaLato) {
    azioni.push(
      <Azione key="lato" icona={<SquareStack className="size-4" />} onClick={z.vistaLato}>
        Vista di lato
      </Azione>,
    )
  }
  if (libera && !piatta) {
    altre.push(
      <Azione key="piano" icona={<AlignHorizontalJustifyEnd className="size-4 rotate-90" />} onClick={() => applica(inPianoTutta(s, doc.voci), `${s.nome} tutta alla stessa altezza`)}>
        Rimetti in piano
      </Azione>,
    )
  }
  if (libera) {
    azioni.push(
      <Azione key="ruota" icona={<RotateCw className="size-4" />} onClick={() => z.trasforma(ruotaStruttura(s, 90))}>
        Ruota 90°
      </Azione>,
      <Azione key="traverso" icona={<Plus className="size-4" />} onClick={z.traverso}>
        Aggiungi traverso
      </Azione>,
    )
    const chiusa = !eRing(s) ? chiudiAnello(s) : null
    const aperta = eRing(s) ? apriAnello(s) : null
    if (chiusa) {
      altre.push(
        <Azione key="chiudi" icona={<RectangleHorizontal className="size-4" />} onClick={() => applica(rimonta(chiusa, doc.voci))}>
          Chiudi ad anello
        </Azione>,
      )
    }
    if (aperta) {
      altre.push(
        <Azione key="apri" icona={<Unlink className="size-4" />} onClick={() => applica(rimonta(aperta.struttura, doc.voci, aperta.mappa))}>
          Apri l’anello
        </Azione>,
      )
    }
  }
  if (modificabile) {
    azioni.push(
      <Azione
        key="dup"
        icona={<Copy className="size-4" />}
        onClick={() => {
          const r = copiaLibera(doc, s)
          if (!z.applica(r.doc, r.copia.id)) return
          toast.success(`${r.copia.nome}: copiata con ${appesi} ${appesi === 1 ? 'apparecchio appeso' : 'apparecchi appesi'}`)
        }}
      >
        Duplica
      </Azione>,
    )
    altre.push(
      <Azione key="blocca" icona={s.bloccata ? <LockOpen className="size-4" /> : <Lock className="size-4" />} onClick={() => z.trasforma({ ...s, bloccata: !s.bloccata })}>
        {s.bloccata ? 'Sblocca' : 'Blocca'}
      </Azione>,
      <Azione key="nascondi" icona={s.nascosta ? <Eye className="size-4" /> : <EyeOff className="size-4" />} onClick={() => z.trasforma({ ...s, nascosta: !s.nascosta })}>
        {s.nascosta ? 'Mostra' : 'Nascondi'}
      </Azione>,
    )
  }
  if (libera) {
    if (voce) {
      altre.push(
        <Azione key="tipo" icona={<Pencil className="size-4" />} onClick={() => z.modificaVoce(voce.id)}>
          Modifica tipo {voce.sigla}
        </Azione>,
      )
    }
    altre.push(
      <Azione key="cambia" icona={<Replace className="size-4" />} onClick={z.cambiaTipo}>
        Cambia tipo
      </Azione>,
    )
    azioni.push(
      <Azione key="x" icona={<Trash2 className="size-4" />} pericolo onClick={z.elimina}>
        Elimina
      </Azione>,
    )
  }

  // lo stesso articolo può servire all'americana e alle torri: qui una riga sola
  const pezzi = new Map<string, { nome: string; quantita: number }>()
  for (const r of d.righe) {
    const p = pezzi.get(r.articolo.id)
    pezzi.set(r.articolo.id, { nome: r.articolo.nome, quantita: (p?.quantita ?? 0) + r.quantita })
  }

  // sostegni messi, per tipo
  const perTipo = tipiSostegno.map((t) => ({ t, lista: s.sostegni.filter((x) => x.voce === t.id).sort((a, b) => a.numero - b.numero) }))

  return (
    <section className={dentro ? 'px-4 pt-3 pb-3' : 'z-20 max-h-[46dvh] overflow-y-auto border-t border-bordo bg-superficie px-3 pt-2 pb-3'} aria-label="Struttura selezionata">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate font-semibold">
            {voce && <IconaVoce voce={voce} dim={22} />}
            <span className="truncate">
              {s.nome}
              {voce ? ` · ${voce.sigla}` : ''}
            </span>
            {s.bloccata && <Lock className="size-4 shrink-0 text-testo-tenue" aria-label="Bloccata" />}
            {s.nascosta && <EyeOff className="size-4 shrink-0 text-testo-tenue" aria-label="Nascosta" />}
          </p>
          <p className="text-[13px] text-testo-tenue tabular-nums">
            {d.profondita < 0.01 ? metri(d.larghezza, v) : `${metri(d.larghezza, v)} × ${metri(d.profondita, v)}`} · {testoAltezze(d.altezze)} da terra
            {appesi ? ` · ${appesi} ${appesi === 1 ? 'appeso' : 'appesi'}` : ''}
          </p>
          <p className="text-nota text-testo-tenue tabular-nums">{d.testo}</p>
          {voce && (
            <p className={`text-nota ${voce.pezzi.length ? 'text-testo-tenue' : 'text-fuori'}`}>
              {d.righe.length
                ? [...pezzi.values()].map((r) => `${r.quantita} × ${r.nome}`).join(' · ') + (d.approssimata ? ' · un tratto è arrotondato per eccesso' : '')
                : voce.pezzi.length
                  ? 'Nessun pezzo contato: così non si fa con quelli del tipo'
                  : `Scegli i pezzi del magazzino nel tipo ${voce.sigla} per contarli`}
            </p>
          )}
        </div>
        {!dentro && (
          <button type="button" onClick={z.chiudi} aria-label="Chiudi" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-testo/[0.08] text-testo-tenue">
            <X className="size-4" />
          </button>
        )}
      </div>

      {scontri.length > 0 && (
        <div className="mt-2 rounded-xl bg-guasto/12 px-3 py-2 text-[13px]" role="alert">
          <p className="flex items-center gap-1.5 font-semibold text-guasto">
            <TriangleAlert className="size-4 shrink-0" /> {testoScontri(scontri, s, doc)}
          </p>
          <p className="mt-0.5">Così non si può montare: spostala o cambia altezza.</p>
          {libera && libero !== null && (
            <div className="mt-1.5">
              <Azione icona={<Wrench className="size-4" />} onClick={() => z.trasforma({ ...s, quota: libero }) && toast.success(`${s.nome}: ora sta a ${metri(libero)} da terra`)}>
                Mettila a {metri(libero)}
              </Azione>
            </div>
          )}
        </div>
      )}
      {d.avvisi.length > 0 && (
        <div className="mt-2 rounded-xl bg-fuori/12 px-3 py-2 text-[13px]">
          <p className="flex items-center gap-1.5 font-semibold text-fuori">
            <TriangleAlert className="size-4 shrink-0" /> Da verificare
          </p>
          <ul className="mt-0.5 list-disc pl-5">
            {d.avvisi.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          <p className="mt-1 text-mini text-testo-tenue">Indicazioni prudenti, non un calcolo strutturale: per portate e campate valgono le tabelle del costruttore.</p>
        </div>
      )}
      {voce && libera && d.avvisi.length > 0 && <CorreggiGiunti s={s} doc={doc} applica={(r) => applica(r, 'Giunti corretti')} />}
      {s.nascosta && <p className="mt-2 text-nota text-testo-tenue">Nascosta nel disegno e nel 3D mentre lavori: nel materiale e nel PDF conta sempre.</p>}
      {s.bloccata && modificabile && <p className="mt-2 text-nota text-testo-tenue">Bloccata: sbloccala per spostarla o cambiarla.</p>}

      {campi.length > 0 && <div className="mt-3 grid grid-cols-2 gap-2 @md:grid-cols-3 @2xl:grid-cols-4">{campi}</div>}
      {impilati.length > 1 && (
        <div className="mt-2">
          <Chips etichetta="Punti uno sopra l’altro" opzioni={impilati.map((i) => ({ valore: String(i), etichetta: `Punto ${i + 1} · ↑ ${formatta(altezzaNodo(s, doc.voci, i))} m` }))} valore={String(nodo)} cambia={(x) => z.setVertice(Number(x))} />
        </div>
      )}
      {libera && latiNodo.length > 0 && (
        <div className="mt-2">
          <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">Lunghezza, altezza e curva di un lato</p>
          <div className="flex flex-wrap gap-1.5">
            {latiNodo.map(({ l, i }) => (
              <Azione key={i} icona={<Ruler className="size-4" />} onClick={() => z.setLato(i)}>
                Lato {l.a + 1}–{l.b + 1} · {formatta(latiStruttura(s)[i].lunghezza)} m
              </Azione>
            ))}
          </div>
        </div>
      )}
      {libera && lato !== null && (
        <SchedaLato
          key={lato}
          s={s}
          doc={doc}
          voce={voce}
          i={lato}
          montata={!!montata}
          applica={applica}
          usaProposta={(p) => {
            if (!z.applica(usaProposta(doc, s.id, p))) return
            if (p.struttura.lati.length !== s.lati.length) z.setVertice(null)
            toast.success(`${s.nome}: ${p.titolo}`)
          }}
          chiudi={() => z.setLato(null)}
        />
      )}
      {libera && tutta && s.modello && eForma(s.modello.forma) && <MisureModello key={s.id} s={s} doc={doc} lavoro={z.lavoro} trasforma={z.trasforma} />}

      {!montata && voce && (
        <div className="mt-3 rounded-xl bg-fuori/12 px-3 py-2.5 text-[14px]">
          <p>
            <b>Le misure non tornano con i pezzi veri.</b> Montandola, ogni lato prende la misura più vicina che si fa e i cubi vanno al loro posto.
          </p>
          {libera && (
            <div className="mt-2 flex">
              <Azione icona={<Wrench className="size-4" />} onClick={() => applica(monta(s, doc.voci, { disegnata: true }), `${s.nome} rimontata con i pezzi veri`)}>
                Monta con i pezzi veri
              </Azione>
            </div>
          )}
        </div>
      )}
      {montata && voce && voce.pezzi.length > 0 && <LatiStruttura s={s} doc={doc} voce={voce} tipi={tipiSostegno} modificabile={libera} applica={applica} metti={(t, dove) => z.mettiIn(s, t, dove)} togli={(x) => togli(x.id)} scorte={scorte} scegliGiunto={cambiaGiunto} />}
      {voce?.serie && libera && tutta && voce.serie.sezione.forma === 'triangolare' && (
        <div className="mt-3">
          <Chips etichetta="Da che parte guarda l’apice" opzioni={VERSI} valore={versoSezione(s) ?? ('' as VersoSezione)} cambia={(x) => applica(cambiaGiunti(s, doc.voci, (q) => giraSezione(q, x)))} />
        </div>
      )}

      {(perTipo.some((x) => x.lista.length) || (libera && tutta)) && (
        <div className="mt-3">
          <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">Torri e motori</p>
          {perTipo.every((x) => !x.lista.length) && <p className="ml-1 text-[13px] text-testo-tenue">Nessuno: scegli cosa la regge.</p>}
          <div className="flex flex-wrap gap-1.5">
            {perTipo.flatMap(({ t, lista }) =>
              lista.map((x) => {
                const n = nodoSostegno(s, x)
                return (
                  <span key={x.id} className="flex h-9 items-center gap-1 rounded-full pr-1 pl-2.5 text-[13px] font-semibold text-white tabular-nums" style={{ background: t.colore }} title={`${NOMI[t.simbolo] ?? t.nome}${n !== null ? ` sul punto ${n + 1}` : ''}`}>
                    {t.sigla}.{x.numero}
                    {libera ? (
                      <button type="button" aria-label={`Togli ${t.sigla}.${x.numero}`} onClick={() => togli(x.id)} className="flex size-9 items-center justify-center rounded-full active:bg-black/20">
                        <X className="size-3.5" />
                      </button>
                    ) : (
                      <span className="w-1.5" />
                    )}
                  </span>
                )
              }),
            )}
          </div>
          {d.sostegni.map(
            ({ voce: t, numeri, torre, cima }) =>
              torre && (
                <PezziTorre
                  key={`${t.id}${cima}`}
                  torre={t}
                  t={torre}
                  titolo={
                    numeri.length === 1
                      ? `Torre ${t.sigla}.${numeri[0]}`
                      : d.sostegni.filter((x) => x.voce.id === t.id).length > 1
                        ? `Torri ${numeri.map((n) => `${t.sigla}.${n}`).join(', ')}, ognuna`
                        : `${numeri.length} torri ${t.sigla}, ognuna`
                  }
                  americana={voce}
                  quota={cima}
                  modificabile={libera}
                  cambia={(p) => z.trasforma(conTorri(s, t.id, p, cima))}
                />
              ),
          )}
          {libera && tutta && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {principale && (
                <Azione icona={<Ruler className="size-4" />} onClick={() => applica(rimettiSostegni(doc, s, principale))}>
                  Rimetti {principale.sigla} secondo la campata
                </Azione>
              )}
              {tipiSostegno.map((t) => (
                <span key={t.id} className="contents">
                  <Azione icona={<IconaVoce voce={t} dim={18} />} onClick={() => applica(aggiungiSostegni(s, doc.voci, sostegniAiNodi(doc, s, t).sostegni.slice(s.sostegni.length)))}>
                    {t.sigla} su ogni angolo
                  </Azione>
                  <Azione icona={<Plus className="size-4" />} onClick={() => z.mettiSostegno(t)}>
                    {t.simbolo === 'torre' ? 'Metti torri' : t.simbolo === 'motore' ? 'Metti motori' : 'Metti elevatrici'} {t.sigla}
                  </Azione>
                </span>
              ))}
              <Azione icona={<Spline className="size-4" />} onClick={z.apriTipi}>
                {tipiSostegno.length ? 'Altri tipi' : 'Crea torre o motore'}
              </Azione>
            </div>
          )}
        </div>
      )}

      {libera && tutta && <p className="mt-2 text-nota text-testo-tenue">{conMouse('Trascinala per spostarla con gli apparecchi appesi; dagli angoli si allarga e si stringe, un pezzo alla volta; il cerchio in alto la ruota.')}</p>}
      {azioni.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{azioni}</div>}
      {altre.length > 0 && (
        <details className="group mt-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-[14px] font-semibold text-primario">
            {libera && tutta ? 'Pendenza e altre azioni' : 'Altre azioni'} <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          {libera && tutta && <Pendenza s={s} voce={voce} cambia={(g, verso) => {
            const r = conPendenza(s, doc.voci, g, verso)
            if (r) z.trasforma(r)
          }} />}
          <div className="flex flex-wrap gap-1.5">{altre}</div>
        </details>
      )}
    </section>
  )
}

const FRECCE = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗']

/** Tutta la struttura inclinata di tot gradi, in salita verso uno dei suoi quattro lati */
function Pendenza({ s, voce, cambia }: { s: Struttura; voce: Voce | null; cambia: (gradi: number, verso: { x: number; y: number }) => void }) {
  const ora = pendenza(s)
  // i versi sono quelli della struttura: lungo il suo lato più lungo e di traverso
  const lungo = latiStruttura(s).reduce((m, l) => (l.lunghezza * Math.hypot(l.verso[0], l.verso[1]) > m.lunghezza * Math.hypot(m.verso[0], m.verso[1]) ? l : m))
  const base = ora?.gradi ? gradi(Math.atan2(-ora.verso[1], ora.verso[0])) : lungo.direzione(0.5)
  const [verso, setVerso] = useState(0)
  const di = (k: number) => {
    const g = ((base + k * 90) * Math.PI) / 180
    return { x: Math.cos(g), y: Math.sin(g) }
  }
  if (!ora || !voce) return ora ? null : <p className="mb-3 text-[13px] text-testo-tenue">Ha già punti ad altezze diverse: per inclinarla tutta insieme rimettila prima in piano.</p>
  return (
    <div className="mb-3 space-y-2">
      <div className="grid grid-cols-2 gap-2 @md:grid-cols-3">
        <CampoNumero etichetta="Pendenza" unita="°" cifre={1} valore={ora.gradi} min={0} max={80} cambia={(n) => cambia(n, di(verso))} />
      </div>
      <div>
        <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">Sale verso (sulla pianta)</p>
        <Chips
          etichetta="Da che parte sale"
          opzioni={[0, 1, 2, 3].map((k) => ({ valore: String(k), etichetta: FRECCE[((Math.round((base + k * 90) / 45) % 8) + 8) % 8] }))}
          valore={String(verso)}
          cambia={(k) => {
            setVerso(Number(k))
            if (ora.gradi > 0.01) {
              cambia(ora.gradi, di(Number(k)))
              // ora è lei che dice da che parte sale
              setVerso(0)
            }
          }}
        />
      </div>
    </div>
  )
}

/**
 * Giunti contati male nei disegni di prima: si vede cosa cambia nel materiale e
 * si decide. Finché non si tocca «Correggi» la lista resta quella di sempre.
 */
function CorreggiGiunti({ s, doc, applica }: { s: Struttura; doc: Documento; applica: (r: Montata) => void }) {
  const [aperto, setAperto] = useState(false)
  const r = useMemo(() => (s.nodi.some((n) => n.giunto && 'vecchio' in n.giunto) ? cambiaGiunti(s, doc.voci, senzaVecchi) : null), [s, doc.voci])
  if (!r) return null
  const conta = (x: Struttura) => {
    const m = new Map<string, { nome: string; n: number }>()
    for (const q of dettaglioStruttura(x, doc.voci).righe) m.set(q.articolo.id, { nome: q.articolo.nome, n: (m.get(q.articolo.id)?.n ?? 0) + q.quantita })
    return m
  }
  const prima = conta(s)
  const dopo = conta(r.struttura)
  const cambia = [...new Set([...prima.keys(), ...dopo.keys()])].flatMap((id) => {
    const a = prima.get(id)?.n ?? 0
    const b = dopo.get(id)?.n ?? 0
    return a === b ? [] : [{ id, nome: (prima.get(id) ?? dopo.get(id))!.nome, a, b }]
  })
  const restano = dettaglioStruttura(r.struttura, doc.voci).mancanti
  const a = misureStruttura(s)
  const b = misureStruttura(r.struttura)
  return (
    <div className="mt-2">
      {!aperto ? (
        <Azione icona={<Wrench className="size-4" />} onClick={() => setAperto(true)}>
          Correggi i giunti
        </Azione>
      ) : (
        <div className="rounded-xl bg-superficie-2 p-3 text-[14px]">
          <p className="font-semibold">Cosa cambia</p>
          <ul className="mt-1 space-y-0.5 tabular-nums">
            {cambia.map((x) => (
              <li key={x.id}>
                {x.nome}: da {x.a} a {x.b}
              </li>
            ))}
            {!cambia.length && <li>Nel materiale niente: cambia solo il segno sul disegno.</li>}
            {(Math.abs(a.larghezza - b.larghezza) > 0.005 || Math.abs(a.profondita - b.profondita) > 0.005) && (
              <li>
                Misure: da {testoMisure(a)} a {testoMisure(b)}
              </li>
            )}
          </ul>
          {restano > 0 && <p className="mt-1.5 text-guasto">{restano === 1 ? 'Un giunto resta segnato in rosso: nella lista non c’è finché non trovi il pezzo giusto.' : `${restano} giunti restano segnati in rosso: nella lista non ci sono finché non trovi i pezzi giusti.`}</p>}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Azione icona={<Check className="size-4" />} onClick={() => applica(r)}>
              Correggi
            </Azione>
            <Azione icona={<X className="size-4" />} onClick={() => setAperto(false)}>
              Lascia com’è
            </Azione>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Misure di una struttura nata da un modello: cambiandole si ricompone con i
 * pezzi liberi (sostegni e appesi restano sugli stessi lati, alla stessa
 * frazione). Se la misura non si chiude esatta si sceglie tra le più vicine.
 */
function MisureModello({ s, doc, lavoro, trasforma }: { s: Struttura; doc: Documento; lavoro: LavoroCompleto | null; trasforma: (dopo: Struttura) => boolean }) {
  const forma = s.modello!.forma as FormaStruttura
  const info = FORME[forma]
  const { scorte } = useScorte(doc, lavoro, s.id)
  const [proposte, setProposte] = useState<PropostaStruttura[] | null>(null)
  const misure = { larghezza: s.modello!.misure.larghezza ?? 0, profondita: s.modello!.misure.profondita ?? 0 }

  const applica = (p: PropostaStruttura) => {
    if (!trasforma(rifaiStruttura(s, p))) return
    setProposte(null)
    if (p.mancano.length) toast.warning(`${s.nome}: ${testoMisureModello(forma, p.larghezza, p.profondita)}, ma non basta: ${p.mancano.map((r) => r.articolo.nome).join(', ')}`)
    else toast.success(`${s.nome}: ${testoMisureModello(forma, p.larghezza, p.profondita)} · ${p.pezzi.map((x) => `${x.n} da ${formatta(x.lunghezza)} m`).join(', ')}`)
  }
  const prova = (m: { larghezza: number; profondita: number }) => {
    const r = richiestaDa(doc, s, m, scorte)
    const lista = r ? proposteStruttura(r) : []
    if (!lista.length) {
      toast.error('Con i pezzi di questo tipo d’americana la misura non si fa')
      return
    }
    if (lista[0].esatta) applica(lista[0])
    else setProposte(lista)
  }

  return (
    <div className="mt-3">
      <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">Misure · {info.nome} (metri d’americana per lato)</p>
      <div className="grid grid-cols-2 gap-2 @md:grid-cols-3">
        <CampoNumero etichetta="Lunghezza" unita="m" valore={misure.larghezza} min={1} max={100} cambia={(n) => prova({ ...misure, larghezza: n })} />
        {info.rettangolo && <CampoNumero etichetta="Profondità" unita="m" valore={misure.profondita} min={1} max={100} cambia={(n) => prova({ ...misure, profondita: n })} />}
      </div>
      {proposte && (
        <div className="mt-2 space-y-2" role="radiogroup" aria-label="Misure vicine">
          <p className="ml-1 text-[13px] text-fuori">Questa misura non si chiude esatta con i pezzi: scegline una.</p>
          {proposte.map((p) => (
            <SchedaProposta key={`${p.larghezza}x${p.profondita}`} p={p} voci={doc.voci} forma={forma} scelta={false} scegli={() => applica(p)} lavoro={lavoro} />
          ))}
          <Azione icona={<X className="size-4" />} onClick={() => setProposte(null)}>
            Lascia com’è
          </Azione>
        </div>
      )}
    </div>
  )
}
