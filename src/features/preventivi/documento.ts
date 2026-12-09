import { formatData, formatDataOra, formatEuro, formatNumero } from '../../lib/format'
import type { Impostazioni } from '../../types/database'
import { calcolaTotali, importoRiga, numeroPreventivo, type Totali } from './calcolo'
import type { PreventivoCompleto } from './dati'

/**
 * Contenuto del preventivo stampato, già in testo: lo usano sia l'anteprima
 * a schermo sia il PDF, così sono sempre uguali.
 */
export type Documento = {
  titolo: string
  nomeFile: string
  azienda: { nome: string; righe: string[] }
  dataEValidita: string
  cliente: { nome: string; righe: string[] } | null
  evento: string[]
  righe: { descrizione: string; quantita: string; prezzo: string; importo: string }[]
  intestazioneImporto: string
  durata: string
  totali: { etichetta: string; valore: string; forte?: boolean }[]
  note: string | null
  condizioni: string | null
  pagamento: string | null
  numeri: Totali
}

function giorniTesto(n: number): string {
  return `${formatNumero(n)} ${n === 1 ? 'giorno' : 'giorni'}`
}

export function creaDocumento(p: PreventivoCompleto, imp: Impostazioni | null | undefined): Documento {
  const totali = calcolaTotali(p)
  const c = p.cliente
  const l = p.lavoro
  const coeff = Number(p.coefficiente)

  const azienda = {
    nome: imp?.ragione_sociale?.trim() || 'La tua azienda',
    righe: [
      ...(imp?.indirizzo?.split('\n') ?? []),
      [imp?.partita_iva && `P.IVA ${imp.partita_iva}`, imp?.codice_fiscale && imp.codice_fiscale !== imp.partita_iva && `C.F. ${imp.codice_fiscale}`]
        .filter(Boolean)
        .join(' · '),
      [imp?.telefono && `Tel. ${imp.telefono}`, imp?.email].filter(Boolean).join(' · '),
      imp?.sito ?? '',
    ].filter((r) => r.trim()),
  }

  const cliente = c
    ? {
        nome: c.ragione_sociale,
        righe: [
          ...(c.indirizzo?.split('\n') ?? []),
          c.partita_iva ? `P.IVA ${c.partita_iva}` : '',
          c.codice_fiscale && c.codice_fiscale !== c.partita_iva ? `C.F. ${c.codice_fiscale}` : '',
          c.referente ? `Alla c.a. di ${c.referente}` : '',
          c.email ?? '',
        ].filter((r) => r.trim()),
      }
    : null

  const evento = [
    l.nome,
    l.luogo ?? '',
    l.data_evento
      ? `Evento: ${formatData(l.data_evento)}${l.data_evento_fine ? ` – ${formatData(l.data_evento_fine)}` : ''}`
      : '',
    `Noleggio: dal ${formatDataOra(l.data_uscita)} al ${formatDataOra(l.data_rientro_prevista)}`,
  ].filter(Boolean)

  // "3 giorni di noleggio, al prezzo di 2 giorni": il vantaggio si vede
  const durata =
    Math.abs(coeff - p.giorni) < 0.001
      ? `Durata del noleggio: ${giorniTesto(p.giorni)}.`
      : `Durata del noleggio: ${giorniTesto(p.giorni)}, al prezzo di ${giorniTesto(coeff)}.`

  const righeTotali: Documento['totali'] = [{ etichetta: 'Totale listino', valore: formatEuro(totali.listino) }]
  if (Math.abs(totali.sconto) >= 0.005) {
    righeTotali.push({
      etichetta: totali.sconto > 0 ? (totali.prezzoManuale ? 'Sconto riservato' : `Sconto ${formatNumero(Number(p.sconto_percentuale))}%`) : 'Adeguamento',
      valore: `${totali.sconto > 0 ? '−' : '+'} ${formatEuro(Math.abs(totali.sconto))}`,
    })
  }
  righeTotali.push(
    { etichetta: 'Imponibile', valore: formatEuro(totali.imponibile) },
    { etichetta: `IVA ${formatNumero(Number(p.iva_percentuale))}%`, valore: formatEuro(totali.iva) },
    { etichetta: 'Totale', valore: formatEuro(totali.totale), forte: true },
  )

  const pulito = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return {
    titolo: `Preventivo N. ${numeroPreventivo(p)}`,
    nomeFile: `Preventivo-${p.numero}-${p.anno}${c ? `-${pulito(c.ragione_sociale).slice(0, 40)}` : ''}.pdf`,
    azienda,
    dataEValidita: `Data ${formatData(p.data)}${p.valido_fino ? ` · Valido fino al ${formatData(p.valido_fino)}` : ''}`,
    cliente,
    evento,
    righe: p.righe.map((r) => ({
      descrizione: r.descrizione,
      quantita: formatNumero(r.quantita),
      prezzo: formatEuro(Number(r.prezzo_giorno)),
      importo: formatEuro(importoRiga(r, coeff)),
    })),
    intestazioneImporto: `Importo (${giorniTesto(p.giorni)})`,
    durata,
    totali: righeTotali,
    note: p.note,
    condizioni: p.condizioni,
    pagamento: imp?.iban ? `Pagamento con bonifico · IBAN ${imp.iban}` : null,
    numeri: totali,
  }
}
