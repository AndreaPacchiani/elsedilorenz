/**
 * Conferma a ogni scansione: vibrazione e suono breve, diversi per esito,
 * così non serve guardare lo schermo mentre si scarica il bancale.
 *   ok     → un bip acuto
 *   gia    → un bip leggero e basso (già letto: niente doppio conteggio)
 *   avviso → due bip medi (non era in questo lavoro, già tutti caricati…)
 *   errore → un suono grave e lungo (codice sconosciuto, errore)
 */
export type Segnale = 'ok' | 'gia' | 'avviso' | 'errore'

const SUONI: Record<Segnale, { note: number[]; durata: number; volume: number }> = {
  ok: { note: [1320], durata: 0.09, volume: 0.18 },
  gia: { note: [660], durata: 0.06, volume: 0.08 },
  avviso: { note: [880, 880], durata: 0.08, volume: 0.16 },
  errore: { note: [220], durata: 0.35, volume: 0.2 },
}

const VIBRAZIONI: Record<Segnale, number | number[]> = {
  ok: 60,
  gia: 20,
  avviso: [60, 80, 60],
  errore: [250],
}

let audio: AudioContext | null = null

function contesto(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
  return audio
}

export function segnala(tipo: Segnale) {
  navigator.vibrate?.(VIBRAZIONI[tipo])
  const ctx = contesto()
  if (!ctx) return
  const { note, durata, volume } = SUONI[tipo]
  note.forEach((frequenza, i) => {
    const inizio = ctx.currentTime + i * (durata + 0.05)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = tipo === 'errore' ? 'square' : 'sine'
    osc.frequency.value = frequenza
    gain.gain.setValueAtTime(volume, inizio)
    gain.gain.exponentialRampToValueAtTime(0.0001, inizio + durata)
    osc.connect(gain).connect(ctx.destination)
    osc.start(inizio)
    osc.stop(inizio + durata + 0.02)
  })
}

/** Da chiamare a un tocco dell'utente: su iPhone l'audio parte solo dopo un gesto */
export function sbloccaAudio() {
  contesto()
}
