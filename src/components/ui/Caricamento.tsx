import { LoaderCircle } from 'lucide-react'

/** Schermata di attesa a tutto schermo (es. mentre si verifica il login) */
export function SchermataCaricamento({ testo = 'Caricamento…' }: { testo?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 text-testo-tenue" role="status">
      <img src="/logo.svg" alt="" className="size-16 rounded-2xl" />
      <LoaderCircle className="size-6 animate-spin" aria-hidden />
      <span>{testo}</span>
    </div>
  )
}
