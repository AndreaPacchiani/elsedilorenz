import { ClipboardList } from 'lucide-react'
import { Intestazione } from '../../components/layout/Intestazione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'

export function Lavori() {
  return (
    <>
      <Intestazione titolo="Lavori" />
      <StatoVuoto
        icona={<ClipboardList />}
        titolo="In arrivo nello step 3"
        testo="Eventi e noleggi con il loro materiale, il controllo della disponibilità per date, l'uscita e il rientro."
      />
    </>
  )
}
