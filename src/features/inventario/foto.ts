import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { chiaviInventario } from './dati'

/**
 * Foto degli articoli.
 * articoli.foto_path contiene:
 * - un percorso nel bucket privato "foto" (foto scattata o caricata), es. articoli/<id>/1733740000000.jpg
 * - oppure un link https a un'immagine online (es. la foto ufficiale sul sito del produttore)
 *
 * Il bucket è privato: per mostrare una foto serve un link firmato
 * temporaneo, che dura un'ora.
 */

const BUCKET = 'foto'
const DURATA_LINK_S = 60 * 60
const LATO_MASSIMO = 1600 // px: nitida sul telefono, pochi KB da caricare

export function eLinkEsterno(percorso: string | null | undefined): boolean {
  return !!percorso && /^https?:\/\//i.test(percorso)
}

/** Link per mostrare una singola foto */
export function useUrlFoto(percorso: string | null | undefined) {
  return useQuery({
    queryKey: ['foto', percorso],
    enabled: !!percorso,
    staleTime: (DURATA_LINK_S - 10 * 60) * 1000, // rinnova il link prima che scada
    gcTime: (DURATA_LINK_S - 5 * 60) * 1000,
    queryFn: async () => {
      if (eLinkEsterno(percorso)) return percorso!
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(percorso!, DURATA_LINK_S)
      if (error) throw error
      return data.signedUrl
    },
  })
}

/** Link per tante foto insieme (anteprime dell'elenco): una sola richiesta */
export function useUrlFotoElenco(percorsi: string[]) {
  const interni = [...new Set(percorsi.filter((p) => !eLinkEsterno(p)))].sort()
  const firmati = useQuery({
    queryKey: ['foto-elenco', interni],
    enabled: interni.length > 0,
    staleTime: (DURATA_LINK_S - 10 * 60) * 1000,
    gcTime: (DURATA_LINK_S - 5 * 60) * 1000,
    placeholderData: (precedenti) => precedenti,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(interni, DURATA_LINK_S)
      if (error) throw error
      const mappa: Record<string, string> = {}
      for (const r of data) if (r.path && r.signedUrl) mappa[r.path] = r.signedUrl
      return mappa
    },
  })
  return (percorso: string | null | undefined): string | undefined => {
    if (!percorso) return undefined
    if (eLinkEsterno(percorso)) return percorso
    return firmati.data?.[percorso]
  }
}

/** Rimpicciolisce la foto e la converte in JPEG prima di caricarla */
export async function preparaImmagine(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    const scala = Math.min(1, LATO_MASSIMO / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scala)
    canvas.height = Math.round(img.naturalHeight * scala)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Il telefono non riesce a elaborare la foto')
    // sfondo bianco: le immagini PNG trasparenti dei produttori non diventano nere
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.82))
    if (!blob) throw new Error('Il telefono non riesce a elaborare la foto')
    return blob
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('Il telefono')) throw e
    throw new Error('Formato non supportato: prova con una foto JPEG o PNG')
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function salvaPercorso(articoloId: string, percorso: string | null) {
  const { error } = await supabase.from('articoli').update({ foto_path: percorso }).eq('id', articoloId)
  if (error) throw error
}

/** Elimina dal bucket la foto precedente (se era caricata da noi e non un link) */
async function eliminaVecchia(vecchio: string | null) {
  if (vecchio && !eLinkEsterno(vecchio)) {
    // se non riesce resta solo un file orfano: non blocca l'operazione
    await supabase.storage.from(BUCKET).remove([vecchio])
  }
}

type Cambio =
  | { tipo: 'file'; file: File }
  | { tipo: 'link'; link: string }
  | { tipo: 'rimuovi' }

/** Carica, sostituisce o rimuove la foto di un articolo */
export function useCambiaFoto(articoloId: string, fotoAttuale: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (cambio: Cambio) => {
      if (cambio.tipo === 'file') {
        const blob = await preparaImmagine(cambio.file)
        const percorso = `articoli/${articoloId}/${Date.now()}.jpg`
        const { error } = await supabase.storage
          .from(BUCKET)
          .upload(percorso, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
        if (error) throw error
        try {
          await salvaPercorso(articoloId, percorso)
        } catch (e) {
          await supabase.storage.from(BUCKET).remove([percorso])
          throw e
        }
      } else if (cambio.tipo === 'link') {
        await salvaPercorso(articoloId, cambio.link)
      } else {
        await salvaPercorso(articoloId, null)
      }
      await eliminaVecchia(fotoAttuale)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chiaviInventario.tutto }),
  })
}

/** Ricerca immagini con marca e modello, per trovare la foto ufficiale */
export function linkRicercaFoto(testo: string): string {
  return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(testo)}`
}

/**
 * Le immagini di Thomann e di Supabase permettono il caricamento "CORS":
 * così il service worker può salvarle sul telefono e mostrarle offline.
 * Per gli altri siti non si chiede (l'immagine non si caricherebbe).
 */
export function crossOriginPer(url: string | undefined): 'anonymous' | undefined {
  return url && /^https:\/\/([^/]+\.)?(static-thomann\.de|supabase\.co)\//i.test(url) ? 'anonymous' : undefined
}
