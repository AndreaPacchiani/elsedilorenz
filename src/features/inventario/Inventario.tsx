import { Package } from 'lucide-react'
import { Intestazione } from '../../components/layout/Intestazione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'

export function Inventario() {
  return (
    <>
      <Intestazione titolo="Inventario" />
      <StatoVuoto
        icona={<Package />}
        titolo="In arrivo nello step 2"
        testo="Qui troverai tutto il materiale: ricerca veloce, filtri per categoria, stato e ubicazione, schede con foto e storico."
      />
    </>
  )
}
