import "./fonts.css";
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './parallax.css'
import { initParallax } from './utils/parallax'
import App from './App.jsx'
import TextSizeButton from './components/TextSizeButton.jsx'


initParallax()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <TextSizeButton />
  </StrictMode>,
)
