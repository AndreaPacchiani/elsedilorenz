import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { attivaTocco } from './lib/animazioni'
import './index.css'

// Effetto "pressione" dei pulsanti in tutta l'app (GSAP)
attivaTocco()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
