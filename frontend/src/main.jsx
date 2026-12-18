import "./fonts.css";
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './parallax.css'
import './fx.css'
import { initParallax } from './utils/parallax'
import { initSpotlight } from './utils/spotlight'
import App from './App.jsx'
import TextSizeButton from './components/TextSizeButton.jsx'


initParallax()
initSpotlight()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <TextSizeButton />
  </StrictMode>,
)
