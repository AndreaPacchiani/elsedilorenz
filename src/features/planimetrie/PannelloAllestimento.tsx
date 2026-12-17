import { Check, ChevronLeft, ClipboardList, Eye, EyeOff, Hash, Lock, LockOpen, Pencil, Plus, SearchX, Trash2, TriangleAlert, X } from 'lucide-react'
import { createContext, useContext, useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { conMouse } from '../../lib/mouse'
import { CampoRicerca } from '../../components/ui/CampoRicerca'
import { Chips } from '../../components/ui/Chips'
import { PannelloLaterale } from './Laterale'
import { Pulsante } from '../../components/ui/Pulsante'
import { useOnline } from '../../lib/online'
import { messaggioErrore } from '../inventario/azioni'
import { conteggio, descrizioneArticolo, normalizza, testoRicerca, useElencoInventario, type ArticoloConPezzi } from '../inventario/dati'
import { materialeModificabile, useSalvaMateriale, type LavoroCompleto } from '../lavori/dati'
import { livello as livelloDisponibilita, useDisponibilita } from '../lavori/disponibilita'
import { subnoleggiatiPerArticolo } from '../subnoleggi/dati'
import {
  appesiA,
  avvisiTorre,
  cambiaVoce,
  contaVoci,
  dettaglioStruttura,
  indovinaSimbolo,
  materiale,
  nuovaVoce,
  pezzoDaNome,
  problemiGiunti,
  quantitaVoce,
  radiceNome,
  rinumera,
  sezioneDaNome,
  testoAltezze,
  testoMisure,
  testoTorre,
  torreSola,
  usiVoce,
  vociOrdinate,
  type ContoVoce,
} from './allestimento'
import { scontriDi } from './americane/scontri'
import { rimontaTipo, togliTipo } from './montaggio'
import { Azione, CampoNumero, CampoTesto } from './Campi'
import { COLORI, FAMIGLIE, ORDINE_FAMIGLIE, SIMBOLI, SOSTEGNI, campataPredefinita, formatta, type ArticoloRif, type Documento, type Famiglia, type Pezzo, type Simbolo, type Struttura, type Voce } from './modello'
import { NuovaStruttura, Subnoleggia } from './NuovaStruttura'
import { leggiStatoNuova, salvaStatoNuova, type StatoNuova } from './scorte'
import { PezziSerie, ScegliSerie } from './CatalogoTipo'
import { soloCatalogo } from './americane/catalogo'
import { useRicordaCollegamenti } from './americane/dati'
import { collega, conProprio, serieIntera } from './americane/tipo'
import { IconaVoce } from './Simboli'
import { Segmenti } from './Segmenti'

/**
 * Pannello «Allestimento» della colonna dell'editor (in alto le schede
 * Strutture | Legenda | Materiale):
 *  - tipi di una famiglia (luci, audio…): si sceglie cosa mettere sulla pianta,
 *    o il tipo nuovo di un apparecchio già messo (es. da sub a line array);
 *  - strutture: i ring e le americane sulla pianta (seleziona, nascondi,
 *    blocca) e i tipi da disegnare (americane) o da mettere (torri, motori);
 *  - modifica di un tipo: nome, sigla, simbolo, colore, articolo del
 *    magazzino, misure (americane: pezzi diritti e curvi, cubi e angoli,
 *    campata; torri: pezzi e base; motori: accessori);
 *  - legenda: tutti i tipi con quanti ne sono stati messi;
 *  - materiale: cosa serve dal magazzino e «Carica nel lavoro».
 */

export type VistaPannello =
  | { tipo: 'tipi'; famiglia: Famiglia; /** tipo dell'elemento selezionato, che si sta cambiando */ attuale?: string }
  | { tipo: 'legenda' }
  | { tipo: 'materiale' }
  | { tipo: 'strutture' }
  | { tipo: 'nuova' }
  | { tipo: 'voce'; id: string }

type Props = {
  iniziale: VistaPannello
  /** dice quale pagina si vede (accende il pulsante giusto nella barra in basso) */
  inVista: (v: VistaPannello) => void
  doc: Documento
  modificabile: boolean
  lavoro: LavoroCompleto | null
  applica: (d: Documento) => boolean
  /** sceglie il tipo da mettere sulla pianta (o, con «attuale», quello nuovo dell'apparecchio selezionato) */
  usa: (voce: Voce, doc: Documento) => void
  /** seleziona un elemento sulla pianta (dall'elenco delle strutture) */
  seleziona: (id: string) => void
  /** struttura pronta da «Nuova struttura» (centrata in 0,0): si tocca la pianta per metterla */
  mettiStruttura: (s: Struttura, d: Documento) => void
  chiudi: () => void
}

type Bozza = { voce: Voce; nuova: boolean; ritorno: VistaPannello | null }
type ScopoBase = 'articolo' | 'pezzo' | 'angolo' | 'cubo' | 'base' | 'accessorio'
/** «catalogo:…» = l'articolo che corrisponde a quel pezzo del catalogo */
type Scopo = ScopoBase | `catalogo:${string}`

const TITOLI_SCOPO: Record<ScopoBase, string> = {
  articolo: 'Articolo del magazzino',
  pezzo: 'Pezzo di americana',
  angolo: 'Angolo a 2 vie',
  cubo: 'Cubo (box corner)',
  base: 'Base della torre (croce o peso)',
  accessorio: 'Accessorio',
}


function Sigla({ voce, grande = false }: { voce: Pick<Voce, 'sigla' | 'colore'>; grande?: boolean }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-md font-bold text-white tabular-nums ${grande ? 'min-w-10 px-2 py-1 text-base' : 'min-w-8 px-1.5 py-0.5 text-nota'}`} style={{ background: voce.colore }}>
      {voce.sigla}
    </span>
  )
}

/** true sotto le schede Strutture | Legenda | Materiale: il titolo lo dice già la scheda */
const SottoSchede = createContext(false)

function Titolo({ children, indietro }: { children: ReactNode; indietro?: () => void }) {
  if (useContext(SottoSchede) && !indietro) return null
  return (
    <div className="mb-2 flex items-center gap-1">
      {indietro && (
        <button type="button" onClick={indietro} aria-label="Indietro" className="-ml-2 flex size-10 items-center justify-center rounded-full text-primario active:bg-superficie-2">
          <ChevronLeft className="size-6" />
        </button>
      )}
      <h2 className="min-w-0 flex-1 truncate text-xl font-bold">{children}</h2>
    </div>
  )
}

export function PannelloAllestimento({ iniziale, inVista, doc, modificabile, lavoro, applica, usa, seleziona, mettiStruttura, chiudi }: Props) {
  const [vista, setVista] = useState<VistaPannello>(iniziale)
  const [statoNuova, setStatoNuovaGrezzo] = useState<StatoNuova>(leggiStatoNuova)
  const setStatoNuova = (s: StatoNuova) => {
    setStatoNuovaGrezzo(s)
    salvaStatoNuova(s)
  }
  const [bozza, setBozza] = useState<Bozza | null>(() => {
    if (iniziale.tipo !== 'voce') return null
    const v = doc.voci.find((x) => x.id === iniziale.id)
    return v ? { voce: v, nuova: false, ritorno: null } : null
  })
  const [scopo, setScopo] = useState<Scopo | null>(null)
  const ricorda = useRicordaCollegamenti()

  // aperto di nuovo da fuori (es. «Tipo L3» dall'elemento scelto mentre è già aperto): si va lì
  const [richiesta, setRichiesta] = useState(iniziale)
  if (richiesta !== iniziale) {
    setRichiesta(iniziale)
    setVista(iniziale)
    setScopo(null)
    const v = iniziale.tipo === 'voce' ? doc.voci.find((x) => x.id === iniziale.id) : null
    setBozza(v ? { voce: v, nuova: false, ritorno: null } : null)
  }

  useEffect(() => inVista(vista), [inVista, vista])

  const modifica = (voce: Voce, ritorno: VistaPannello | null) => setBozza({ voce, nuova: false, ritorno })
  const crea = (famiglia: Famiglia, ritorno: VistaPannello | null) => setBozza({ voce: nuovaVoce(doc, famiglia), nuova: true, ritorno })

  return (
    <PannelloLaterale chiave="allestimento" etichetta="Allestimento" chiudi={chiudi} modale>
      {(esci) => {
        // sul tipo da modificare ci si torna; senza un posto dove tornare si chiude
        const torna = () => {
          if (bozza?.ritorno) {
            setVista(bozza.ritorno)
            setBozza(null)
          } else esci()
        }
        if (bozza && scopo) {
          return (
            <SceltaArticolo
              famiglia={scopo === 'articolo' ? bozza.voce.famiglia : 'struttura'}
              titolo={daCatalogo(scopo) ? (bozza.voce.serie && serieIntera(bozza.voce.serie).pezzi.find((p) => p.id === daCatalogo(scopo))?.nome) || 'Pezzo del catalogo' : TITOLI_SCOPO[scopo as ScopoBase]}
              indietro={() => setScopo(null)}
              scegli={(a, tutti) => {
                const voce = conArticolo(bozza.voce, a, scopo, tutti)
                const altri = voce.pezzi.length - bozza.voce.pezzi.length - 1
                if (scopo === 'pezzo' && !bozza.voce.pezzi.length && !voce.serie && sezioneDaNome(a.nome) === null) toast.info('Dal nome non si capisce quanto è larga la sezione: controllala qui sotto')
                if (scopo === 'pezzo' && voce.serie) {
                  const p = pezzoDaNome(a.nome)
                  if (!p) toast.warning('Dal nome non si capisce quanto è lungo: l’ho contato 1 m. Scrivi la misura nel nome dell’articolo e riprova')
                } else if (scopo === 'pezzo' && altri > 0) toast.success(`Aggiunti anche gli altri ${altri} pezzi della stessa americana: togli quelli che non vuoi`)
                setBozza({ ...bozza, voce })
                setScopo(null)
              }}
            />
          )
        }
        if (bozza) {
          return (
            <EditorVoce
              key={bozza.voce.id}
              bozza={bozza}
              doc={doc}
              cambia={(voce) => setBozza({ ...bozza, voce })}
              scegliArticolo={setScopo}
              indietro={torna}
              salva={(voce) => {
                // più grossa potrebbe passare dentro le altre: allora il tipo resta aperto
                if (!bozza.nuova && !applica(rimontaTipo(doc, cambiaVoce(doc, voce), voce.id))) return
                ricorda(voce).catch((e) => toast.warning(`Il tipo è salvato in questa planimetria, ma i collegamenti col magazzino non sono stati ricordati per le altre: ${messaggioErrore(e)}`))
                if (bozza.nuova) {
                  const d = { ...doc, voci: [...doc.voci, voce] }
                  applica(d)
                  if (bozza.ritorno?.tipo === 'tipi') {
                    usa(voce, d)
                    esci()
                    return
                  }
                }
                torna()
              }}
              elimina={() => {
                const n = usiVoce(doc, bozza.voce.id)
                if (!window.confirm(n ? `Eliminare il tipo ${bozza.voce.sigla} e i ${n} elementi sulla pianta?` : `Eliminare il tipo ${bozza.voce.sigla}?`)) return
                applica(togliTipo(doc, bozza.voce.id))
                torna()
              }}
            />
          )
        }
        if (vista.tipo === 'tipi') {
          return (
            <ElencoTipi
              famiglia={vista.famiglia}
              attuale={vista.attuale}
              doc={doc}
              modificabile={modificabile}
              usa={(v) => {
                usa(v, doc)
                esci()
              }}
              modifica={(v) => modifica(v, vista)}
              crea={() => crea(vista.famiglia, vista)}
            />
          )
        }
        if (vista.tipo === 'nuova') {
          return (
            <NuovaStruttura
              doc={doc}
              lavoro={lavoro}
              stato={statoNuova}
              setStato={setStatoNuova}
              creaAmericana={() => setBozza({ voce: nuovaVoce(doc, 'struttura', 'americana'), nuova: true, ritorno: vista })}
              modificaVoce={(v) => modifica(v, vista)}
              metti={(s, d) => {
                mettiStruttura(s, d)
                esci()
              }}
            />
          )
        }
        const schede = (scheda: 'strutture' | 'legenda' | 'materiale', corpo: ReactNode) => (
          <>
            <div className="px-4 pt-3 pb-1">
              <Segmenti
                etichetta="Allestimento"
                opzioni={[
                  { valore: 'strutture', etichetta: 'Strutture' },
                  { valore: 'legenda', etichetta: 'Legenda' },
                  { valore: 'materiale', etichetta: 'Materiale' },
                ]}
                valore={scheda}
                cambia={(t) => setVista({ tipo: t })}
              />
            </div>
            <SottoSchede.Provider value>{corpo}</SottoSchede.Provider>
          </>
        )
        if (vista.tipo === 'strutture') {
          return schede(
            'strutture',
            <ElencoStrutture
              doc={doc}
              modificabile={modificabile}
              nuova={() => setVista({ tipo: 'nuova' })}
              applica={applica}
              seleziona={(id) => {
                seleziona(id)
                esci()
              }}
              usa={(v) => {
                usa(v, doc)
                esci()
              }}
              modifica={(v) => modifica(v, vista)}
              crea={() => setBozza({ voce: nuovaVoce(doc, 'struttura'), nuova: true, ritorno: { tipo: 'tipi', famiglia: 'struttura' } })}
            />,
          )
        }
        if (vista.tipo === 'materiale') {
          return schede('materiale', <ListaMateriale doc={doc} lavoro={lavoro} modificabile={modificabile} modifica={(v) => modifica(v, vista)} />)
        }
        return schede(
          'legenda',
          <Legenda
            doc={doc}
            modificabile={modificabile}
            modifica={(v) => modifica(v, vista)}
            crea={(f) => crea(f, vista)}
            rinumera={() => {
              applica(rinumera(doc))
              toast.success('Apparecchi rinumerati da sinistra a destra, dall’alto in basso')
            }}
          />,
        )
      }}
    </PannelloLaterale>
  )
}

const daCatalogo = (s: Scopo) => (s.startsWith('catalogo:') ? s.slice(9) : null)

/** Articolo scelto dal magazzino: dove va dipende da cosa si stava scegliendo */
function conArticolo(v: Voce, a: ArticoloConPezzi, scopo: Scopo, tutti: ArticoloConPezzi[]): Voce {
  const rif = (x: ArticoloConPezzi): ArticoloRif => ({ id: x.id, nome: x.nome, codice: x.codice_interno })
  const pezzoCatalogo = daCatalogo(scopo)
  if (pezzoCatalogo) return collega(v, pezzoCatalogo, rif(a))
  if (scopo === 'pezzo' && v.serie) return conProprio(v, rif(a), pezzoDaNome(a.nome) ?? { lunghezza: 1, raggio: 0 })
  if (scopo === 'angolo') return { ...v, angolo: rif(a) }
  if (scopo === 'cubo') return { ...v, cubo: rif(a) }
  if (scopo === 'base') return { ...v, base: rif(a) }
  if (scopo === 'accessorio') return v.accessori.some((x) => x.articolo.id === a.id) ? v : { ...v, accessori: [...v.accessori, { articolo: rif(a), quantita: 1 }] }
  if (scopo === 'pezzo') {
    if (v.pezzi.some((p) => p.articolo.id === a.id)) return v
    const misura = pezzoDaNome(a.nome) ?? { lunghezza: 1, raggio: 0 }
    const pezzi: Pezzo[] = [...v.pezzi, { articolo: rif(a), ...misura }]
    const radice = radiceNome(a.nome)
    if (v.pezzi.length > 0 || misura.raggio > 0) return { ...v, pezzi: ordinaPezzi(pezzi) }
    // primo pezzo diritto: si aggiungono gli altri diritti della stessa americana (3 m, 2 m, 1 m…),
    // il nome e la sezione vengono dall'articolo se non sono stati scritti a mano
    const chiave = normalizza(radice)
    for (const b of tutti) {
      const p = pezzoDaNome(b.nome)
      if (b.id !== a.id && p && p.raggio === 0 && chiave && normalizza(radiceNome(b.nome)) === chiave) pezzi.push({ articolo: rif(b), ...p })
    }
    const sezione = sezioneDaNome(a.nome)
    const nomeLibero = v.simbolo === 'americana' && (!v.nome || v.nome === SIMBOLI.americana.nome)
    return {
      ...v,
      pezzi: ordinaPezzi(pezzi),
      nome: nomeLibero && radice ? radice : v.nome,
      ...(sezione ? { larghezza: sezione, profondita: sezione, alto: sezione } : {}),
    }
  }
  const art = rif(a)
  // il nome segue l'articolo se non è stato scritto a mano
  const nomeLibero = !v.nome || v.nome === SIMBOLI[v.simbolo].nome || v.nome === v.articolo?.nome
  // il simbolo segue l'articolo; se il nuovo non dice cos'è e il simbolo di prima
  // veniva dall'articolo di prima (es. da «Subwoofer» a «HDL 20-A»), non resta
  // quello vecchio: si torna al simbolo base della famiglia, da cambiare a mano
  // (una torre elevatrice o un motore restano quello che sono: il simbolo lo sceglie chi crea il tipo)
  const fisso = v.famiglia === 'struttura'
  const indovinato = fisso ? null : indovinaSimbolo([a.nome, a.marca, a.modello, a.categoria?.nome].filter(Boolean).join(' '), v.famiglia)
  const daArticolo = !fisso && !!v.articolo && indovinaSimbolo(v.articolo.nome, v.famiglia) === v.simbolo
  const simbolo = indovinato ?? (daArticolo ? FAMIGLIE[v.famiglia].simboli[0] : null)
  const misure = simbolo && simbolo !== v.simbolo ? { simbolo, larghezza: SIMBOLI[simbolo].larghezza, profondita: SIMBOLI[simbolo].profondita, alto: SIMBOLI[simbolo].alto } : {}
  // un nome scritto a mano che parla del tipo vecchio («Subwoofer 18"») non resta su un line array
  const nomeVecchio = !!simbolo && simbolo !== v.simbolo && indovinaSimbolo(v.nome, v.famiglia) === v.simbolo
  return { ...v, ...misure, articolo: art, nome: nomeLibero || nomeVecchio ? a.nome : v.nome }
}

const ordinaPezzi = (p: Pezzo[]) => [...p].sort((x, y) => x.raggio - y.raggio || y.lunghezza - x.lunghezza)

const fmtM = (n: number) => `${formatta(n)} m`

/** Cosa c'è dentro un tipo, in breve (legenda e elenchi) */
function descrizioneVoce(v: Voce): string {
  if (v.simbolo === 'americana') {
    if (!v.pezzi.length) return 'Pezzi del magazzino da scegliere'
    const giunto = v.giunto === 'angolo' && v.angolo ? 'angoli a 2 vie' : v.cubo ? 'cubi' : v.angolo ? 'angoli a 2 vie' : 'giunti da scegliere'
    return `${v.pezzi.map((p) => (p.raggio ? `${fmtM(p.lunghezza)} R ${formatta(p.raggio)}` : fmtM(p.lunghezza))).join(' · ')} · ${giunto}`
  }
  if (v.simbolo === 'torre') return [v.pezzi.length ? v.pezzi.map((p) => fmtM(p.lunghezza)).join(' · ') : 'pezzi dell’americana', v.base ? 'base' : 'base da scegliere'].join(' · ')
  return v.articolo?.nome ?? 'Articolo del magazzino da scegliere'
}

// ---------------------------------------------------------------------
// Tipi di una famiglia
// ---------------------------------------------------------------------

function RigheTipi({ voci, conti, attuale, modificabile, usa, modifica }: { voci: Voce[]; conti: Map<string, ContoVoce>; attuale?: string; modificabile: boolean; usa: (v: Voce) => void; modifica: (v: Voce) => void }) {
  return (
    <ul className="lista-ios mb-3 overflow-hidden rounded-2xl bg-superficie-2">
      {voci.map((v) => {
        const c = conti.get(v.id)
        return (
          <li key={v.id} className="flex items-center">
            <button type="button" onClick={() => usa(v)} aria-current={v.id === attuale || undefined} className="flex min-h-15 min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left active:bg-testo/10">
              <IconaVoce voce={v} dim={32} />
              <Sigla voce={v} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{v.nome}</span>
                <span className="block truncate text-nota text-testo-tenue">
                  {v.famiglia === 'struttura' && SOSTEGNI.has(v.simbolo) ? `${SIMBOLI[v.simbolo].nome} · ` : ''}
                  {c && c.elementi > 0 ? `${quantitaVoce(v, c.quantita)} sulla pianta` : 'Non ancora usato'}
                  {c?.senzaArticolo ? ' · articolo da scegliere' : ''}
                </span>
              </span>
              {v.id === attuale && <Check className="size-5 shrink-0 text-primario" aria-label="Tipo attuale" />}
            </button>
            {modificabile && (
              <button type="button" onClick={() => modifica(v)} aria-label={`Modifica ${v.sigla}`} className="mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-primario active:bg-testo/10">
                <Pencil className="size-5" />
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function ElencoTipi({ famiglia, attuale, doc, modificabile, usa, modifica, crea }: { famiglia: Famiglia; attuale?: string; doc: Documento; modificabile: boolean; usa: (v: Voce) => void; modifica: (v: Voce) => void; crea: () => void }) {
  const conti = new Map(contaVoci(doc).map((c) => [c.voce.id, c]))
  // cambiando il tipo di una struttura si sceglie tra le americane
  const soloAmericane = famiglia === 'struttura' && !!attuale && doc.voci.find((v) => v.id === attuale)?.simbolo === 'americana'
  // e quello di una torre in piedi da sola tra le torri
  const soloTorri = famiglia === 'struttura' && !!attuale && !soloAmericane
  const voci = vociOrdinate(doc.voci.filter((v) => v.famiglia === famiglia && (!soloAmericane || v.simbolo === 'americana') && (!soloTorri || v.simbolo === 'torre')))
  const f = FAMIGLIE[famiglia]
  return (
    <div className="px-4 pt-3 pb-4">
      <Titolo>{attuale ? 'Cambia tipo' : f.nome}</Titolo>
      <p className="mb-3 text-[14px] text-testo-tenue">
        {soloAmericane
          ? conMouse('Tocca l’americana nuova della struttura selezionata: forma, sostegni e appesi restano, cambiano i pezzi contati.')
          : soloTorri
            ? conMouse('Tocca il tipo nuovo della torre selezionata: resta dov’è, con i pezzi e la base del tipo nuovo.')
            : attuale
            ? conMouse('Tocca il tipo nuovo dell’apparecchio selezionato: prende simbolo, misure e numero di quel tipo.')
            : famiglia === 'struttura'
              ? conMouse('Un’americana si disegna toccando gli angoli, come i muri; torri, torri elevatrici e motori si mettono toccando una struttura; una torre in americana sta anche in piedi da sola, toccando un punto libero. I pezzi del magazzino si contano da soli.')
              : 'Scegli il tipo da mettere sulla pianta, o creane uno nuovo. Ogni tipo ha sigla, simbolo e colore suoi nella legenda.'}
      </p>
      {voci.length > 0 && <RigheTipi voci={voci} conti={conti} attuale={attuale} modificabile={modificabile} usa={usa} modifica={modifica} />}
      {modificabile && !soloTorri && (
        <Pulsante pieno icona={<Plus className="size-5" />} onClick={crea}>
          {famiglia === 'struttura' ? 'Nuovo tipo (americana, torre, motore…)' : `Nuovo tipo (${f.nome.toLowerCase()})`}
        </Pulsante>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------
// Strutture sulla pianta
// ---------------------------------------------------------------------

function ElencoStrutture({
  doc,
  modificabile,
  nuova,
  applica,
  seleziona,
  usa,
  modifica,
  crea,
}: {
  doc: Documento
  modificabile: boolean
  nuova: () => void
  applica: (d: Documento) => void
  seleziona: (id: string) => void
  usa: (v: Voce) => void
  modifica: (v: Voce) => void
  crea: () => void
}) {
  const strutture = doc.elementi.filter((e): e is Struttura => e.tipo === 'struttura')
  const conti = new Map(contaVoci(doc).map((c) => [c.voce.id, c]))
  const tipi = vociOrdinate(doc.voci.filter((v) => v.famiglia === 'struttura'))
  const americane = tipi.filter((v) => v.simbolo === 'americana')
  const sostegni = tipi.filter((v) => v.simbolo !== 'americana')
  const scontri = new Set(strutture.filter((s) => scontriDi(doc, s.id).length).map((s) => s.id))
  const sole = doc.elementi.filter((e) => e.tipo === 'apparecchio').flatMap((e) => {
    const voce = doc.voci.find((v) => v.id === e.voce)
    return voce?.simbolo === 'torre' ? [{ e, voce, t: torreSola(e, voce) }] : []
  })
  const cambia = (s: Struttura) => applica({ ...doc, elementi: doc.elementi.map((e) => (e.id === s.id ? s : e)) })
  return (
    <div className="px-4 pt-3 pb-4">
      <Titolo>Strutture</Titolo>
      {modificabile && (
        <div className="mb-3">
          <Pulsante pieno icona={<Plus className="size-5" />} onClick={nuova}>
            Nuova struttura (ring, portale, ground…)
          </Pulsante>
          <p className="mt-1 ml-1 text-nota text-testo-tenue">Scrivi le misure: i pezzi da 3, 2 e 1 m li conta l’app.</p>
        </div>
      )}
      {strutture.length === 0 ? (
        <p className="mb-3 text-[14px] text-testo-tenue">{conMouse('Nessuna struttura sulla pianta. Crea un ring o un portale dalle misure, oppure disegna un’americana toccando gli angoli; poi metti torri o motori toccandola.')}</p>
      ) : (
        <ul className="lista-ios mb-4 overflow-hidden rounded-2xl bg-superficie-2" aria-label="Strutture sulla pianta">
          {strutture.map((s) => {
            const voce = doc.voci.find((v) => v.id === s.voce)
            const d = dettaglioStruttura(s, doc.voci)
            const appesi = appesiA(doc, s).length
            const sost = d.sostegni.map((x) => `${x.numeri.length} ${x.voce.sigla}`).join(', ')
            return (
              <li key={s.id} className="flex items-center">
                <button type="button" onClick={() => seleziona(s.id)} className={`flex min-h-15 min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left active:bg-testo/10 ${s.nascosta ? 'opacity-55' : ''}`}>
                  {voce ? <IconaVoce voce={voce} dim={30} /> : <span className="size-[30px]" />}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-medium">
                      <span className="truncate">{s.nome}</span>
                      {voce && <Sigla voce={voce} />}
                      {scontri.has(s.id) ? (
                        <TriangleAlert className="size-4 shrink-0 text-guasto" aria-label="Passa dentro un’altra americana" />
                      ) : (
                        d.avvisi.length > 0 && <TriangleAlert className="size-4 shrink-0 text-fuori" aria-label="Da verificare" />
                      )}
                    </span>
                    <span className="block truncate text-nota text-testo-tenue tabular-nums">
                      {testoMisure(d)} · {testoAltezze(d.altezze)} · {sost || 'senza sostegni'}
                      {appesi ? ` · ${appesi} ${appesi === 1 ? 'appeso' : 'appesi'}` : ''}
                    </span>
                  </span>
                </button>
                {modificabile && (
                  <>
                    <button type="button" onClick={() => cambia({ ...s, nascosta: !s.nascosta })} aria-pressed={s.nascosta} aria-label={s.nascosta ? `Mostra ${s.nome}` : `Nascondi ${s.nome}`} className="flex size-11 shrink-0 items-center justify-center rounded-full text-primario active:bg-testo/10">
                      {s.nascosta ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                    </button>
                    <button type="button" onClick={() => cambia({ ...s, bloccata: !s.bloccata })} aria-pressed={s.bloccata} aria-label={s.bloccata ? `Sblocca ${s.nome}` : `Blocca ${s.nome}`} className="mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-primario active:bg-testo/10">
                      {s.bloccata ? <Lock className="size-5" /> : <LockOpen className="size-5 opacity-50" />}
                    </button>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {sole.length > 0 && (
        <>
          <p className="mb-1 px-1 text-[13px] font-semibold text-testo-tenue uppercase">Torri in piedi da sole</p>
          <ul className="lista-ios mb-4 overflow-hidden rounded-2xl bg-superficie-2" aria-label="Torri in piedi da sole">
            {sole.map(({ e, voce, t }) => (
              <li key={e.id}>
                <button type="button" onClick={() => seleziona(e.id)} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left active:bg-testo/10">
                  <IconaVoce voce={voce} dim={30} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-medium">
                      <span className="truncate">
                        {voce.sigla}.{e.numero} {e.etichetta || voce.nome}
                      </span>
                      {avvisiTorre(t, voce, null).length > 0 && <TriangleAlert className="size-4 shrink-0 text-fuori" aria-label="Da verificare" />}
                    </span>
                    <span className="block truncate text-nota text-testo-tenue tabular-nums">{testoTorre(t, voce) || 'Pezzi da scegliere nel tipo'}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {modificabile && americane.length > 0 && (
        <>
          <p className="mb-1 px-1 text-[13px] font-semibold text-testo-tenue uppercase">Disegna un’americana</p>
          <RigheTipi voci={americane} conti={conti} modificabile={modificabile} usa={usa} modifica={modifica} />
        </>
      )}
      {modificabile && sostegni.length > 0 && (
        <>
          <p className="mb-1 px-1 text-[13px] font-semibold text-testo-tenue uppercase">Metti torri e motori</p>
          <RigheTipi voci={sostegni} conti={conti} modificabile={modificabile} usa={usa} modifica={modifica} />
        </>
      )}
      {modificabile && (
        <Pulsante pieno icona={<Plus className="size-5" />} onClick={crea}>
          Nuovo tipo (americana, torre, motore…)
        </Pulsante>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------
// Modifica di un tipo
// ---------------------------------------------------------------------

function RigaArticolo({ etichetta, articolo, scegli, togli, aiuto }: { etichetta: string; articolo: ArticoloRif | null; scegli: () => void; togli?: () => void; aiuto?: string }) {
  return (
    <div className="rounded-xl bg-superficie-2 p-3">
      <p className="text-nota font-medium text-testo-tenue">{etichetta}</p>
      <div className="mt-1 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          {articolo ? (
            <>
              <p className="truncate font-medium">{articolo.nome}</p>
              <p className="text-nota text-testo-tenue">{articolo.codice}</p>
            </>
          ) : (
            <p className="text-[14px] text-testo-tenue">{aiuto ?? 'Nessuno'}</p>
          )}
        </div>
        <Azione icona={<ClipboardList className="size-4" />} onClick={scegli}>
          {articolo ? 'Cambia' : 'Scegli'}
        </Azione>
        {articolo && togli && (
          <button type="button" onClick={togli} aria-label={`Togli ${etichetta.toLowerCase()}`} className="flex size-10 shrink-0 items-center justify-center rounded-full text-testo-tenue active:bg-testo/10">
            <X className="size-4" />
          </button>
        )}
      </div>
    </div>
  )
}

function EditorVoce({
  bozza,
  doc,
  cambia,
  scegliArticolo,
  indietro,
  salva,
  elimina,
}: {
  bozza: Bozza
  doc: Documento
  cambia: (v: Voce) => void
  scegliArticolo: (s: Scopo) => void
  indietro: () => void
  salva: (v: Voce) => void
  elimina: () => void
}) {
  const v = bozza.voce
  const f = FAMIGLIE[v.famiglia]
  const struttura = v.famiglia === 'struttura'
  const info = SIMBOLI[v.simbolo]
  // americane e pezzi d'americana non hanno un articolo solo; torri elevatrici e motori sì
  const conArticolo = v.simbolo !== 'americana' && v.simbolo !== 'torre'
  // un tipo già sulla pianta non passa da americana a sostegno (o viceversa)
  const usato = !bozza.nuova && usiVoce(doc, v.id) > 0
  // e se ci sono torri in piedi da sole resta una torre
  const inPiedi = struttura && doc.elementi.some((e) => e.tipo === 'apparecchio' && e.voce === v.id)
  const compatibile = (s: Simbolo) => !usato || (inPiedi ? s === v.simbolo : (s === 'americana') === (v.simbolo === 'americana'))
  const simbolo = (s: Simbolo) => {
    const d = SIMBOLI[s]
    const nome = !v.nome || v.nome === info.nome ? d.nome : v.nome
    return { ...v, simbolo: s, nome, larghezza: d.larghezza, profondita: d.profondita, alto: d.alto, ...(s === 'americana' ? { campata: campataPredefinita(d.larghezza) } : {}) }
  }

  function conferma() {
    const nome = v.nome.trim()
    const sigla = v.sigla.trim().toUpperCase()
    if (!nome) return toast.error('Scrivi il nome del tipo')
    if (!sigla) return toast.error('Scrivi la sigla (es. L1)')
    if (doc.voci.some((x) => x.id !== v.id && x.sigla.toUpperCase() === sigla)) return toast.error(`La sigla ${sigla} è già usata da un altro tipo`)
    salva({ ...v, nome, sigla })
  }

  return (
    <div className="px-4 pt-3 pb-4">
      <Titolo indietro={indietro}>{bozza.nuova ? 'Nuovo tipo' : `Tipo ${v.sigla}`}</Titolo>
      <div className="mb-3 flex items-center gap-3 rounded-2xl bg-superficie-2 p-3">
        <IconaVoce voce={v} dim={48} />
        <Sigla voce={v} grande />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{v.nome || '—'}</p>
          <p className="text-nota text-testo-tenue">
            {f.nome} · {info.nome}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {conArticolo && (
          <RigaArticolo
            etichetta="Articolo del magazzino"
            articolo={v.articolo}
            aiuto="Da scegliere: senza articolo non entra nella lista del materiale"
            scegli={() => scegliArticolo('articolo')}
            togli={() => cambia({ ...v, articolo: null })}
          />
        )}
        <div className="grid grid-cols-[1fr_6rem] gap-2">
          <CampoTesto etichetta="Nome nella legenda" valore={v.nome} cambia={(t) => cambia({ ...v, nome: t })} />
          <CampoTesto etichetta="Sigla" valore={v.sigla} max={6} cambia={(t) => cambia({ ...v, sigla: t.toUpperCase() })} />
        </div>

        <div>
          <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">{struttura ? 'Cos’è' : 'Simbolo'}</p>
          <div className="grid grid-cols-3 gap-1.5 @md:grid-cols-4 @2xl:grid-cols-6">
            {f.simboli.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={v.simbolo === s}
                disabled={!compatibile(s)}
                onClick={() => cambia(simbolo(s))}
                className={`flex flex-col items-center gap-1 rounded-xl p-2 text-center text-mini leading-tight font-medium disabled:opacity-35 ${v.simbolo === s ? 'bg-primario/15 ring-2 ring-primario' : 'bg-superficie-2 active:bg-testo/10'}`}
              >
                <IconaVoce voce={{ ...v, simbolo: s, larghezza: SIMBOLI[s].larghezza, profondita: SIMBOLI[s].profondita }} dim={30} />
                {SIMBOLI[s].nome}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">Colore</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colore">
            {COLORI.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={v.colore === c}
                aria-label={`Colore ${c}`}
                onClick={() => cambia({ ...v, colore: c })}
                className={`flex size-9 items-center justify-center rounded-full ${v.colore === c ? 'ring-2 ring-testo ring-offset-2 ring-offset-superficie' : ''}`}
                style={{ background: c }}
              >
                {v.colore === c && <Check className="size-4 text-white" />}
              </button>
            ))}
          </div>
        </div>

        {struttura ? (
          <CampiStruttura v={v} cambia={cambia} scegliArticolo={scegliArticolo} />
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <CampoNumero etichetta={v.simbolo === 'ledwall' ? 'Modulo largo' : 'Larghezza'} unita="m" valore={v.larghezza} min={0.02} max={50} cambia={(n) => cambia({ ...v, larghezza: n })} />
            <CampoNumero etichetta="Profondità" unita="m" valore={v.profondita} min={0.02} max={50} cambia={(n) => cambia({ ...v, profondita: n })} />
            <CampoNumero etichetta={v.simbolo === 'ledwall' ? 'Modulo alto' : 'Altezza'} unita="m" valore={v.alto} min={0.02} max={50} cambia={(n) => cambia({ ...v, alto: n })} />
          </div>
        )}
        {!struttura && v.simbolo === 'ledwall' && <p className="text-nota text-testo-tenue">L’articolo è il modulo: sulla pianta scegli quanti moduli in larghezza e in altezza e l’app li conta.</p>}
        {!struttura && v.simbolo === 'line-array' && <p className="text-nota text-testo-tenue">Ogni simbolo è un cluster: sulla pianta scegli quante casse ha.</p>}
      </div>

      <div className="mt-4 flex gap-2">
        {!bozza.nuova && (
          <Pulsante variante="pericolo" className="shrink-0" icona={<Trash2 className="size-5" />} onClick={elimina}>
            Elimina
          </Pulsante>
        )}
        <Pulsante className="flex-1" onClick={conferma}>
          {bozza.nuova && bozza.ritorno?.tipo === 'tipi' ? (bozza.ritorno.attuale ? 'Salva e usalo per l’apparecchio' : 'Salva e metti sulla pianta') : 'Salva'}
        </Pulsante>
      </div>
    </div>
  )
}

/** Pezzi del magazzino di un'americana (diritti e curvi) o di una torre (verticali) */
function ElencoPezzi({ v, cambia, aggiungi, titolo, aiuto, curvi }: { v: Voce; cambia: (v: Voce) => void; aggiungi: () => void; titolo: string; aiuto: string; curvi: boolean }) {
  const metti = (i: number, p: Partial<Pezzo>) => cambia({ ...v, pezzi: ordinaPezzi(v.pezzi.map((q, j) => (j === i ? { ...q, ...p } : q))) })
  return (
    <div className="rounded-xl bg-superficie-2 p-3">
      <p className="text-nota font-medium text-testo-tenue">{titolo}</p>
      {v.pezzi.length === 0 && <p className="mt-1 text-[14px] text-testo-tenue">{aiuto}</p>}
      <ul className="mt-1 divide-y divide-bordo">
        {v.pezzi.map((p, i) => (
          <li key={p.articolo.id} className="py-2">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{p.articolo.nome}</p>
                <p className="text-nota text-testo-tenue">
                  {p.articolo.codice}
                  {p.raggio > 0 ? ` · curvo, raggio ${fmtM(p.raggio)}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => cambia({ ...v, pezzi: v.pezzi.filter((_, j) => j !== i) })} aria-label={`Togli ${p.articolo.nome}`} className="flex size-10 shrink-0 items-center justify-center rounded-full text-testo-tenue active:bg-testo/10">
                <X className="size-4" />
              </button>
            </div>
            <div className={`mt-1 grid gap-2 ${curvi ? 'grid-cols-2' : 'grid-cols-[8rem]'}`}>
              <CampoNumero etichetta={p.raggio > 0 ? 'Lunghezza sull’asse' : 'Lunghezza'} unita="m" valore={p.lunghezza} min={0.1} max={50} cambia={(n) => metti(i, { lunghezza: n })} />
              {curvi && <CampoNumero etichetta="Raggio (0 = diritto)" unita="m" valore={p.raggio} min={0} max={200} cambia={(n) => metti(i, { raggio: n })} />}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-2">
        <Azione icona={<Plus className="size-4" />} onClick={aggiungi}>
          Aggiungi pezzo
        </Azione>
      </div>
    </div>
  )
}

