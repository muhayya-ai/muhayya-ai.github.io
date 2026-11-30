import { initializeDemoStorage } from './demoStorage'

import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import i18n from './i18n'
import './index.css'
import App, { PublicScrollManager } from './App.tsx'
import { AccessibilityProvider } from './AccessibilityPreferences'

async function startApp() {
  await initializeDemoStorage()

  createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <Suspense fallback={<div className="app-loading" role="status" aria-label={i18n.t('common.loading')}><div className="spinner"/></div>}>
        <AccessibilityProvider>
          <PublicScrollManager />
          <App />
        </AccessibilityProvider>
      </Suspense>
    </HashRouter>
  </StrictMode>,
)

}

startApp().catch(error => {
  console.error(error)

  const root = document.getElementById('root')

  if (root) {
    root.textContent =
      'تعذّر تهيئة التخزين المحلي. / Local storage is unavailable.'
  }
})
