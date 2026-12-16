import { BookOpen, Check, Link, PenLine, Plus, X } from 'lucide-react'
import { useMemo } from 'react'
import { useElencoInventario } from '../inventario/dati'
import { SERIE, nomeSerie, type PezzoCatalogo, type Sezione } from './americane/catalogo'
import { useCollegamenti } from './americane/dati'
import { suggerisci, type DaRiconoscere } from './americane/suggerimenti'
import { collega, senzaSerie, serieIntera, usaSenza, usaSerie } from './americane/tipo'
import { Azione } from './Campi'
import { formatta, type Voce } from './modello'

const cm = (n: number) => formatta(n * 100, 1)
const FORME: Record<Sezione['forma'], string> = { piatta: 'piatta', triangolare: 'triangolare', quadrata: 'quadrata', rettangolare: 'rettangolare', tubo: 'tubo', libera: 'sezione particolare' }
const descriviSezione = (s: Sezione) => `${FORME[s.forma]}, ${cm(s.larghezza)} × ${cm(s.altezza)} cm, ${s.correnti.length} ${s.correnti.length === 1 ? 'tubo' : 'tubi'} da ${formatta(s.correnti[0].diametro * 1000, 0)} mm`

/** Un'americana presa dal catalogo: prima scelta */
export function ScegliSerie({ v, cambia }: { v: Voce; cambia: (v: Voce) => void }) {
  const salvati = useCollegamenti()
  return (
    <div className="rounded-xl bg-superficie-2 p-3">
      <p className="text-nota font-medium text-testo-tenue">Dal catalogo</p>
      <p className="mt-1 text-[14px] text-testo-tenue">Con una serie del catalogo l’app conosce le misure vere degli angoli e mette su ogni punto quello giusto.</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {SERIE.map((s) => (
          <Azione key={s.id} icona={<BookOpen className="size-4" />} onClick={() => cambia(usaSerie(v, s, salvati.data?.[s.id] ?? {}))}>
            {nomeSerie(s)}
            {s.stato === 'da completare' ? ' (da completare)' : ''}
          </Azione>
        ))}
      </div>
    </div>
  )
}

