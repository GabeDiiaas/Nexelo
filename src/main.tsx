import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { TomTicket } from './Suporte'
import { Presentation } from './Presentation'

function Root() {
  const path = window.location.pathname
  if (/^\/blog\/?$/.test(path)) return <Presentation enter={() => window.location.assign('/login')}/>
  if (/^\/tomticket\/?$/i.test(path)) return <TomTicket/>
  return <App/>
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root/>
  </StrictMode>,
)
