import { ScanLine } from 'lucide-react'
import { Intestazione } from '../../components/layout/Intestazione'
import { StatoVuoto } from '../../components/ui/StatoVuoto'

export function Scansiona() {
  return (
    <>
      <Intestazione titolo="Scansiona" />
      <StatoVuoto
        icona={<ScanLine />}
        titolo="In arrivo nello step 2"
        testo="Inquadra il QR di un pezzo per aprirne la scheda. Durante uscita e rientro la scansione segnerà il materiale caricato o rientrato."
      />
    </>
  )
}
