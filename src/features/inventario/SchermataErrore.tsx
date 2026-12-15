import { CloudOff, RotateCw, TriangleAlert } from 'lucide-react'
import { StatoVuoto } from '../../components/ui/StatoVuoto'
import { Pulsante } from '../../components/ui/Pulsante'
import { useOnline } from '../../lib/online'
import { messaggioErrore } from './azioni'

/** Messaggio quando i dati non si riescono a leggere, con il pulsante "Riprova" */
export function SchermataErrore({ errore, riprova }: { errore: unknown; riprova: () => void }) {
  const online = useOnline()
  // gli errori di Supabase non sono Error: senza questo si leggeva «[object Object]»
  const dettaglio = typeof errore === 'string' ? errore : errore ? messaggioErrore(errore) : ''
  // La tabella non esiste: lo schema del database non è stato caricato
  const schemaMancante = /relation .* does not exist|could not find the table|schema cache/i.test(dettaglio)

  return (
    <StatoVuoto
      icona={online ? <TriangleAlert /> : <CloudOff />}
      titolo={online ? 'Non riesco a leggere i dati' : 'Sei offline'}
      testo={
        !online
          ? 'Collegati a internet e riprova.'
          : schemaMancante
            ? 'Il database non è aggiornato: esegui in Supabase gli script della cartella supabase/migrations che mancano (vedi README).'
            : `Prova di nuovo tra poco. Se continua, riferisci questo messaggio a chi segue l'app: «${dettaglio || 'errore sconosciuto'}».`
      }
      azione={
        <Pulsante variante="secondario" icona={<RotateCw className="size-5" />} onClick={riprova}>
          Riprova
        </Pulsante>
      }
    />
  )
}
