import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App'
import './index.css'

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <App />
  </StrictMode>
)

// A built front page arrives with its text in place, which the app takes over rather
// than draws again. Every other page arrives empty (see `index.html`).
if (root.hasChildNodes()) hydrateRoot(root, app)
else createRoot(root).render(app)
