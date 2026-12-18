import "./fonts.css";
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './parallax.css'
import './fx.css'
import './calm.css'
import { initCalm } from './utils/calm'
import { initParallax } from './utils/parallax'
import { initSpotlight } from './utils/spotlight'
import App from './App.jsx'
import TextSizeButton from './components/TextSizeButton.jsx'
import CalmButton from './components/CalmButton.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'


initCalm()
initParallax()
initSpotlight()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
    <TextSizeButton />
    <CalmButton />
  </StrictMode>,
)