/** Campi di un tipo di struttura: americana, torre, torre elevatrice o motore */
function CampiStruttura({ v, cambia, scegliArticolo }: { v: Voce; cambia: (v: Voce) => void; scegliArticolo: (s: Scopo) => void }) {
  if (v.simbolo === 'americana' && v.serie) {
    return (
      <>
        <PezziSerie v={v} cambia={cambia} scegli={(p) => scegliArticolo(`catalogo:${p.id}`)} aggiungi={() => scegliArticolo('pezzo')} />
        {v.serie.pezzi.some((p) => p.tipo === 'cubo') && (
          <div>
            <Chips
              etichetta="Dove vanno bene tutti e due"
              opzioni={[
                { valore: 'cubo', etichetta: 'Cubi' },
                { valore: 'angolo', etichetta: 'Angoli' },
              ]}
              valore={v.giunto}
              cambia={(g) => cambia({ ...v, giunto: g })}
            />
            <p className="mt-1 ml-1 text-nota text-testo-tenue">Prima conto i pezzi che hai collegato al magazzino. Su ogni punto puoi sempre scegliere a mano dalla scheda della struttura.</p>
          </div>
        )}
        <CampoNumero etichetta="Campata indicativa" unita="m" valore={v.campata} min={1} max={40} cambia={(n) => cambia({ ...v, campata: n })} />
        <p className="text-nota text-testo-tenue">La campata serve solo per gli avvisi sui tratti liberi troppo lunghi: non è un calcolo. Per carichi e campate valgono le tabelle del costruttore.</p>
      </>
    )
  }
  const sezione = (
    <CampoNumero etichetta="Sezione (lato del traliccio)" unita="cm" cifre={0} valore={v.larghezza * 100} min={5} max={200} cambia={(n) => cambia({ ...v, larghezza: n / 100, profondita: n / 100, alto: n / 100 })} />
  )
  if (v.simbolo === 'americana') {
    return (
      <>
        <ScegliSerie v={v} cambia={cambia} />
        {sezione}
        <ElencoPezzi
          v={v}
          cambia={cambia}
          aggiungi={() => scegliArticolo('pezzo')}
          titolo="Pezzi del magazzino"
          aiuto="Aggiungi i pezzi (3 m, 2 m, 1 m…) e, se li hai, i curvi col loro raggio: l’app calcola quanti ne servono per ogni lato."
          curvi
        />
        <div>
          <Chips
            etichetta="Dove l’americana gira"
            opzioni={[
              { valore: 'cubo', etichetta: 'Cubi' },
              { valore: 'angolo', etichetta: 'Angoli a 2 vie' },
            ]}
            valore={v.giunto}
            cambia={(g) => cambia({ ...v, giunto: g })}
          />
          <p className="mt-1 ml-1 text-nota text-testo-tenue">Dove gira l’americana: {v.giunto === 'cubo' ? 'un cubo' : 'un angolo a 2 vie'} (se c’è l’articolo). Qui l’app conosce solo il cubo e l’angolo a 90°: dove i lati girano in un altro modo segna che manca il pezzo.</p>
        </div>
        <RigaArticolo etichetta="Cubo (box corner)" articolo={v.cubo} scegli={() => scegliArticolo('cubo')} togli={() => cambia({ ...v, cubo: null })} />
        <RigaArticolo etichetta="Angolo a 2 vie" articolo={v.angolo} scegli={() => scegliArticolo('angolo')} togli={() => cambia({ ...v, angolo: null })} />
        <div className="grid grid-cols-2 gap-2">
          {v.angolo && <CampoNumero etichetta="Braccio dell’angolo" unita="m" valore={v.braccio} min={0} max={3} cambia={(n) => cambia({ ...v, braccio: n })} />}
          <CampoNumero etichetta="Campata indicativa" unita="m" valore={v.campata} min={1} max={40} cambia={(n) => cambia({ ...v, campata: n })} />
        </div>
        <p className="text-nota text-testo-tenue">La campata serve solo per gli avvisi sui tratti liberi troppo lunghi: non è un calcolo. Per carichi e campate valgono le tabelle del costruttore.</p>
      </>
    )
  }
  if (v.simbolo === 'torre') {
    return (
      <>
        {sezione}
        <ElencoPezzi v={v} cambia={cambia} aggiungi={() => scegliArticolo('pezzo')} titolo="Pezzi verticali" aiuto="I pezzi d’americana con cui si monta la torre (3 m, 2 m…). Se non ne scegli, quelle che reggono una struttura usano i pezzi diritti della sua americana." curvi={false} />
        <RigaArticolo etichetta="Base (croce o peso)" articolo={v.base} scegli={() => scegliArticolo('base')} togli={() => cambia({ ...v, base: null })} />
        <Accessori v={v} cambia={cambia} aggiungi={() => scegliArticolo('accessorio')} titolo="Articoli in più per ogni torre" aiuto="Pesi, controventi, piedini…: si contano per ogni torre." unita="Per torre" />
        <p className="text-nota text-testo-tenue">Sotto una struttura la torre arriva all’altezza scritta e in cima ha il cubo dell’americana, che le unisce: a 5 m è 3 + 2 + cubo. I pezzi si cambiano dalla scheda della struttura.</p>
      </>
    )
  }
  if (v.simbolo === 'elevatrice') {
    return (
      <>
        <div className="grid grid-cols-3 gap-2">
          <CampoNumero etichetta="Altezza min" unita="m" valore={v.altezzaMin} min={0} max={30} cambia={(n) => cambia({ ...v, altezzaMin: n })} />
          <CampoNumero etichetta="Altezza max" unita="m" valore={v.altezzaMax} min={0} max={30} cambia={(n) => cambia({ ...v, altezzaMax: n })} />
          <CampoNumero etichetta="Portata" unita="kg" cifre={0} valore={v.portata} min={0} max={5000} cambia={(n) => cambia({ ...v, portata: Math.round(n) })} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <CampoNumero etichetta="Ingombro largo" unita="m" valore={v.larghezza} min={0.2} max={10} cambia={(n) => cambia({ ...v, larghezza: n })} />
          <CampoNumero etichetta="Ingombro profondo" unita="m" valore={v.profondita} min={0.2} max={10} cambia={(n) => cambia({ ...v, profondita: n })} />
        </div>
        <p className="text-nota text-testo-tenue">Con le altezze l’app avvisa se la struttura è fuori dal campo della torre (0 = non indicata).</p>
      </>
    )
  }
  // motore
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <CampoNumero etichetta="Portata" unita="kg" cifre={0} valore={v.portata} min={0} max={5000} cambia={(n) => cambia({ ...v, portata: Math.round(n) })} />
      </div>
      <Accessori v={v} cambia={cambia} aggiungi={() => scegliArticolo('accessorio')} titolo="Accessori per ogni motore" aiuto="Fasce, grilli, cavi di sicurezza…: si contano per ogni punto." unita="Per punto" />
    </>
  )
}

