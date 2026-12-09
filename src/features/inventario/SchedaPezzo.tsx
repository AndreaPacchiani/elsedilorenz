import { ArchiveRestore, ChevronRight, PackageX, Pencil, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { BadgeStato } from '../../components/ui/BadgeStato'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { Selezione } from '../../components/ui/Selezione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { formatData } from '../../lib/format'
import { useOnline } from '../../lib/online'
import { STATI_PEZZO } from '../../lib/stati'
import { GuastoPezzo } from '../manutenzione/SuMateriale'
import { DovePezzo } from '../uscite/SuLavoro'
import { CodiceQR } from './CodiceQR'
import { Dettagli } from './Dettagli'
import { Miniatura } from './Miniatura'
import { SchermataErrore } from './SchermataErrore'
import { Storico } from './Storico'
import { useAuth } from '../auth/useAuth'
import { messaggioErrore, useCambiaServizioPezzo, useModificaPezzo } from './azioni'
import { descrizioneArticolo, usePezzo, useUbicazioni, type PezzoConArticolo } from './dati'
import { useUrlFoto } from './foto'

function ModificaPezzo({ pezzo, chiudi }: { pezzo: PezzoConArticolo; chiudi: () => void }) {
  const ubicazioni = useUbicazioni()
  const modifica = useModificaPezzo(pezzo.id)
  const [codice, setCodice] = useState(pezzo.codice)
  const [seriale, setSeriale] = useState(pezzo.numero_serie ?? '')
  const [acquisto, setAcquisto] = useState(pezzo.data_acquisto ?? '')
  const [ubicazioneId, setUbicazioneId] = useState(pezzo.ubicazione?.id ?? '')
  const [note, setNote] = useState(pezzo.note ?? '')
  const [errori, setErrori] = useState<{ codice?: string; seriale?: string }>({})

  async function invia(e: FormEvent) {
    e.preventDefault()
    if (!/^[A-Za-z0-9-]+$/.test(codice.trim())) {
      setErrori({ codice: 'Solo lettere, numeri e trattini' })
      return
    }
    setErrori({})
    try {
      await modifica.mutateAsync({
        codice: codice.trim(),
        numero_serie: seriale.trim() || null,
        data_acquisto: acquisto || null,
        ubicazione_id: ubicazioneId || null,
        note: note.trim() || null,
      })
      toast.success('Pezzo aggiornato')
      chiudi()
    } catch (err) {
      const dettaglio = messaggioErrore(err)
      if ((err as { code?: string }).code === '23505') {
        // due vincoli possibili: codice unico, seriale unico per articolo
        if (dettaglio.includes('seriale')) setErrori({ seriale: 'Questo numero di serie è già su un altro pezzo' })
        else setErrori({ codice: 'Questo codice è già usato' })
        toast.error('Valore già usato')
      } else toast.error('Pezzo non salvato', { description: dettaglio })
    }
  }

  return (
    <form onSubmit={invia} className="space-y-4">
      <Campo
        etichetta="Numero di serie"
        value={seriale}
        onChange={(e) => setSeriale(e.target.value)}
        errore={errori.seriale}
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
      />
      <Campo etichetta="Data di acquisto" type="date" value={acquisto} onChange={(e) => setAcquisto(e.target.value)} />
      <Selezione
        etichetta="Ubicazione"
        aiuto="Solo se diversa da quella dell'articolo"
        value={ubicazioneId}
        onChange={(e) => setUbicazioneId(e.target.value)}
      >
        <option value="">Come l'articolo{pezzo.articolo.ubicazione ? ` (${pezzo.articolo.ubicazione.nome})` : ''}</option>
        {ubicazioni.data?.map((u) => (
          <option key={u.id} value={u.id}>
            {u.nome}
          </option>
        ))}
      </Selezione>
      <Campo etichetta="Note" value={note} onChange={(e) => setNote(e.target.value)} />
      <Campo
        etichetta="Codice"
        aiuto="Cambialo solo se il pezzo ha già un'etichetta con un altro codice"
        value={codice}
        onChange={(e) => setCodice(e.target.value.toUpperCase())}
        errore={errori.codice}
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
      />
      <div className="grid grid-cols-2 gap-2">
        <Pulsante variante="fantasma" onClick={chiudi}>
          Annulla
        </Pulsante>
        <Pulsante type="submit" caricamento={modifica.isPending}>
          Salva
        </Pulsante>
      </div>
    </form>
  )
}

/** Dismettere (venduto, rotto senza rimedio…) o rimettere in servizio */
function Servizio({ pezzo }: { pezzo: PezzoConArticolo }) {
  const online = useOnline()
  const cambia = useCambiaServizioPezzo(pezzo.id)
  const dismesso = pezzo.stato === 'dismesso'

  async function esegui() {
    const domanda = dismesso
      ? 'Rimettere in servizio questo pezzo? Tornerà disponibile. Motivo (facoltativo):'
      : 'Dismettere questo pezzo? Non sarà più disponibile per i lavori. Motivo (facoltativo):'
    const nota = window.prompt(domanda, '')
    if (nota === null) return // annullato
    try {
      await cambia.mutateAsync({ azione: dismesso ? 'ripristina' : 'dismetti', nota: nota.trim() })
      toast.success(dismesso ? 'Pezzo rimesso in servizio' : 'Pezzo dismesso')
    } catch (err) {
      toast.error('Operazione non riuscita', { description: messaggioErrore(err) })
    }
  }

  // Un pezzo fuori con un lavoro va prima fatto rientrare; uno in manutenzione
  // si dismette chiudendo la riparazione come «non riparabile»
  if (pezzo.stato === 'fuori' || pezzo.stato === 'manutenzione') return null
  return (
    <Pulsante
      variante={dismesso ? 'secondario' : 'fantasma'}
      pieno
      className={dismesso ? '' : 'text-guasto'}
      icona={dismesso ? <ArchiveRestore className="size-5" /> : <Trash2 className="size-5" />}
      caricamento={cambia.isPending}
      disabled={!online}
      onClick={() => void esegui()}
    >
      {dismesso ? 'Rimetti in servizio' : 'Dismetti pezzo'}
    </Pulsante>
  )
}

export function SchedaPezzo() {
  const { id = '' } = useParams()
  const { admin } = useAuth()
  const online = useOnline()
  const pezzo = usePezzo(id)
  const foto = useUrlFoto(pezzo.data?.articolo.foto_path)
  const [modifica, setModifica] = useState(false)

  if (pezzo.isPending) {
    return (
      <>
        <Intestazione titolo="Pezzo" indietro />
        <div className="space-y-4 p-4" role="status" aria-label="Caricamento">
          <div className="h-28 animate-pulse rounded-2xl bg-superficie" />
          <div className="h-40 animate-pulse rounded-2xl bg-superficie" />
        </div>
      </>
    )
  }

  if (pezzo.isError && !pezzo.data) {
    return (
      <>
        <Intestazione titolo="Pezzo" indietro />
        <SchermataErrore errore={pezzo.error} riprova={() => void pezzo.refetch()} />
      </>
    )
  }

  const p = pezzo.data
  if (!p) {
    return (
      <>
        <Intestazione titolo="Pezzo" indietro />
        <StatoVuoto icona={<PackageX />} titolo="Pezzo non trovato" testo="Potrebbe essere stato eliminato." />
      </>
    )
  }

  const stato = STATI_PEZZO[p.stato]
  const descrizione = descrizioneArticolo(p.articolo)

  return (
    <>
      <Intestazione titolo={p.codice} sottotitolo={p.articolo.nome} indietro />
      <div className="space-y-4 p-4">
        <Scheda>
          <p className="font-mono text-3xl font-bold tracking-tight">{p.codice}</p>
          <div className="mt-3">
            <BadgeStato colore={stato.colore} etichetta={stato.etichetta} />
          </div>
          {p.note && <p className="mt-3 rounded-xl bg-superficie-2 p-3 text-sm">{p.note}</p>}
        </Scheda>

        <Link
          to={`/inventario/${p.articolo.id}`}
          className="flex min-h-16 items-center gap-3 rounded-2xl bg-superficie px-3 py-2 active:bg-superficie-2"
        >
          <Miniatura url={foto.data} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{p.articolo.nome}</p>
            <p className="truncate text-sm text-testo-tenue">
              <span className="font-mono">{p.articolo.codice_interno}</span>
              {descrizione && ` · ${descrizione}`}
            </p>
          </div>
          <span className="text-sm text-primario">Articolo</span>
          <ChevronRight className="size-4 shrink-0 text-testo-tenue/50" strokeWidth={2.6} />
        </Link>

        <Scheda
          titolo="Dettagli"
          azione={
            !modifica && admin && (
              <Pulsante
                variante="fantasma"
                className="-my-2 -mr-3 text-primario"
                icona={<Pencil className="size-4" />}
                disabled={!online}
                onClick={() => setModifica(true)}
              >
                Modifica
              </Pulsante>
            )
          }
        >
          {modifica ? (
            <ModificaPezzo pezzo={p} chiudi={() => setModifica(false)} />
          ) : (
            <Dettagli
              righe={[
                [
                  'Numero di serie',
                  p.numero_serie ? (
                    <span key="seriale" className="font-mono">
                      {p.numero_serie}
                    </span>
                  ) : (
                    'Non inserito'
                  ),
                ],
                ['Categoria', p.articolo.categoria.nome],
                // Se il pezzo non ha un'ubicazione sua, sta dove sta l'articolo
                ['Ubicazione', (p.ubicazione ?? p.articolo.ubicazione)?.nome],
                ['Acquistato il', p.data_acquisto ? formatData(p.data_acquisto) : null],
              ]}
            />
          )}
        </Scheda>

        {p.stato === 'fuori' && <DovePezzo pezzoId={p.id} />}
        <GuastoPezzo pezzo={p} />

        <CodiceQR codice={p.codice} descrizione={p.articolo.nome} />

        <Storico tipo="pezzo" id={p.id} />

        {admin && <Servizio pezzo={p} />}
      </div>
    </>
  )
}
