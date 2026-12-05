import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { NuqsAdapter } from 'nuqs/adapters/react-router/v6'
import './index.css'
import App from './App.tsx'

/**
 * Routeur « data » : une seule route qui délègue aux <Routes> d'App.
 * Il permet `useBlocker` (alerte avant de quitter une page aux modifications non enregistrées).
 */
const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <NuqsAdapter>
        <App />
      </NuqsAdapter>
    ),
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
