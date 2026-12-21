import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/wght.css' // paragraphs, navigation, buttons, skills and tags
import '@fontsource-variable/inter/wght-italic.css'
import '@fontsource-variable/sora/wght.css' // the name and all headings
import '@fontsource-variable/space-grotesk/wght.css' // the initials
import '@fontsource-variable/jetbrains-mono/wght.css' // code snippets
import './index.css'
import App from './App.tsx'

// The faces the name and the page are set in are fetched before anything is drawn (or after 2 s at most), so that the text is not first set in another font and
// then moved when these arrive: the name would visibly jump.
const fonts = ['700 64px "Sora Variable"', '700 32px "Space Grotesk Variable"', '400 16px "Inter Variable"', '500 16px "Inter Variable"']
const ready = Promise.race([Promise.all(fonts.map((f) => document.fonts.load(f))).catch(() => {}), new Promise((r) => setTimeout(r, 2000))])

void ready.then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
