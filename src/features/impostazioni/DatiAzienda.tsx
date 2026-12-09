import { useMutation } from '@tanstack/react-query'
import { Building2, ImagePlus, Trash2 } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Intestazione } from '../../components/layout/Intestazione'
import { AreaTesto } from '../../components/ui/AreaTesto'
import { Campo } from '../../components/ui/Campo'
import { Pulsante } from '../../components/ui/Pulsante'
import { Scheda } from '../../components/ui/Scheda'
import { formatEuro, formatNumero } from '../../lib/format'
import { leggiNumero, testoNumero } from '../../lib/numeri'
import { useOnline } from '../../lib/online'
import { supabase } from '../../lib/supabase'
import { useConfermaUscita } from '../../lib/useConfermaUscita'
import type { Impostazioni } from '../../types/database'
import { messaggioErrore } from '../inventario/azioni'
import { preparaImmagine, useUrlFoto } from '../inventario/foto'
import { SchermataErrore } from '../inventario/SchermataErrore'
import { coefficientePer } from '../preventivi/calcolo'
import { useImpostazioni, useSalvaImpostazioni } from '../preventivi/dati'

function Logo({ percorso }: { percorso: string | null }) {
  const url = useUrlFoto(percorso)
  const salva = useSalvaImpostazioni()
  const online = useOnline()
  const input = useRef<HTMLInputElement>(null)

  const carica = useMutation({
    mutationFn: async (file: File) => {
      const blob = await preparaImmagine(file)
      const nuovo = `azienda/logo-${Date.now()}.jpg`
      const { error } = await supabase.storage.from('foto').upload(nuovo, blob, { contentType: 'image/jpeg' })
      if (error) throw error
      await salva.mutateAsync({ logo_path: nuovo })
      if (percorso) await supabase.storage.from('foto').remove([percorso])
    },
    onSuccess: () => toast.success('Logo salvato'),
    onError: (e) => toast.error(`Logo non salvato: ${messaggioErrore(e)}`),
  })
  const togli = useMutation({
    mutationFn: async () => {
      await salva.mutateAsync({ logo_path: null })
      if (percorso) await supabase.storage.from('foto').remove([percorso])
    },
    onSuccess: () => toast.success('Logo tolto'),
    onError: (e) => toast.error(messaggioErrore(e)),
  })

  return (
    <div className="flex items-center gap-4">
      <div className="flex h-20 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-bordo bg-white">
        {url.data ? <img src={url.data} alt="Logo" className="max-h-full max-w-full object-contain" /> : <Building2 className="size-8 text-slate-400" />}
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) carica.mutate(f)
          }}
        />
        <Pulsante variante="secondario" icona={<ImagePlus className="size-5" />} caricamento={carica.isPending} disabled={!online} onClick={() => input.current?.click()}>
          {percorso ? 'Cambia logo' : 'Carica logo'}
        </Pulsante>
        {percorso && (
          <Pulsante variante="fantasma" icona={<Trash2 className="size-5" />} caricamento={togli.isPending} disabled={!online} onClick={() => togli.mutate()}>
            Togli
          </Pulsante>
        )}
      </div>
    </div>
  )
}

