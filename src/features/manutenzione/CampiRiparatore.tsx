import { useState } from 'react'
import { Campo } from '../../components/ui/Campo'
import { Chips } from '../../components/ui/Chips'
import { Selezione } from '../../components/ui/Selezione'
import type { DatiRiparatore } from './dati'
import { useFornitori } from './dati'

type Scelta = '' | 'interno' | 'esterno'

/** Valore speciale del menu laboratori: nome scritto a mano */
const ALTRO = 'altro'

/**
 * Chi ripara: da decidere, interno (nome del tecnico) o esterno
 * (un fornitore in anagrafica, oppure un nome scritto a mano).
 */
export function CampiRiparatore({ valore, cambia }: { valore: DatiRiparatore; cambia: (v: DatiRiparatore) => void }) {
  const fornitori = useFornitori()
  const tipo: Scelta = valore.riparatore_tipo ?? ''
  // menu: un fornitore, oppure "altro" per un nome libero (sempre, se non ci sono fornitori)
  const [altro, setAltro] = useState(!valore.laboratorio_id && !!valore.riparatore_nome)
  const sceltaLab = valore.laboratorio_id ?? (altro || !fornitori.data?.length ? ALTRO : '')

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 text-sm font-medium text-testo-tenue">Chi lo ripara</p>
        <Chips<Scelta>
          etichetta="Chi lo ripara"
          valore={tipo}
          cambia={(t) => {
            // cambiando tipo si ricomincia: il tecnico interno non è un laboratorio
            setAltro(false)
            cambia({ riparatore_tipo: t || null, riparatore_nome: null, laboratorio_id: null })
          }}
          opzioni={[
            { valore: '', etichetta: 'Da decidere' },
            { valore: 'interno', etichetta: 'Noi (interno)' },
            { valore: 'esterno', etichetta: 'Laboratorio esterno' },
          ]}
        />
      </div>

      {tipo === 'interno' && (
        <Campo
          etichetta="Tecnico (facoltativo)"
          placeholder="es. Marco"
          value={valore.riparatore_nome ?? ''}
          onChange={(e) => cambia({ ...valore, riparatore_nome: e.target.value || null })}
        />
      )}

      {tipo === 'esterno' && (
        <>
          {!!fornitori.data?.length && (
            <Selezione
              etichetta="Laboratorio"
              aiuto="I laboratori sono i fornitori in Clienti e fornitori"
              value={sceltaLab}
              onChange={(e) => {
                const v = e.target.value
                setAltro(v === ALTRO)
                cambia({ ...valore, laboratorio_id: v && v !== ALTRO ? v : null, riparatore_nome: v === ALTRO ? (valore.riparatore_nome ?? '') : null })
              }}
            >
              <option value="">Scegli…</option>
              {fornitori.data.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.ragione_sociale}
                </option>
              ))}
              <option value={ALTRO}>Un altro (scrivi il nome)</option>
            </Selezione>
          )}
          {sceltaLab === ALTRO && (
            <Campo
              etichetta="Nome del laboratorio"
              placeholder="es. Assistenza Rossi"
              value={valore.riparatore_nome ?? ''}
              onChange={(e) => cambia({ ...valore, laboratorio_id: null, riparatore_nome: e.target.value })}
            />
          )}
        </>
      )}
    </div>
  )
}