/** Articoli in più che vanno con ogni motore o con ogni torre */
function Accessori({ v, cambia, aggiungi, titolo, aiuto, unita }: { v: Voce; cambia: (v: Voce) => void; aggiungi: () => void; titolo: string; aiuto: string; unita: string }) {
  return (
      <div className="rounded-xl bg-superficie-2 p-3">
        <p className="text-nota font-medium text-testo-tenue">{titolo}</p>
        {v.accessori.length === 0 && <p className="mt-1 text-[14px] text-testo-tenue">{aiuto}</p>}
        <ul className="mt-1 divide-y divide-bordo">
          {v.accessori.map((a, i) => (
            <li key={a.articolo.id} className="flex items-end gap-2 py-2">
              <div className="min-w-0 flex-1 pb-2">
                <p className="truncate text-[14px] font-medium">{a.articolo.nome}</p>
                <p className="text-nota text-testo-tenue">{a.articolo.codice}</p>
              </div>
              <div className="w-24 shrink-0">
                <CampoNumero etichetta={unita} unita="pz" cifre={0} valore={a.quantita} min={1} max={50} cambia={(n) => cambia({ ...v, accessori: v.accessori.map((x, j) => (j === i ? { ...x, quantita: Math.round(n) } : x)) })} />
              </div>
              <button type="button" onClick={() => cambia({ ...v, accessori: v.accessori.filter((_, j) => j !== i) })} aria-label={`Togli ${a.articolo.nome}`} className="mb-0.5 flex size-10 shrink-0 items-center justify-center rounded-full text-testo-tenue active:bg-testo/10">
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2">
          <Azione icona={<Plus className="size-4" />} onClick={aggiungi}>
            Aggiungi articolo
          </Azione>
        </div>
      </div>
  )
}

// ---------------------------------------------------------------------
// Scelta di un articolo del magazzino
// ---------------------------------------------------------------------

function SceltaArticolo({ famiglia, titolo, indietro, scegli }: { famiglia: Famiglia; titolo: string; indietro: () => void; scegli: (a: ArticoloConPezzi, tutti: ArticoloConPezzi[]) => void }) {
  const inventario = useElencoInventario()
  const [ricerca, setRicerca] = useState('')
  const [tutto, setTutto] = useState(famiglia === 'altro')
  const differita = useDeferredValue(ricerca)
  const filtro = FAMIGLIE[famiglia].categoria

  const elenco = useMemo(() => {
    const parole = normalizza(differita).split(/\s+/).filter(Boolean)
    return (inventario.data ?? [])
      .filter((a) => (tutto || parole.length > 0 || filtro.test(a.categoria.nome)) && parole.every((p) => testoRicerca(a).includes(p)))
      .sort((a, b) => a.categoria.ordine - b.categoria.ordine || a.nome.localeCompare(b.nome, 'it', { numeric: true }))
      .slice(0, 200)
  }, [inventario.data, differita, tutto, filtro])

  return (
    <div className="px-4 pt-3 pb-4">
      <Titolo indietro={indietro}>{titolo}</Titolo>
      <CampoRicerca valore={ricerca} cambia={setRicerca} segnaposto="Cerca nel magazzino…" etichetta="Cerca articolo" />
      {famiglia !== 'altro' && !ricerca && (
        <label className="mt-2 flex items-center gap-2 px-1 text-[14px]">
          <input type="checkbox" checked={tutto} onChange={(e) => setTutto(e.target.checked)} className="size-5 accent-primario" />
          Mostra tutto il magazzino (non solo {FAMIGLIE[famiglia].nome.toLowerCase()})
        </label>
      )}
      {inventario.isPending ? (
        <div className="mt-3 space-y-2" role="status" aria-label="Caricamento">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-superficie-2" />
          ))}
        </div>
      ) : inventario.isError && !inventario.data ? (
        <p className="mt-3 text-[14px] text-guasto">Magazzino non caricato: {messaggioErrore(inventario.error)}</p>
      ) : elenco.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-2 text-testo-tenue">
          <SearchX className="size-8" />
          <p>Nessun articolo</p>
        </div>
      ) : (
        <ul className="lista-ios mt-3 overflow-hidden rounded-2xl bg-superficie-2">
          {elenco.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => scegli(a, inventario.data ?? [])} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left active:bg-testo/10">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{a.nome}</span>
                  <span className="block truncate text-nota text-testo-tenue">{[descrizioneArticolo(a), a.codice_interno].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="shrink-0 text-nota text-testo-tenue tabular-nums">{conteggio(a).totale} in magazzino</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------
// Legenda
// ---------------------------------------------------------------------

function Legenda({ doc, modificabile, modifica, crea, rinumera }: { doc: Documento; modificabile: boolean; modifica: (v: Voce) => void; crea: (f: Famiglia) => void; rinumera: () => void }) {
  const conti = contaVoci(doc)
  const perVoce = new Map(conti.map((c) => [c.voce.id, c]))
  const ordinate = vociOrdinate(doc.voci)
  return (
    <div className="px-4 pt-3 pb-4">
      <Titolo>Legenda</Titolo>
      {ordinate.length === 0 ? (
        <p className="text-[14px] text-testo-tenue">Ancora nessun materiale. Passa ad «Allestimento» e scegli Strutture, Luci, Audio, Video o Altro: ogni tipo che crei compare qui con la sua sigla e il suo colore.</p>
      ) : (
        ORDINE_FAMIGLIE.map((f) => {
          const voci = ordinate.filter((v) => v.famiglia === f)
          if (!voci.length) return null
          return (
            <section key={f} className="mb-3">
              <p className="mb-1 px-1 text-[13px] font-semibold text-testo-tenue uppercase">{FAMIGLIE[f].nome}</p>
              <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie-2">
                {voci.map((v) => {
                  const c = perVoce.get(v.id)
                  const contenuto = (
                    <>
                      <IconaVoce voce={v} dim={30} />
                      <Sigla voce={v} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{v.nome}</span>
                        <span className={`block truncate text-nota ${c?.senzaArticolo ? 'text-fuori' : 'text-testo-tenue'}`}>
                          {descrizioneVoce(v)}
                        </span>
                      </span>
                      <span className="shrink-0 text-[13px] font-semibold tabular-nums">{c && c.elementi > 0 ? quantitaVoce(v, c.quantita) : '—'}</span>
                    </>
                  )
                  return (
                    <li key={v.id}>
                      {modificabile ? (
                        <button type="button" onClick={() => modifica(v)} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left active:bg-testo/10">
                          {contenuto}
                        </button>
                      ) : (
                        <div className="flex min-h-14 items-center gap-3 px-3 py-2">{contenuto}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })
      )}
      {modificabile && (
        <>
          <p className="mt-4 mb-1.5 px-1 text-[13px] font-semibold text-testo-tenue uppercase">Nuovo tipo</p>
          <div className="flex flex-wrap gap-1.5">
            {ORDINE_FAMIGLIE.map((f) => (
              <Azione key={f} icona={<Plus className="size-4" />} onClick={() => crea(f)}>
                {FAMIGLIE[f].nome}
              </Azione>
            ))}
          </div>
          {doc.elementi.some((e) => e.tipo === 'apparecchio') && (
            <div className="mt-3">
              <Azione icona={<Hash className="size-4" />} onClick={rinumera}>
                Rinumera gli apparecchi
              </Azione>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------
// Materiale per il lavoro
// ---------------------------------------------------------------------

function ListaMateriale({ doc, lavoro, modificabile, modifica }: { doc: Documento; lavoro: LavoroCompleto | null; modificabile: boolean; modifica: (v: Voce) => void }) {
  const naviga = useNavigate()
  const online = useOnline()
  const tutte = useMemo(() => materiale(doc), [doc])
  // i pezzi del catalogo non ancora collegati si contano, ma non sono cose del magazzino
  const righe = tutte.filter((r) => !soloCatalogo(r.articolo.id))
  const daCollegare = tutte.filter((r) => soloCatalogo(r.articolo.id))
  const mancano = useMemo(() => problemiGiunti(doc), [doc])
  const mancanti = contaVoci(doc).filter((c) => c.elementi > 0 && c.senzaArticolo)
  const pronto = !!lavoro && !lavoro.parziale
  const periodo = useMemo(
    () => (modificabile && lavoro && !lavoro.parziale ? { da: lavoro.data_uscita, a: lavoro.data_rientro_prevista, escludi: lavoro.id } : null),
    [modificabile, lavoro],
  )
  const disponibilita = useDisponibilita(periodo)
  const salva = useSalvaMateriale(lavoro?.id ?? '')

  const nelLavoro = new Map((lavoro?.righe ?? []).map((r) => [r.articolo_id, r.quantita]))
  const sub = subnoleggiatiPerArticolo(lavoro?.subnoleggi ?? [])
  const calcolate = righe.map((r) => {
    const presenti = nelLavoro.get(r.articolo.id) ?? 0
    const finale = Math.max(presenti, r.quantita)
    const d = disponibilita.data?.get(r.articolo.id)
    return { r, presenti, finale, aggiungere: finale - presenti, d, liv: livelloDisponibilita(Math.max(0, finale - (sub.get(r.articolo.id) ?? 0)), d) }
  })
  const daAggiungere = calcolate.filter((c) => c.aggiungere > 0)
  // quello che non c'è nelle date del lavoro, tolti i sub-noleggi già fatti per lui
  const daSubnoleggiare = calcolate
    .filter((c) => c.liv === 'rosso' && c.d)
    .map((c) => ({ articolo_id: c.r.articolo.id, quantita: c.finale - (sub.get(c.r.articolo.id) ?? 0) - Math.max(0, c.d!.liberi) }))
  const modificabileLavoro = !!lavoro && materialeModificabile(lavoro.stato)

  function carica() {
    if (!lavoro) return
    const rossi = daAggiungere.filter((c) => c.liv === 'rosso')
    if (rossi.length) {
      const elenco = rossi.map((c) => `• ${c.r.articolo.nome}: ne servono ${c.finale}, liberi ${Math.max(0, c.d?.liberi ?? 0)}`).join('\n')
      if (!window.confirm(`Nelle date del lavoro non bastano:\n${elenco}\n\nAggiungerli comunque? Il lavoro resterà segnato in rosso finché non trovi il materiale (sub-noleggio o un altro lavoro).`)) return
    }
    const scelte = new Map(lavoro.righe.map((r) => [r.articolo_id, r.quantita]))
    for (const c of daAggiungere) scelte.set(c.r.articolo.id, c.finale)
    const forzate = new Set([...lavoro.righe.filter((r) => r.forzata).map((r) => r.articolo_id), ...rossi.map((c) => c.r.articolo.id)])
    salva.mutate(
      { righe: lavoro.righe, scelte, forzate },
      {
        onSuccess: () => toast.success(`Materiale caricato nel lavoro: ${daAggiungere.length} ${daAggiungere.length === 1 ? 'articolo' : 'articoli'}`),
        onError: (e) => toast.error(`Non caricato: ${messaggioErrore(e)}`),
      },
    )
  }

  return (
    <div className="px-4 pt-3 pb-4">
      <Titolo>Materiale dell’allestimento</Titolo>
      <p className="mb-3 text-[14px] text-testo-tenue">Calcolato da quello che c’è sulla pianta (anche le strutture nascoste): apparecchi, moduli del ledwall, pezzi delle americane con cubi e angoli, torri, motori e accessori.</p>

      {mancanti.length > 0 && (
        <div className="mb-3 rounded-xl bg-fuori/12 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-fuori">
            <TriangleAlert className="size-4" /> Senza articolo del magazzino (non contati)
          </p>
          <ul className="mt-1.5 space-y-1">
            {mancanti.map((c) => (
              <li key={c.voce.id} className="flex items-center gap-2">
                <Sigla voce={c.voce} />
                <span className="min-w-0 flex-1 truncate">
                  {c.voce.nome} · {quantitaVoce(c.voce, c.quantita)}
                </span>
                {modificabile && (
                  <button type="button" onClick={() => modifica(c.voce)} className="flex min-h-10 shrink-0 items-center rounded-full px-3 font-semibold text-primario hover:bg-primario/10 active:bg-primario/15">
                    Scegli
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {mancano.length > 0 && (
        <div className="mb-3 rounded-xl bg-guasto/10 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-guasto">
            <TriangleAlert className="size-4" /> Giunti da sistemare
          </p>
          <ul className="mt-1.5 space-y-1">
            {mancano.map((x) => (
              <li key={x.id}>
                <b>{x.nome}</b>: {x.testi.join('. ')}
              </li>
            ))}
          </ul>
        </div>
      )}
      {daCollegare.length > 0 && (
        <div className="mb-3 rounded-xl bg-fuori/12 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-fuori">
            <TriangleAlert className="size-4" /> Pezzi del catalogo da collegare al magazzino
          </p>
          <p className="mt-0.5">Servono, ma non so a quale articolo corrispondono: collegali dal tipo dell’americana.</p>
          <ul className="mt-1.5 space-y-1">
            {daCollegare.map((r) => (
              <li key={r.articolo.id} className="tabular-nums">
                {r.quantita} × {r.articolo.nome} · {r.voci.join(', ')}
              </li>
            ))}
          </ul>
        </div>
      )}

      {righe.length === 0 ? (
        <p className="text-[14px] text-testo-tenue">Ancora niente da contare: metti sulla pianta apparecchi o strutture con il loro articolo del magazzino.</p>
      ) : (
        <ul className="lista-ios overflow-hidden rounded-2xl bg-superficie-2">
          {calcolate.map(({ r, presenti, finale, aggiungere, d, liv }) => (
            <li key={r.articolo.id} className={`flex items-center gap-3 px-3 py-2.5 ${liv === 'rosso' ? 'bg-guasto/8' : liv === 'arancione' ? 'bg-fuori/8' : ''}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.articolo.nome}</p>
                <p className="truncate text-nota text-testo-tenue">
                  {r.articolo.codice} · {r.voci.join(', ')}
                </p>
                {pronto && (
                  <p className={`text-nota ${liv === 'rosso' ? 'font-semibold text-guasto' : liv === 'arancione' ? 'font-semibold text-fuori' : 'text-testo-tenue'}`}>
                    Nel lavoro: {presenti}
                    {finale > r.quantita ? ` (${finale - r.quantita} in più della pianta)` : ''}
                    {d ? ` · liberi nelle date ${Math.max(0, d.liberi)} su ${d.posseduti} che hai` : ''}
                    {d && liv === 'rosso' ? ` · ne mancano ${finale - (sub.get(r.articolo.id) ?? 0) - Math.max(0, d.liberi)}` : ''}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="text-lg font-bold tabular-nums">{r.quantita}</p>
                {pronto && (aggiungere > 0 ? <p className="text-nota font-semibold text-primario">+{aggiungere}</p> : <Check className="ml-auto size-4 text-disponibile" aria-label="Già nel lavoro" />)}
              </div>
            </li>
          ))}
        </ul>
      )}

      {modificabile && righe.length > 0 && (
        <div className="mt-4">
          {!pronto ? (
            <p className="text-[14px] text-testo-tenue">Carico il materiale del lavoro…</p>
          ) : !modificabileLavoro ? (
            <p className="text-[14px] text-testo-tenue">Il lavoro è già uscito, chiuso o annullato: il suo materiale non si cambia più.</p>
          ) : (
            <>
              <Pulsante pieno icona={<ClipboardList className="size-5" />} caricamento={salva.isPending} disabled={!online || daAggiungere.length === 0} onClick={carica}>
                {!online ? 'Serve la rete' : daAggiungere.length ? `Carica nel lavoro (${daAggiungere.length} ${daAggiungere.length === 1 ? 'articolo' : 'articoli'})` : 'Il lavoro ha già tutto'}
              </Pulsante>
              <p className="mt-2 text-nota text-testo-tenue">Aggiunge solo quello che manca: le quantità già nel lavoro non vengono mai ridotte.</p>
            </>
          )}
          {pronto && <Subnoleggia lavoro={lavoro} mancano={daSubnoleggiare} className="mt-2 w-full justify-center" />}
          {lavoro && (
            <Pulsante variante="fantasma" pieno className="mt-2" onClick={() => naviga(`/lavori/${lavoro.id}/materiale`)}>
              Apri il materiale del lavoro
            </Pulsante>
          )}
        </div>
      )}
    </div>
  )
}
