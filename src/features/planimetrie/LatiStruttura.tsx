import { Box, Plus, Replace, Trash2, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { conMouse } from '../../lib/mouse'
import { Azione } from './Campi'
import { cambiaPezzo, fileStruttura, lunghezzeDritte, type CambioPezzo, type Errore, type Montata, type VoceFila } from './montaggio'
import { articoloDi, type SerieVoce } from './americane/catalogo'
import { eRing, type GiuntoNodo } from './allestimento'
import { formatta, trovaVoce, type Documento, type Sostegno, type Struttura, type Voce } from './modello'

/**
 * Com'è fatta la struttura, lato per lato: una fila di pezzi e cubi come sta
 * montata. Si tocca un pezzo per cambiarlo, toglierlo o mettere una torre dopo
 * di lui; si tocca un cubo (o una punta) per mettere o togliere quello che la
 * regge. I conti li fa «montaggio»: qui si sceglie e basta.
 */
export function LatiStruttura({
  s,
  doc,
  voce,
  tipi,
  modificabile,
  applica,
  metti,
  togli,
  scegliGiunto,
  scorte,
}: {
  s: Struttura
  doc: Documento
  voce: Voce
  /** tipi di sostegno che si possono mettere */
  tipi: Voce[]
  modificabile: boolean
  applica: (r: Montata | Errore) => void
  metti: (t: Voce, dove: { lato: number; t: number }) => void
  togli: (x: Sostegno) => void
  /** pezzo scelto a mano per un punto (null = lo sceglie l'app) */
  scegliGiunto: (nodo: number, pezzo: string | null) => void
  /** pezzi liberi in magazzino (null = non si sa) */
  scorte: ReadonlyMap<string, number> | null
}) {
  const liberi = (id: string | undefined) => (id && scorte?.has(id) ? ` · ${Math.max(0, scorte.get(id)!)} liberi` : '')
  const file = fileStruttura(s, doc.voci)
  const pezzi = lunghezzeDritte(voce)
  const [scelto, setScelto] = useState<string | null>(null)
  const torri = tipi.filter((t) => t.simbolo === 'torre')
  const chiave = (v: VoceFila) => (v.tipo === 'pezzo' ? `p${v.lato}:${v.k}` : `n${v.nodo}`)

  if (!file.length) return null

  const cambia = (v: VoceFila & { tipo: 'pezzo' }, c: CambioPezzo) => {
    setScelto(null)
    applica(cambiaPezzo(s, doc.voci, v.lato, v.k, c))
  }

  return (
    <div className="mt-3">
      <p className="mb-1 ml-1 text-nota font-medium text-testo-tenue">Pezzi, lato per lato</p>
      <div className="space-y-2">
        {file.map((f, i) => {
          const attiva = modificabile ? f.voci.find((v) => `${i}${chiave(v)}` === scelto) : undefined
          return (
            <div key={f.nome} className="rounded-xl bg-superficie-2 p-3">
              <p className="mb-1.5 flex items-baseline gap-2">
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{f.nome}</span>
                <span className="shrink-0 text-[14px] font-semibold tabular-nums">{formatta(f.lunghezza)} m</span>
              </p>
              <ol className="flex flex-wrap items-stretch gap-1" aria-label={`${f.nome}: pezzi in ordine`}>
                {f.voci.map((v, j) => {
                  const k = `${i}${chiave(v)}`
                  const scelta = scelto === k
                  const anello = scelta ? 'ring-3 ring-primario ring-offset-2 ring-offset-superficie-2' : ''
                  if (v.tipo === 'pezzo') {
                    return (
                      <li key={j} className="flex min-w-13 flex-1 basis-0" style={{ flexGrow: v.l }}>
                        <button
                          type="button"
                          disabled={!modificabile}
                          aria-pressed={scelta}
                          aria-label={`Pezzo da ${formatta(v.l)} m, ${f.nome.toLowerCase()}`}
                          onClick={() => setScelto(scelta ? null : k)}
                          className={`flex min-h-11 w-full items-center justify-center rounded-lg px-1 text-[13px] font-semibold whitespace-nowrap text-white tabular-nums active:opacity-70 ${anello}`}
                          style={{ background: voce.colore }}
                        >
                          {formatta(v.l)} m
                        </button>
                      </li>
                    )
                  }
                  const regge = v.sostegni[0]
                  const tipo = regge && trovaVoce(doc, regge.voce)
                  const g = v.giunto
                  const nome = !g ? 'Punta' : g.tipo === 'manca' ? 'Manca' : g.cubo ? 'Cubo' : g.incastro?.pezzo.codice ? g.incastro.pezzo.codice.replace(/^.*?(?=[A-Z]\d+$)/, '') : 'Angolo'
                  const aspetto = !g ? 'border border-dashed border-testo/30 text-testo-tenue' : g.tipo === 'manca' ? 'bg-guasto/15 text-guasto ring-1 ring-guasto' : g.tipo === 'vecchio' ? 'bg-fuori/15 text-fuori ring-1 ring-fuori' : 'bg-testo/15'
                  return (
                    <li key={j} className="flex shrink-0">
                      <button
                        type="button"
                        disabled={!modificabile}
                        aria-pressed={scelta}
                        aria-label={`${g?.nome ?? nome}${tipo ? ` con ${tipo.sigla}.${regge.numero}` : ''}, ${f.nome.toLowerCase()}`}
                        onClick={() => setScelto(scelta ? null : k)}
                        className={`flex min-h-11 min-w-11 flex-col items-center justify-center rounded-lg px-1.5 text-[12px] leading-tight font-semibold active:opacity-70 ${aspetto} ${anello}`}
                      >
                        {nome}
                        {tipo && (
                          <span className="tabular-nums" style={{ color: tipo.colore }}>
                            {tipo.sigla}.{regge.numero}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ol>

              {attiva?.tipo === 'pezzo' && (
                <div className="mt-2 space-y-2 rounded-lg bg-primario/10 p-2">
                  {attiva.torreDopo && torri.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {torri.map((t) => (
                        <Azione
                          key={t.id}
                          icona={<Box className="size-4" />}
                          onClick={() => {
                            setScelto(null)
                            metti(t, attiva.torreDopo!)
                          }}
                        >
                          Metti torre {t.sigla} dopo questo pezzo
                        </Azione>
                      ))}
                    </div>
                  )}
                  <div>
                    <p className="mb-1 text-[13px] font-semibold">Al posto di questo {formatta(attiva.l)} m</p>
                    <div className="flex flex-wrap gap-1.5">
                      {pezzi
                        .filter((l) => Math.abs(l - attiva.l) > 0.005)
                        .map((l) => (
                          <Azione key={l} icona={<Replace className="size-4" />} onClick={() => cambia(attiva, { tipo: 'metti', l })}>
                            {formatta(l)} m
                          </Azione>
                        ))}
                      <Azione icona={<Trash2 className="size-4" />} pericolo onClick={() => cambia(attiva, { tipo: 'togli' })}>
                        Togli
                      </Azione>
                    </div>
                  </div>
                  <div>
                    <p className="mb-1 text-[13px] font-semibold">Aggiungi un pezzo qui</p>
                    <div className="flex flex-wrap gap-1.5">
                      {pezzi.map((l) => (
                        <Azione key={l} icona={<Plus className="size-4" />} onClick={() => cambia(attiva, { tipo: 'dopo', l })}>
                          {formatta(l)} m
                        </Azione>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {attiva?.tipo === 'nodo' && (
                <div className="mt-2 rounded-lg bg-primario/10 p-2">
                  {attiva.giunto && <SceltaGiunto g={attiva.giunto} aMano={!!s.nodi[attiva.nodo].giunto} serie={voce.serie} liberi={liberi} scegli={(p) => scegliGiunto(attiva.nodo, p)} />}
                  {attiva.inLinea && !attiva.sostegni.length && <p className="mb-1.5 text-[13px]">Questo cubo serve a tenere il lato lungo come quello di fronte: senza, l’anello non si chiude.</p>}
                  {!attiva.sostegni.length && !tipi.length && <p className="text-[13px]">Per metterci una torre o un motore crea prima il tipo, qui sotto.</p>}
                  <div className="flex flex-wrap gap-1.5">
                    {attiva.sostegni.map((x) => (
                      <Azione
                        key={x.id}
                        icona={<Trash2 className="size-4" />}
                        pericolo
                        onClick={() => {
                          setScelto(null)
                          togli(x)
                        }}
                      >
                        Togli {trovaVoce(doc, x.voce)?.sigla}.{x.numero}
                      </Azione>
                    ))}
                    {!attiva.sostegni.length &&
                      tipi.map((t) => (
                        <Azione
                          key={t.id}
                          icona={<Plus className="size-4" />}
                          onClick={() => {
                            setScelto(null)
                            metti(t, attiva.dove)
                          }}
                        >
                          {t.simbolo === 'torre' ? 'Torre' : t.simbolo === 'motore' ? 'Motore' : 'Elevatrice'} {t.sigla}
                        </Azione>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {modificabile && (
        <p className="mt-1.5 ml-1 text-nota text-testo-tenue">
          {conMouse('Tocca un pezzo per cambiarlo o per mettere una torre dopo di lui: il cubo si aggiunge da solo.')}
          {file.length > 1 && eRing(s) && ' Il lato di fronte cambia uguale, così l’anello si chiude.'}
        </p>
      )}
    </div>
  )
}

/** Che pezzo c'è su un punto, e gli altri della serie che ci vanno */
function SceltaGiunto({ g, aMano, serie, liberi, scegli }: { g: GiuntoNodo; aMano: boolean; serie: SerieVoce | undefined; liberi: (articolo: string | undefined) => string; scegli: (pezzo: string | null) => void }) {
  return (
    <div className="mb-2">
      <p className={`text-[13px] font-semibold ${g.tipo === 'manca' ? 'text-guasto' : g.tipo === 'vecchio' ? 'text-fuori' : ''}`}>
        {g.tipo === 'pezzo' ? `${g.nome}${liberi(g.articolo?.id)}` : g.testo}
      </p>
      {g.tipo !== 'pezzo' && <p className="text-[13px]">{g.vicini}.</p>}
      {g.tipo === 'pezzo' && serie && (g.altri.length > 0 || aMano) && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {g.altri.map((i) => (
            <Azione key={i.pezzo.id} icona={<Replace className="size-4" />} onClick={() => scegli(i.pezzo.id)}>
              {i.pezzo.nome}
              {liberi(articoloDi(serie, i.pezzo)?.id)}
            </Azione>
          ))}
          {aMano && (
            <Azione icona={<Undo2 className="size-4" />} onClick={() => scegli(null)}>
              Scegli in automatico
            </Azione>
          )}
        </div>
      )}
    </div>
  )
}
