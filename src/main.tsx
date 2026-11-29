import { resetDemo } from './demoApi'
import { useTranslation } from 'react-i18next'
import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import i18n from './i18n'
import './index.css'
import App, { PublicScrollManager } from './App.tsx'
import { AccessibilityProvider } from './AccessibilityPreferences'

function DemoNotice(){const {i18n}=useTranslation();const ar=i18n.language==='ar';return <aside className="demo-notice">{ar?'نسخة استعراضية • البيانات محلية • استخدم بيانات وهمية فقط':'Demo • Local browser data • Use fictional data only'} <button onClick={()=>{if(confirm(ar?'حذف بيانات التجربة؟':'Reset demo data?'))void resetDemo()}}>{ar?'إعادة ضبط':'Reset'}</button></aside>}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <Suspense fallback={<div className="app-loading" role="status" aria-label={i18n.t('common.loading')}><div className="spinner"/></div>}>
        <AccessibilityProvider>
          <PublicScrollManager />
          <App />
          <DemoNotice />
        </AccessibilityProvider>
      </Suspense>
    </HashRouter>
  </StrictMode>,
)
