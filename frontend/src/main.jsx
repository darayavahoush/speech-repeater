import "./fonts.css";
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './parallax.css'
import './fx.css'
import './calm.css'
import './drawing.css'
import { initCalm } from './utils/calm'
import { initParallax } from './utils/parallax'
import { initSpotlight } from './utils/spotlight'
import App from './App.jsx'
import TextSizeButton from './components/TextSizeButton.jsx'
import CalmButton from './components/CalmButton.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import BackendBanner from './components/BackendBanner.jsx'
import { installBackendWatch } from './utils/backendWatch'
import { prefetchScreens } from './utils/prefetch'
import { API_BASE } from './utils/config'


initCalm()
initParallax()
initSpotlight()
installBackendWatch(API_BASE)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
    <TextSizeButton />
    <CalmButton />
    <BackendBanner />
  </StrictMode>,
)

prefetchScreens()
