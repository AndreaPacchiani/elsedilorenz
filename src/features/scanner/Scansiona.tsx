import { colMouse } from '../../lib/mouse'
import { useQueryClient } from '@tanstack/react-query'
import { CircleCheck, ClipboardList, Package, X } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { Chips } from '../../components/ui/Chips'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { messaggioErrore } from '../inventario/azioni'
import { chiaviInventario, risolviCodice } from '../inventario/dati'
import { chiama, doveEPezzo, type Dove } from '../uscite/dati'
import { CampoCodice, Lettore } from './Lettore'
import { segnala, sbloccaAudio } from './segnali'

/** Cosa fare col codice letto: aprire la scheda o segnalare un guasto */
type Azione = 'scheda' | 'guasto'

/** Pezzo letto che è fuori con un lavoro (o mancante): azione rapida */
type Rapido = { pezzoId: string; codice: string; dove: Dove }

function PannelloRapido({ rapido: r, chiudi }: { rapido: Rapido; chiudi: () => void }) {
  const naviga = useNavigate()
  const queryClient = useQueryClient()
  const [occupato, setOccupato] = useState(false)
  const mancante = r.dove.stato === 'mancante'

  async function rientra() {
    setOccupato(true)
    try {
      await chiama('rientra_pezzo', { p_lavoro_id: r.dove.lavoro_id, p_pezzo_id: r.pezzoId })
      segnala('ok')
      toast.success(`${r.codice} ${mancante ? 'ritrovato' : 'rientrato'}`, { description: `#${r.dove.numero} ${r.dove.nome}` })
      void queryClient.invalidateQueries({ queryKey: ['lavori'] })
      void queryClient.invalidateQueries({ queryKey: chiaviInventario.tutto })
      chiudi()
    } catch (e) {
      segnala('errore')
      toast.error('Non riuscito', { description: messaggioErrore(e) })
    } finally {
      setOccupato(false)
    }
  }

  return (
    <div role="dialog" aria-label={`Pezzo ${r.codice}`} className={`rounded-2xl border p-4 ${mancante ? 'border-guasto/45 bg-guasto/10' : 'border-fuori/45 bg-fuori/10'}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-lg font-bold">{r.codice}</p>
          <p className="text-sm">
            {mancante ? 'Risulta mancante da' : 'È fuori con'}{' '}
            <span className="font-semibold">
              #{r.dove.numero} {r.dove.nome}
            </span>
          </p>
        </div>
        <button type="button" onClick={chiudi} aria-label="Chiudi" className="-m-1 flex size-10 items-center justify-center rounded-full text-testo-tenue active:bg-superficie">
          <X className="size-5" />
        </button>
      </div>
      <div className="mt-3 space-y-2">
        <Pulsante grande pieno icona={<CircleCheck className="size-5" />} caricamento={occupato} onClick={() => void rientra()}>
          {mancante ? 'Ritrovato' : 'Segna rientrato'}
        </Pulsante>
        <div className="grid grid-cols-2 gap-2">
          <Pulsante variante="secondario" icona={<Package className="size-5" />} onClick={() => naviga(`/inventario/pezzo/${r.pezzoId}`)}>
            Scheda
          </Pulsante>
          <Pulsante variante="secondario" icona={<ClipboardList className="size-5" />} onClick={() => naviga(`/lavori/${r.dove.lavoro_id}`)}>
            #{r.dove.numero}
          </Pulsante>
        </div>
      </div>
    </div>
  )
}

export function Scansiona() {
  const naviga = useNavigate()
  const queryClient = useQueryClient()
  const [parametri, setParametri] = useSearchParams()
  const azione: Azione = parametri.get('azione') === 'guasto' ? 'guasto' : 'scheda'
  const [rapido, setRapido] = useState<Rapido | null>(null)

  /** Cerca il codice e lo apre (o propone l'azione rapida); false se sconosciuto */
  const apri = useCallback(
    async (codice: string): Promise<boolean> => {
      const risultato = await risolviCodice(queryClient, codice)
      if (!risultato) return false
      if (azione === 'guasto') {
        navigator.vibrate?.(60)
        naviga(`/riparazioni/nuova?${risultato.tipo}=${risultato.id}`)
        return true
      }
      if (risultato.tipo === 'pezzo' && navigator.onLine) {
        // fuori con un lavoro o mancante? Si propone di segnarlo rientrato
        const dove = await doveEPezzo(risultato.id).catch(() => null)
        if (dove && (dove.stato === 'mancante' || dove.stato_lavoro === 'fuori')) {
          segnala('avviso')
          setRapido({ pezzoId: risultato.id, codice: codice.trim().toUpperCase(), dove })
          return true
        }
      }
      navigator.vibrate?.(60)
      naviga(risultato.tipo === 'pezzo' ? `/inventario/pezzo/${risultato.id}` : `/inventario/${risultato.id}`)
      return true
    },
    [naviga, queryClient, azione],
  )

  const daFotocamera = useCallback(
    async (codice: string) => {
      const trovato = await apri(codice)
      if (!trovato) toast.warning('Codice non trovato', { description: codice, id: 'codice-sconosciuto' })
    },
    [apri],
  )

  async function daCampo(codice: string) {
    sbloccaAudio()
    const trovato = await apri(codice)
    if (!trovato) toast.error('Codice non trovato', { description: codice })
    return trovato // false = il campo resta compilato per correggerlo
  }

  return (
    <>
      <Intestazione
        titolo={azione === 'guasto' ? 'Segnala guasto' : 'Scansiona'}
        sottotitolo={azione === 'guasto' ? 'Inquadra il QR del pezzo guasto' : 'Inquadra il QR o il codice a barre del pezzo'}
      />
      <div className="flex flex-col gap-4 p-4">
        <Chips<Azione>
          etichetta="Cosa fare col codice letto"
          valore={azione}
          cambia={(a) => setParametri(a === 'guasto' ? { azione: a } : {}, { replace: true })}
          opzioni={[
            { valore: 'scheda', etichetta: 'Apri la scheda' },
            { valore: 'guasto', etichetta: 'Segnala guasto' },
          ]}
        />

        <Lettore onCodice={daFotocamera} pausa={!!rapido} />

        {rapido && <PannelloRapido rapido={rapido} chiudi={() => setRapido(null)} />}

        {/* al computer si scrive o si usa la pistola: il campo sta sopra la fotocamera */}
        <Scheda titolo={colMouse ? 'Scrivi il codice o usa la pistola' : 'Oppure scrivi il codice'} className="lg:order-first">
          <CampoCodice onCodice={daCampo} />
          <p className="mt-2 text-sm text-testo-tenue">Funziona anche con una pistola per codici a barre: {colMouse ? 'clicca' : 'tocca'} il campo e spara.</p>
        </Scheda>
      </div>
    </>
  )
}
