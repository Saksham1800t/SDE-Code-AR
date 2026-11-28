/** Run by `scripts/prerender.mjs` after the build, not by the app. */
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { Home } from '../pages/Home'
import { structuredData } from './structuredData'

export const render = () => ({
  html: renderToString(
    <StrictMode>
      <Home />
    </StrictMode>,
  ),
  data: structuredData(),
})
