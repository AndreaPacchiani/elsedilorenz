import { Archive, Hash, ListOrdered, PackageX } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { Selezione } from '../../components/ui/Selezione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { leggiNumero as numero, testoNumero } from '../../lib/numeri'
import { useOnline } from '../../lib/online'
import type { TipoArticolo } from '../../types/database'
import { SchermataErrore } from './SchermataErrore'
import {
  messaggioErrore,
  useArchiviaArticolo,
  useCreaArticolo,
  useModificaArticolo,
  type DatiArticolo,
} from './azioni'
import { useArticolo, useCategorie, useUbicazioni, type ArticoloConPezzi } from './dati'

function SceltaTipo({ valore, cambia }: { valore: TipoArticolo; cambia: (t: TipoArticolo) => void }) {
  const opzioni: { tipo: TipoArticolo; titolo: string; testo: string; icona: ReactNode }[] = [
    {
      tipo: 'serializzato',
      titolo: 'Pezzo per pezzo',
      testo: 'Ogni pezzo ha il suo codice QR (teste mobili, mixer, casse…)',
      icona: <ListOrdered className="size-5" />,
    },
    {
      tipo: 'quantita',
      titolo: 'A quantità',
      testo: 'Conta solo il numero (cavi, clamp, americane…)',
      icona: <Hash className="size-5" />,
    },
  ]
  return (
    <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Come si gestisce">
      {opzioni.map((o) => {
        const scelta = valore === o.tipo
        return (
          <button
            key={o.tipo}
            type="button"
            role="radio"
            aria-checked={scelta}
            onClick={() => cambia(o.tipo)}
            className={[
              'flex gap-3 rounded-xl border p-3 text-left transition',
              scelta ? 'border-primario bg-primario/10' : 'border-bordo bg-superficie-2',
            ].join(' ')}
          >
            <span className={scelta ? 'text-primario' : 'text-testo-tenue'}>{o.icona}</span>
            <span>
              <span className="block font-semibold">{o.titolo}</span>
              <span className="block text-sm text-testo-tenue">{o.testo}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

type PropsModulo = {
  /** Articolo da modificare; assente = nuovo articolo */
  articolo?: ArticoloConPezzi
  salvataggio: boolean
  salva: (dati: DatiArticolo, tipo: TipoArticolo, quantita: number) => Promise<void>
  /** Errore "codice già usato" restituito dal database */
  erroreCodice?: string
  extra?: ReactNode
}

function Modulo({ articolo, salvataggio, salva, erroreCodice, extra }: PropsModulo) {
  const online = useOnline()
  const categorie = useCategorie()
  const ubicazioni = useUbicazioni()
  const nuovo = !articolo

  const [tipo, setTipo] = useState<TipoArticolo>(articolo?.tipo ?? 'serializzato')
  const [nome, setNome] = useState(articolo?.nome ?? '')
  const [categoriaId, setCategoriaId] = useState(articolo?.categoria.id ?? '')
  const [marca, setMarca] = useState(articolo?.marca ?? '')
  const [modello, setModello] = useState(articolo?.modello ?? '')
  const [ubicazioneId, setUbicazioneId] = useState(articolo?.ubicazione?.id ?? '')
  const [quantita, setQuantita] = useState('1')
  const [codice, setCodice] = useState(articolo?.codice_interno ?? '')
  const [peso, setPeso] = useState(testoNumero(articolo?.peso_kg ?? null))
  const [valore, setValore] = useState(testoNumero(articolo?.valore_eur ?? null))
  const [prezzo, setPrezzo] = useState(testoNumero(articolo?.prezzo_giorno_eur ?? null))
  const [note, setNote] = useState(articolo?.note ?? '')
  const [errori, setErrori] = useState<Record<string, string>>({})

  function controlla(): Record<string, string> {
    const e: Record<string, string> = {}
    if (!nome.trim()) e.nome = 'Scrivi il nome'
    if (!categoriaId) e.categoria = 'Scegli la categoria'
    if (nuovo) {
      const n = Number(quantita)
      if (!Number.isInteger(n) || n < 0) e.quantita = 'Scrivi un numero intero'
      else if (tipo === 'serializzato' && n > 200) e.quantita = 'Massimo 200 pezzi alla volta'
    }
    for (const [campo, testo] of [['peso', peso], ['valore', valore], ['prezzo', prezzo]] as const) {
      const v = numero(testo)
      if (v !== null && (Number.isNaN(v) || v < 0)) e[campo] = 'Numero non valido'
    }
    if (codice.trim() && !/^[A-Za-z0-9-]+$/.test(codice.trim())) e.codice = 'Solo lettere, numeri e trattini'
    if (!nuovo && !codice.trim()) e.codice = 'Il codice non può restare vuoto'
    return e
  }

  function invia(ev: FormEvent) {
    ev.preventDefault()
    const e = controlla()
    setErrori(e)
    if (Object.keys(e).length > 0) {
      toast.error('Controlla i campi evidenziati')
      return
    }
    void salva(
      {
        nome: nome.trim(),
        categoria_id: categoriaId,
        marca: marca.trim() || null,
        modello: modello.trim() || null,
        codice_interno: codice.trim() || null,
        ubicazione_id: ubicazioneId || null,
        peso_kg: numero(peso),
        valore_eur: numero(valore),
        prezzo_giorno_eur: numero(prezzo),
        note: note.trim() || null,
      },
      tipo,
      Number(quantita),
    )
  }

  return (
    <form onSubmit={invia} className="space-y-4 p-4" noValidate>
      {nuovo && (
        <Scheda titolo="Come si gestisce">
          <SceltaTipo valore={tipo} cambia={setTipo} />
        </Scheda>
      )}

      <Scheda titolo="Cos'è" className="space-y-4">
        <Campo
          etichetta="Nome"
          placeholder="es. Testa mobile wash"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          errore={errori.nome}
          autoCapitalize="sentences"
        />
        <div>
          <Selezione etichetta="Categoria" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
            <option value="" disabled>
              {categorie.isPending ? 'Caricamento…' : 'Scegli…'}
            </option>
            {categorie.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Selezione>
          {errori.categoria && <p className="mt-1.5 text-sm text-guasto">{errori.categoria}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo etichetta="Marca" value={marca} onChange={(e) => setMarca(e.target.value)} />
          <Campo etichetta="Modello" value={modello} onChange={(e) => setModello(e.target.value)} />
        </div>
      </Scheda>

      <Scheda titolo={nuovo ? 'Quanti e dove' : 'Dove e codice'} className="space-y-4">
        {nuovo && (
          <Campo
            etichetta={tipo === 'serializzato' ? 'Numero di pezzi' : 'Quantità'}
            aiuto={
              tipo === 'serializzato'
                ? 'Viene creato un codice per ogni pezzo. I numeri di serie si aggiungono dopo.'
                : undefined
            }
            inputMode="numeric"
            value={quantita}
            onChange={(e) => setQuantita(e.target.value.replace(/\D/g, ''))}
            errore={errori.quantita}
          />
        )}
        <Selezione etichetta="Ubicazione" value={ubicazioneId} onChange={(e) => setUbicazioneId(e.target.value)}>
          <option value="">Nessuna</option>
          {ubicazioni.data?.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nome}
            </option>
          ))}
        </Selezione>
        <Campo
          etichetta={nuovo ? 'Codice (facoltativo)' : 'Codice'}
          aiuto={
            nuovo
              ? 'Lascia vuoto per crearlo in automatico (es. LUC-0015)'
              : 'Attenzione: i QR già stampati dei pezzi mantengono il loro codice'
          }
          value={codice}
          onChange={(e) => setCodice(e.target.value.toUpperCase())}
          errore={errori.codice ?? erroreCodice}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
        />
      </Scheda>

      <Scheda titolo="Altri dati (facoltativi)" className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <Campo etichetta="Peso kg" inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} errore={errori.peso} />
          <Campo etichetta="Valore €" inputMode="decimal" value={valore} onChange={(e) => setValore(e.target.value)} errore={errori.valore} />
          <Campo etichetta="€/giorno" inputMode="decimal" value={prezzo} onChange={(e) => setPrezzo(e.target.value)} errore={errori.prezzo} />
        </div>
        <div>
          <label htmlFor="note-articolo" className="mb-1.5 block text-sm font-medium text-testo-tenue">
            Note
          </label>
          <textarea
            id="note-articolo"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-xl border border-transparent bg-superficie-2 px-4 py-3 text-testo outline-none focus:border-primario focus:ring-2 focus:ring-primario/30"
          />
        </div>
      </Scheda>

      <Pulsante type="submit" grande pieno caricamento={salvataggio} disabled={!online}>
        {!online ? 'Serve la connessione per salvare' : nuovo ? 'Salva articolo' : 'Salva modifiche'}
      </Pulsante>

      {extra}
    </form>
  )
}

/** Errore di codice duplicato (vincolo "unique" del database) */
function eCodiceDuplicato(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as { code?: string }).code === '23505'
}

export function NuovoArticolo() {
  const naviga = useNavigate()
  const crea = useCreaArticolo()
  const [erroreCodice, setErroreCodice] = useState<string>()

  async function salva(dati: DatiArticolo, tipo: TipoArticolo, quantita: number) {
    setErroreCodice(undefined)
    try {
      const id = await crea.mutateAsync({ dati, tipo, quantita })
      toast.success('Articolo aggiunto')
      naviga(`/inventario/${id}`, { replace: true })
    } catch (e) {
      if (eCodiceDuplicato(e)) {
        setErroreCodice('Questo codice è già usato da un altro articolo')
        toast.error('Codice già esistente')
      } else toast.error('Non sono riuscito a salvare', { description: messaggioErrore(e) })
    }
  }

  return (
    <>
      <Intestazione titolo="Nuovo articolo" indietro />
      <Modulo salvataggio={crea.isPending} salva={salva} erroreCodice={erroreCodice} />
    </>
  )
}

export function ModificaArticolo() {
  const { id = '' } = useParams()
  const naviga = useNavigate()
  const online = useOnline()
  const articolo = useArticolo(id)
  const modifica = useModificaArticolo(id)
  const archivia = useArchiviaArticolo(id)
  const [erroreCodice, setErroreCodice] = useState<string>()

  async function salva(dati: DatiArticolo) {
    setErroreCodice(undefined)
    try {
      await modifica.mutateAsync(dati)
      toast.success('Modifiche salvate')
      naviga(-1)
    } catch (e) {
      if (eCodiceDuplicato(e)) {
        setErroreCodice('Questo codice è già usato da un altro articolo')
        toast.error('Codice già esistente')
      } else toast.error('Non sono riuscito a salvare', { description: messaggioErrore(e) })
    }
  }

  async function archiviaArticolo() {
    if (!window.confirm('Archiviare questo articolo? Sparisce dall\'inventario ma resta nello storico.')) return
    try {
      await archivia.mutateAsync()
      toast.success('Articolo archiviato')
      naviga('/inventario', { replace: true })
    } catch (e) {
      toast.error('Non sono riuscito ad archiviare', { description: messaggioErrore(e) })
    }
  }

  if (articolo.isPending) {
    return (
      <>
        <Intestazione titolo="Modifica" indietro />
        <div className="m-4 h-96 animate-pulse rounded-2xl bg-superficie" />
      </>
    )
  }
  if (!articolo.data) {
    return (
      <>
        <Intestazione titolo="Modifica" indietro />
        {articolo.isError ? (
          <SchermataErrore errore={articolo.error} riprova={() => void articolo.refetch()} />
        ) : (
          <StatoVuoto icona={<PackageX />} titolo="Articolo non trovato" />
        )}
      </>
    )
  }

  return (
    <>
      <Intestazione titolo="Modifica" sottotitolo={articolo.data.nome} indietro />
      <Modulo
        // si ricrea il modulo quando arrivano i dati aggiornati dal database
        key={articolo.isPlaceholderData ? 'provvisorio' : 'definitivo'}
        articolo={articolo.data}
        salvataggio={modifica.isPending}
        salva={salva}
        erroreCodice={erroreCodice}
        extra={
          <Scheda titolo="Togli dall'inventario">
            <p className="mb-3 text-sm text-testo-tenue">
              Per materiale venduto o buttato. L'articolo sparisce dall'elenco ma lo storico resta.
              {articolo.data.tipo === 'serializzato' && ' Per un solo pezzo usa "Dismetti" nella scheda del pezzo.'}
            </p>
            <Pulsante
              variante="pericolo"
              pieno
              icona={<Archive className="size-5" />}
              caricamento={archivia.isPending}
              disabled={!online}
              onClick={() => void archiviaArticolo()}
            >
              Archivia articolo
            </Pulsante>
          </Scheda>
        }
      />
    </>
  )
}