function Modulo({ imp }: { imp: Impostazioni }) {
  const online = useOnline()
  const salva = useSalvaImpostazioni()
  const [v, setV] = useState({
    ragione_sociale: imp.ragione_sociale,
    indirizzo: imp.indirizzo ?? '',
    partita_iva: imp.partita_iva ?? '',
    codice_fiscale: imp.codice_fiscale ?? '',
    telefono: imp.telefono ?? '',
    email: imp.email ?? '',
    sito: imp.sito ?? '',
    iban: imp.iban ?? '',
    iva: testoNumero(imp.iva_percentuale),
    validita: String(imp.validita_giorni),
    condizioni: imp.condizioni ?? '',
    coefficienti: imp.coefficienti.map(testoNumero),
    extra: testoNumero(imp.coeff_giorno_extra),
  })
  const [iniziale] = useState(() => JSON.stringify(v))
  const modificato = JSON.stringify(v) !== iniziale
  const { consenti } = useConfermaUscita(modificato)
  const campo = (k: keyof typeof v) => ({
    value: v[k] as string,
    onChange: (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value })),
  })

  const coeff = v.coefficienti.map((c) => leggiNumero(c))
  const extra = leggiNumero(v.extra)
  const coeffValidi = coeff.every((c) => c !== null && !Number.isNaN(c) && c > 0) && extra !== null && !Number.isNaN(extra) && extra >= 0
  const regole = coeffValidi ? { coefficienti: coeff as number[], coeff_giorno_extra: extra! } : null

  function invia(e: FormEvent) {
    e.preventDefault()
    const iva = leggiNumero(v.iva)
    const validita = Number(v.validita)
    if (iva === null || Number.isNaN(iva) || iva < 0 || iva > 100) return void toast.error('IVA non valida')
    if (!Number.isInteger(validita) || validita < 1) return void toast.error('Validità non valida')
    if (!regole) return void toast.error('Controlla i coefficienti: numeri maggiori di zero')
    const t = (s: string) => s.trim() || null
    salva.mutate(
      {
        ragione_sociale: v.ragione_sociale.trim(),
        indirizzo: t(v.indirizzo),
        partita_iva: t(v.partita_iva),
        codice_fiscale: t(v.codice_fiscale)?.toUpperCase() ?? null,
        telefono: t(v.telefono),
        email: t(v.email),
        sito: t(v.sito),
        iban: t(v.iban)?.replace(/\s+/g, '').toUpperCase() ?? null,
        iva_percentuale: iva,
        validita_giorni: validita,
        condizioni: t(v.condizioni),
        coefficienti: regole.coefficienti,
        coeff_giorno_extra: regole.coeff_giorno_extra,
      },
      {
        onSuccess: () => {
          consenti()
          toast.success('Dati azienda salvati')
        },
        onError: (er) => toast.error(`Non salvati: ${messaggioErrore(er)}`),
      },
    )
  }

  return (
    <form onSubmit={invia} className="space-y-4 p-4" noValidate>
      <Scheda titolo="Logo">
        <Logo percorso={imp.logo_path} />
        <p className="mt-3 text-sm text-testo-tenue">Compare in alto a sinistra nei preventivi. Meglio su sfondo bianco.</p>
      </Scheda>

      <Scheda titolo="Intestazione dei preventivi" className="space-y-4">
        <Campo etichetta="Ragione sociale" {...campo('ragione_sociale')} autoCapitalize="words" />
        <AreaTesto etichetta="Indirizzo" rows={2} {...campo('indirizzo')} placeholder={'Via Roma 1\n20100 Milano (MI)'} />
        <div className="grid grid-cols-2 gap-3">
          <Campo etichetta="Partita IVA" inputMode="numeric" {...campo('partita_iva')} />
          <Campo etichetta="Codice fiscale" {...campo('codice_fiscale')} autoCapitalize="characters" />
          <Campo etichetta="Telefono" type="tel" {...campo('telefono')} />
          <Campo etichetta="Email" type="email" autoCapitalize="off" {...campo('email')} />
        </div>
        <Campo etichetta="Sito" autoCapitalize="off" {...campo('sito')} />
        <Campo etichetta="IBAN (per il pagamento)" autoCapitalize="characters" {...campo('iban')} />
      </Scheda>

      <Scheda titolo="Regole" className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Campo etichetta="IVA %" inputMode="decimal" {...campo('iva')} />
          <Campo etichetta="Validità (giorni)" inputMode="numeric" {...campo('validita')} />
        </div>
        <AreaTesto etichetta="Condizioni predefinite" rows={5} {...campo('condizioni')} aiuto="Copiate in ogni nuovo preventivo, dove puoi cambiarle." />
      </Scheda>

      <Scheda titolo="Coefficienti per più giorni">
        <p className="mb-3 text-sm text-testo-tenue">
          Quanti giorni si pagano per un noleggio di N giorni. Esempio: con 2,5 per 4 giorni, un faro da 30 €/giorno costa 75 €.
        </p>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {v.coefficienti.map((c, i) => (
            <label key={i} className="block">
              <span className="mb-1 block text-center text-xs font-medium text-testo-tenue">{i + 1} g</span>
              <input
                inputMode="decimal"
                value={c}
                onChange={(e) => setV((x) => ({ ...x, coefficienti: x.coefficienti.map((y, j) => (j === i ? e.target.value : y)) }))}
                className="h-12 w-full rounded-xl border border-transparent bg-superficie-2 text-center font-semibold tabular-nums outline-none focus:border-primario"
              />
            </label>
          ))}
          <label className="block">
            <span className="mb-1 block text-center text-xs font-medium text-testo-tenue">+1 g oltre</span>
            <input
              inputMode="decimal"
              {...campo('extra')}
              className="h-12 w-full rounded-xl border border-transparent bg-superficie-2 text-center font-semibold tabular-nums outline-none focus:border-primario"
            />
          </label>
        </div>
        {regole ? (
          <p className="mt-3 text-sm text-testo-tenue">
            Esempi con 100 €/giorno: {[1, 3, 7, 10, 14].map((g) => `${g} g = ${formatEuro(100 * coefficientePer(g, regole))}`).join(' · ')}.
            {' '}10 giorni = coefficiente {formatNumero(coefficientePer(10, regole))}.
          </p>
        ) : (
          <p className="mt-3 text-sm text-guasto">Ogni coefficiente deve essere un numero maggiore di zero.</p>
        )}
      </Scheda>

      <Pulsante type="submit" grande pieno caricamento={salva.isPending} disabled={!online || !modificato}>
        {!online ? 'Serve la connessione per salvare' : modificato ? 'Salva' : 'Salvato'}
      </Pulsante>
    </form>
  )
}

export function DatiAzienda() {
  const impostazioni = useImpostazioni()
  return (
    <>
      <Intestazione titolo="Dati azienda" sottotitolo="Preventivi e listino" indietro />
      {impostazioni.isError && !impostazioni.data ? (
        <SchermataErrore errore={impostazioni.error} riprova={() => void impostazioni.refetch()} />
      ) : impostazioni.data === null ? (
        <p className="m-4 rounded-xl bg-fuori/15 p-4 text-fuori">Esegui lo script 0003_lavori_preventivi.sql in Supabase (vedi README).</p>
      ) : impostazioni.data ? (
        <Modulo imp={impostazioni.data} />
      ) : (
        <div className="m-4 h-64 animate-pulse rounded-2xl bg-superficie" />
      )}
    </>
  )
}