/** I pezzi della serie con l'articolo del magazzino a cui corrispondono */
export function PezziSerie({ v, cambia, scegli, aggiungi }: { v: Voce; cambia: (v: Voce) => void; scegli: (pezzo: PezzoCatalogo) => void; aggiungi: () => void }) {
  const inventario = useElencoInventario()
  const s = v.serie!
  const intera = useMemo(() => serieIntera(s), [s])
  const proposti = useMemo(() => {
    const gia = new Set(Object.values(s.articoli).map((a) => a.id))
    const liberi = (inventario.data ?? []).filter((a) => !gia.has(a.id)).map((a): DaRiconoscere => ({ id: a.id, nome: a.nome, codice: a.codice_interno, modello: a.modello }))
    return Object.entries(suggerisci(intera, liberi)).filter(([pezzo]) => !s.articoli[pezzo])
  }, [s, intera, inventario.data])
  const collegati = intera.pezzi.filter((p) => s.articoli[p.id])
  const scelti = intera.pezzi.filter((p) => s.scelti?.includes(p.id) && !s.articoli[p.id])
  // i dritti dal più lungo: quelli da pochi centimetri servono di rado
  const altri = intera.pezzi.filter((p) => !s.articoli[p.id] && !scelti.includes(p)).sort((a, b) => (a.tipo === 'dritto' && b.tipo === 'dritto' ? b.lunghezza! - a.lunghezza! : 0))
  const nome = (id: string) => intera.pezzi.find((p) => p.id === id)?.nome ?? id
  const collegaTutti = () => cambia(proposti.reduce((x, [pezzo, a]) => collega(x, pezzo, a), v))

  return (
    <div className="space-y-3 rounded-xl bg-superficie-2 p-3">
      <div>
        <p className="text-nota font-medium text-testo-tenue">Dal catalogo</p>
        <p className="font-semibold">{s.nome}</p>
        <p className="text-nota text-testo-tenue">{descriviSezione(s.sezione)}</p>
        {intera.manca && <p className="mt-1 text-nota text-fuori">Da completare: {intera.manca}.</p>}
      </div>

      {proposti.length > 0 && (
        <div className="rounded-lg bg-primario/10 p-2.5 text-[14px]">
          <p className="font-semibold">Sono questi i tuoi pezzi?</p>
          <p className="text-nota text-testo-tenue">Li ho riconosciuti dal nome: conferma solo quelli giusti.</p>
          <ul className="mt-1.5 space-y-1.5">
            {proposti.map(([pezzo, a]) => (
              <li key={pezzo} className="flex items-center gap-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{a.nome}</span>
                  <span className="block truncate text-nota text-testo-tenue">è {nome(pezzo)}</span>
                </span>
                <Azione icona={<Check className="size-4" />} onClick={() => cambia(collega(v, pezzo, a))}>
                  Sì
                </Azione>
              </li>
            ))}
          </ul>
          {proposti.length > 1 && (
            <div className="mt-2 flex">
              <Azione icona={<Check className="size-4" />} onClick={collegaTutti}>
                Sì, tutti e {proposti.length}
              </Azione>
            </div>
          )}
        </div>
      )}

      {collegati.length > 0 && (
        <ul className="divide-y divide-bordo">
          {collegati.map((p) => (
            <li key={p.id} className="flex items-center gap-2 py-1.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{p.nome}</p>
                <p className="truncate text-nota text-testo-tenue">
                  {s.articoli[p.id].codice} · {s.articoli[p.id].nome}
                </p>
              </div>
              <button type="button" onClick={() => cambia(collega(v, p.id, null))} aria-label={`Scollega ${p.nome}`} className="flex size-10 shrink-0 items-center justify-center rounded-full text-testo-tenue active:bg-testo/10">
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {scelti.length > 0 && (
        <div>
          <p className="text-nota font-medium text-testo-tenue">Da usare anche se non li ho</p>
          <ul className="divide-y divide-bordo">
            {scelti.map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-1.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium">{p.nome}</p>
                  <p className="truncate text-nota text-testo-tenue">{p.codice} · non è in magazzino</p>
                </div>
                <Azione icona={<Link className="size-4" />} onClick={() => scegli(p)}>
                  Collega
                </Azione>
                <button type="button" onClick={() => cambia(usaSenza(v, p.id, false))} aria-label={`Non usare ${p.nome}`} className="flex size-10 shrink-0 items-center justify-center rounded-full text-testo-tenue active:bg-testo/10">
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!collegati.some((p) => p.tipo === 'dritto') && !scelti.some((p) => p.tipo === 'dritto') && <p className="text-nota text-testo-tenue">Nessun dritto collegato: per ora conto i pezzi da mezzo metro a 3 m del catalogo.</p>}

      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-[14px] font-semibold text-primario">Altri pezzi della serie ({altri.length})</summary>
        <ul className="divide-y divide-bordo">
          {altri.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 py-1.5">
              <div className="min-w-0 flex-1 basis-40">
                <p className="truncate text-[14px]">{p.nome}</p>
                <p className="truncate text-nota text-testo-tenue">
                  {p.codice}
                  {p.stato === 'da completare' ? ' · misure da completare, non si usa' : p.tipo === 'angolo' || p.tipo === 'cubo' ? ' · si usa già dove serve' : ''}
                </p>
              </div>
              {(p.tipo === 'dritto' || p.tipo === 'curvo') && (
                <Azione icona={<Plus className="size-4" />} onClick={() => cambia(usaSenza(v, p.id, true))}>
                  Usa anche se non ce l’ho
                </Azione>
              )}
              <Azione icona={<Link className="size-4" />} onClick={() => scegli(p)}>
                Collega
              </Azione>
            </li>
          ))}
        </ul>
      </details>

      <div className="flex flex-wrap gap-1.5">
        <Azione icona={<Plus className="size-4" />} onClick={aggiungi}>
          Un mio pezzo fuori catalogo
        </Azione>
        <Azione icona={<PenLine className="size-4" />} onClick={() => cambia(senzaSerie(v))}>
          Torna alle misure a mano
        </Azione>
      </div>
    </div>
  )
}
