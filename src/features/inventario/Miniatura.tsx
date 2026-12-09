import { Package } from 'lucide-react'
import { useState } from 'react'
import { crossOriginPer } from './foto'

/** Piccola foto quadrata per gli elenchi; se manca, un'icona */
export function Miniatura({ url, className = 'size-14' }: { url?: string; className?: string }) {
  const [errore, setErrore] = useState<string>()
  const mostra = url && errore !== url

  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl ${mostra ? 'bg-white' : 'bg-superficie-2'} ${className}`}>
      {mostra ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          crossOrigin={crossOriginPer(url)}
          className="size-full object-contain"
          onError={() => setErrore(url)}
        />
      ) : (
        <Package className="size-6 text-testo-tenue/70" aria-hidden />
      )}
    </span>
  )
}
