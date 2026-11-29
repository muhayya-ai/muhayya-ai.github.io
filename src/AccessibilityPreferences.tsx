import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Accessibility as AccessibilityIcon, X } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

type AccessibilityPreferences = {
  textScale: number
  contrast: boolean
  motion: boolean
  spacing: boolean
  highlightLinks: boolean
  largerCursor: boolean
  readingGuide: boolean
  readableFont: boolean
  readAloud: boolean
}

type TogglePreference = keyof Omit<AccessibilityPreferences, 'textScale'>
type SpeechStatus = 'idle' | 'speaking' | 'paused' | 'error' | 'empty'

type AccessibilityContextValue = {
  open: boolean
  preferences: AccessibilityPreferences
  cursorAvailable: boolean
  speechVoice: SpeechSynthesisVoice | null
  speechStatus: SpeechStatus
  guidePosition: number
  guideVisible: boolean
  setTextScale: (scale: number) => void
  setToggle: (key: TogglePreference, value: boolean) => void
  setGuidePosition: (position: number) => void
  setGuideVisible: (visible: boolean) => void
  reset: () => void
  playReadAloud: () => void
  pauseReadAloud: () => void
  resumeReadAloud: () => void
  stopReadAloud: () => void
  togglePanel: (trigger: HTMLButtonElement) => void
  closePanel: (restoreFocus?: boolean) => void
}

const textScales = [100, 120, 150, 175, 200]
const defaultPreferences: AccessibilityPreferences = {
  textScale: 100,
  contrast: false,
  motion: false,
  spacing: false,
  highlightLinks: false,
  largerCursor: false,
  readingGuide: false,
  readableFont: false,
  readAloud: false,
}
const AccessibilityContext = createContext<AccessibilityContextValue | null>(null)
const cursorArrow = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M4 3v24l7-7 4 9 5-2-4-9h10z" fill="#fff" stroke="#172b20" stroke-width="2.5" stroke-linejoin="round"/></svg>'
const cursorHand = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M11 14V6a2 2 0 0 1 4 0v9V5a2 2 0 0 1 4 0v10V7a2 2 0 0 1 4 0v9V11a2 2 0 0 1 4 0v8c0 5-4 9-9 9h-1c-3 0-5-1-7-3l-5-5a2 2 0 0 1 3-3l4 4" fill="#fff" stroke="#172b20" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const cursorText = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M16 3v26M10 7h12M10 25h12" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M16 3v26M10 7h12M10 25h12" fill="none" stroke="#172b20" stroke-width="2.5" stroke-linecap="round"/></svg>'

function cursorValue(svg: string, hotspot: string, fallback: string) {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hotspot}, ${fallback}`
}

const cursorValues = {
  default: cursorValue(cursorArrow, '2 2', 'auto'),
  pointer: cursorValue(cursorHand, '10 4', 'pointer'),
  text: cursorValue(cursorText, '16 16', 'text'),
}

function supportsLargeCursor() {
  return typeof CSS !== 'undefined'
    && typeof CSS.supports === 'function'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(any-pointer:fine)').matches
    && Object.values(cursorValues).every(value => CSS.supports('cursor', value))
}

function loadPreferences(): AccessibilityPreferences {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem('muhayya-a11y') ?? '{}')
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return { ...defaultPreferences }

    const value = stored as Record<string, unknown>
    const legacyScale = value.textScale === 125 ? 120 : value.textScale
    const textScale = typeof legacyScale === 'number' && textScales.includes(legacyScale)
      ? legacyScale
      : value.text === true ? 120 : 100

    return {
      textScale,
      contrast: value.contrast === true,
      motion: value.motion === true,
      spacing: value.spacing === true,
      highlightLinks: value.highlightLinks === true,
      largerCursor: value.largerCursor === true,
      readingGuide: value.readingGuide === true,
      readableFont: value.readableFont === true,
      readAloud: value.readAloud === true,
    }
  } catch {
    return { ...defaultPreferences }
  }
}

function applyPreferences(preferences: AccessibilityPreferences, cursorAvailable: boolean) {
  const root = document.documentElement
  root.dataset.a11yTextScale = String(preferences.textScale)
  root.classList.remove('a11y-large-text')
  root.classList.toggle('a11y-high-contrast', preferences.contrast)
  root.classList.toggle('a11y-reduced-motion', preferences.motion)
  root.classList.toggle('a11y-text-spacing', preferences.spacing)
  root.classList.toggle('a11y-highlight-links', preferences.highlightLinks)
  root.classList.toggle('a11y-large-cursor', preferences.largerCursor && cursorAvailable)
  root.classList.toggle('a11y-reading-guide-enabled', preferences.readingGuide)
  root.classList.toggle('a11y-readable-font', preferences.readableFont)
  if (preferences.largerCursor && cursorAvailable) {
    root.style.setProperty('--a11y-cursor-default', cursorValues.default)
    root.style.setProperty('--a11y-cursor-pointer', cursorValues.pointer)
    root.style.setProperty('--a11y-cursor-text', cursorValues.text)
  } else {
    root.style.removeProperty('--a11y-cursor-default')
    root.style.removeProperty('--a11y-cursor-pointer')
    root.style.removeProperty('--a11y-cursor-text')
  }
}

function getReadAloudText() {
  const main = document.getElementById('main-content') ?? document.querySelector<HTMLElement>('main')
  if (!main) return ''

  const content = main.cloneNode(true) as HTMLElement
  content.querySelectorAll([
    'form', 'input', 'textarea', 'select', 'button', 'label', 'nav',
    '[role="button"]', '[role="dialog"]', '[role="menu"]', '[role="status"]', '[role="alert"]',
    '[hidden]', '[aria-hidden="true"]', '[contenteditable="true"]', '[data-sensitive]', 'bdi',
    '.skip-link', '.a11y-panel', '.a11y-trigger',
  ].join(',')).forEach(element => element.remove())

  if (main.closest('.app-shell')) {
    content.querySelectorAll([
      'section', 'article', 'table', 'dl', '.card', '.table-wrap', '.assessment-row',
      '.assessment-card', '.assessment-detail', '.profile-grid', '.facility-review',
      '.report-preview', '.metric-grid', '.results-grid', '.dashboard-content-grid',
      '.dashboard-hero', '.facility-progress',
    ].join(',')).forEach(element => element.remove())
  }

  if (main.closest('.facility-page')) {
    content.querySelectorAll('.facility-section,.facility-review,.facility-actions').forEach(element => element.remove())
  }

  return Array.from(content.querySelectorAll<HTMLElement>('h1,h2,h3,p,li'))
    .map(element => element.innerText)
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const scaledTextElements = new Map<HTMLElement, { fontSize: string; fontPriority: string; lineHeight: string; linePriority: string }>()

function applyTextScale(scale: number, spacing: boolean) {
  for (const [element, original] of scaledTextElements) {
    element.style.setProperty('font-size', original.fontSize, original.fontPriority)
    element.style.setProperty('line-height', original.lineHeight, original.linePriority)
  }
  scaledTextElements.clear()
  if (scale === 100 || !document.body) return

  for (const element of document.body.querySelectorAll<HTMLElement>('*')) {
    if (element.closest('[data-a11y-scale-preview]')) continue
    const hasText = Array.from(element.childNodes).some(node => node.nodeType === Node.TEXT_NODE && Boolean(node.textContent?.trim()))
    const isFormControl = ['INPUT', 'SELECT', 'TEXTAREA'].includes(element.tagName)
    if (!hasText && !isFormControl) continue

    const computed = getComputedStyle(element)
    const fontSize = Number.parseFloat(computed.fontSize)
    if (!Number.isFinite(fontSize) || fontSize <= 0) continue
    const lineHeight = Number.parseFloat(computed.lineHeight)
    const hasLineHeight = Number.isFinite(lineHeight) && computed.lineHeight !== 'normal'

    scaledTextElements.set(element, {
      fontSize: element.style.getPropertyValue('font-size'),
      fontPriority: element.style.getPropertyPriority('font-size'),
      lineHeight: element.style.getPropertyValue('line-height'),
      linePriority: element.style.getPropertyPriority('line-height'),
    })
    element.style.setProperty('font-size', `${fontSize * scale / 100}px`, 'important')

    if (hasLineHeight && !spacing) {
      element.style.setProperty('line-height', `${lineHeight * scale / 100}px`, 'important')
    }
  }
}

function useAccessibilityPreferences() {
  const context = useContext(AccessibilityContext)
  if (!context) throw new Error('Accessibility preferences must be used within AccessibilityProvider')
  return context
}

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const location = useLocation()
  const { i18n } = useTranslation()
  const [preferences, setPreferences] = useState(loadPreferences)
  const [open, setOpen] = useState(false)
  const [cursorAvailable, setCursorAvailable] = useState(false)
  const [speechVoice, setSpeechVoice] = useState<SpeechSynthesisVoice | null>(null)
  const [speechStatus, setSpeechStatus] = useState<SpeechStatus>('idle')
  const [guidePosition, setGuidePositionState] = useState(50)
  const [guideVisible, setGuideVisible] = useState(false)
  const panelRef = useRef<HTMLElement>(null)
  const returnFocusRef = useRef<HTMLButtonElement | null>(null)
  const previousPathRef = useRef(location.pathname)
  const previousSpeechContextRef = useRef(`${location.pathname}${location.search}:${i18n.language}`)
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)

  const stopReadAloud = useCallback(() => {
    utteranceRef.current = null
    window.speechSynthesis?.cancel()
    setSpeechStatus('idle')
  }, [])

  const playReadAloud = useCallback(() => {
    if (!speechVoice || typeof SpeechSynthesisUtterance === 'undefined') {
      setSpeechStatus('error')
      return
    }
    const synth = window.speechSynthesis
    if (!synth) {
      setSpeechStatus('error')
      return
    }

    const text = getReadAloudText()
    if (!text) {
      setSpeechStatus('empty')
      return
    }

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = speechVoice
    utterance.lang = speechVoice.lang
    utterance.onstart = () => {
      if (utteranceRef.current === utterance) setSpeechStatus('speaking')
    }
    utterance.onend = () => {
      if (utteranceRef.current !== utterance) return
      utteranceRef.current = null
      setSpeechStatus('idle')
    }
    utterance.onerror = event => {
      if (utteranceRef.current !== utterance || event.error === 'canceled' || event.error === 'interrupted') return
      utteranceRef.current = null
      setSpeechStatus('error')
    }

    try {
      synth.cancel()
      utteranceRef.current = utterance
      synth.speak(utterance)
      setSpeechStatus('speaking')
    } catch {
      utteranceRef.current = null
      setSpeechStatus('error')
    }
  }, [speechVoice])

  const pauseReadAloud = useCallback(() => {
    if (speechStatus !== 'speaking') return
    window.speechSynthesis.pause()
    setSpeechStatus('paused')
  }, [speechStatus])

  const resumeReadAloud = useCallback(() => {
    if (speechStatus !== 'paused') return
    window.speechSynthesis.resume()
    setSpeechStatus('speaking')
  }, [speechStatus])

  const setTextScale = useCallback((scale: number) => {
    setPreferences(current => ({ ...current, textScale: scale }))
  }, [])

  const setToggle = useCallback((key: TogglePreference, value: boolean) => {
    if (key === 'readAloud' && !value) stopReadAloud()
    if (key === 'readingGuide') setGuideVisible(value)
    setPreferences(current => ({ ...current, [key]: value }))
  }, [stopReadAloud])

  const setGuidePosition = useCallback((position: number) => {
    setGuidePositionState(Math.min(100, Math.max(0, position)))
  }, [])

  const reset = useCallback(() => {
    stopReadAloud()
    setGuidePositionState(50)
    setGuideVisible(false)
    setPreferences({ ...defaultPreferences })
  }, [stopReadAloud])

  const togglePanel = useCallback((trigger: HTMLButtonElement) => {
    returnFocusRef.current = trigger
    setOpen(current => {
      if (current) requestAnimationFrame(() => trigger.focus())
      return !current
    })
  }, [])

  const closePanel = useCallback((restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) requestAnimationFrame(() => returnFocusRef.current?.focus())
  }, [])

  useEffect(() => {
    applyPreferences(preferences, cursorAvailable)
    localStorage.setItem('muhayya-a11y', JSON.stringify(preferences))
  }, [preferences, cursorAvailable])

  useEffect(() => {
    const pointer = window.matchMedia('(any-pointer:fine)')
    const update = () => setCursorAvailable(supportsLargeCursor())
    update()
    pointer.addEventListener('change', update)
    return () => pointer.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (typeof SpeechSynthesisUtterance === 'undefined') {
      return
    }
    const synth = window.speechSynthesis
    if (!synth) {
      return
    }
    const updateVoice = () => {
      const language = i18n.language === 'ar' ? 'ar' : 'en'
      const voice = synth.getVoices().find(candidate =>
        candidate.localService && candidate.lang.toLowerCase().startsWith(language),
      )
      setSpeechVoice(voice ?? null)
    }
    updateVoice()
    synth.addEventListener('voiceschanged', updateVoice)
    return () => synth.removeEventListener('voiceschanged', updateVoice)
  }, [i18n.language])

  useEffect(() => {
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => applyTextScale(preferences.textScale, preferences.spacing))
    }
    update()
    const observer = new MutationObserver(update)
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      applyTextScale(100, false)
    }
  }, [preferences.textScale, preferences.spacing])

  useEffect(() => {
    if (previousPathRef.current === location.pathname) return
    previousPathRef.current = location.pathname
    setOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const current = `${location.pathname}${location.search}:${i18n.language}`
    if (previousSpeechContextRef.current === current) return
    previousSpeechContextRef.current = current
    stopReadAloud()
  }, [location.pathname, location.search, i18n.language, stopReadAloud])

  useEffect(() => () => {
    window.speechSynthesis?.cancel()
  }, [])

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => panelRef.current?.querySelector<HTMLButtonElement>('[data-a11y-close]')?.focus())
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePanel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, closePanel])

  const value = useMemo(() => ({
    open,
    preferences,
    cursorAvailable,
    speechVoice,
    speechStatus,
    guidePosition,
    guideVisible,
    setTextScale,
    setToggle,
    setGuidePosition,
    setGuideVisible,
    reset,
    playReadAloud,
    pauseReadAloud,
    resumeReadAloud,
    stopReadAloud,
    togglePanel,
    closePanel,
  }), [
    open,
    preferences,
    cursorAvailable,
    speechVoice,
    speechStatus,
    guidePosition,
    guideVisible,
    setTextScale,
    setToggle,
    setGuidePosition,
    setGuideVisible,
    reset,
    playReadAloud,
    pauseReadAloud,
    resumeReadAloud,
    stopReadAloud,
    togglePanel,
    closePanel,
  ])

  return <AccessibilityContext.Provider value={value}>
    {children}
    <AccessibilityPanel panelRef={panelRef}/>
    <ReadingGuide
      enabled={preferences.readingGuide}
      visible={guideVisible}
      position={guidePosition}
      onPositionChange={setGuidePosition}
      onVisibilityChange={setGuideVisible}
    />
  </AccessibilityContext.Provider>
}

export function AccessibilityTrigger() {
  const { i18n } = useTranslation()
  const { open, togglePanel } = useAccessibilityPreferences()
  const label = i18n.language === 'ar' ? 'إمكانيّة الوصول' : 'Accessibility'

  return <button
    className="a11y-trigger"
    type="button"
    aria-label={label}
    aria-expanded={open}
    aria-controls="a11y-panel"
    onClick={event => togglePanel(event.currentTarget)}
  >
    <AccessibilityIcon size={18} strokeWidth={1.8} aria-hidden="true"/>
    <span>{label}</span>
  </button>
}

function AccessibilityPanel({ panelRef }: { panelRef: React.RefObject<HTMLElement | null> }) {
  const { i18n } = useTranslation()
  const {
    open,
    preferences,
    cursorAvailable,
    speechVoice,
    speechStatus,
    guidePosition,
    setTextScale,
    setToggle,
    setGuidePosition,
    setGuideVisible,
    reset,
    playReadAloud,
    pauseReadAloud,
    resumeReadAloud,
    stopReadAloud,
    closePanel,
  } = useAccessibilityPreferences()
  const ar = i18n.language === 'ar'
  const labels = ar
    ? {
      title: 'إمكانيّة الوصول',
      subtitle: 'تجربة تناسب احتياجاتك.',
      close: 'إغلاق لوحة إمكانيّة الوصول',
      text: 'تكبير النصوص',
      currentScale: 'الحجم المحدد',
      preview: 'الوصول حقّ للجميع.',
      preferences: 'تفضيلات إمكانيّة الوصول',
      contrast: 'زيادة التباين',
      motion: 'تقليل الحركة',
      spacing: 'تباعد النصوص',
      highlightLinks: 'تمييز الروابط',
      largerCursor: 'تكبير مؤشر الفأرة',
      readingGuide: 'دليل القراءة',
      guidePosition: 'موضع دليل القراءة',
      guideInstructions: 'استخدم مفاتيح الأسهم لتحريك الدليل رأسيًا.',
      readableFont: 'خط أكثر وضوحًا',
      readAloud: 'القراءة الصوتيّة',
      readAloudHelp: 'تُقرأ العناوين والنصوص التوضيحيّة فقط، مع استبعاد النماذج وبيانات الحساب.',
      play: 'بدء القراءة',
      pause: 'إيقاف مؤقّت',
      resume: 'متابعة القراءة',
      stop: 'إيقاف القراءة',
      readAloudError: 'تعذّر بدء القراءة الصوتيّة.',
      readAloudEmpty: 'لا يوجد نصّ آمن للقراءة في هذه الصفحة.',
      reset: 'استعادة التفضيلات الافتراضيّة',
      feedbackAction: 'الإبلاغ عن عائق في إمكانيّة الوصول',
    }
    : {
      title: 'Accessibility',
      subtitle: 'An experience tailored to your needs.',
      close: 'Close accessibility panel',
      text: 'Text Enlargement',
      currentScale: 'Selected size',
      preview: 'Accessibility Is a Right for Everyone.',
      preferences: 'Accessibility Preferences',
      contrast: 'Increased Contrast',
      motion: 'Reduced Motion',
      spacing: 'Text Spacing',
      highlightLinks: 'Highlight Links',
      largerCursor: 'Larger Cursor',
      readingGuide: 'Reading Guide',
      guidePosition: 'Reading guide position',
      guideInstructions: 'Use the arrow keys to move the guide vertically.',
      readableFont: 'Readable Font',
      readAloud: 'Read Aloud',
      readAloudHelp: 'Reads headings and explanatory text only; forms and account data are excluded.',
      play: 'Start reading',
      pause: 'Pause',
      resume: 'Resume',
      stop: 'Stop reading',
      readAloudError: 'Read Aloud could not be started.',
      readAloudEmpty: 'No safe page text is available to read.',
      reset: 'Restore Default Preferences',
      feedbackAction: 'Report an Accessibility Barrier',
    }
  const toggles: { key: TogglePreference; label: string }[] = [
    { key: 'contrast', label: labels.contrast },
    { key: 'spacing', label: labels.spacing },
    { key: 'motion', label: labels.motion },
    { key: 'highlightLinks', label: labels.highlightLinks },
    ...(cursorAvailable ? [{ key: 'largerCursor' as const, label: labels.largerCursor }] : []),
    { key: 'readingGuide', label: labels.readingGuide },
    { key: 'readableFont', label: labels.readableFont },
    ...(speechVoice ? [{ key: 'readAloud' as const, label: labels.readAloud }] : []),
  ]

  return <section
    ref={panelRef}
    id="a11y-panel"
    className="a11y-panel"
    role="dialog"
    aria-modal="false"
    aria-labelledby="a11y-panel-title"
    hidden={!open}
  >
    <header className="a11y-panel-header">
      <div>
        <h2 id="a11y-panel-title">{labels.title}</h2>
        <p>{labels.subtitle}</p>
      </div>
      <button className="a11y-panel-close" type="button" aria-label={labels.close} data-a11y-close onClick={() => closePanel()}>
        <X size={18} aria-hidden="true"/>
      </button>
    </header>
    <fieldset className="a11y-scale-group">
      <legend>{labels.text}</legend>
      <div className="a11y-scale-options">
        {textScales.map(scale => <label className="a11y-scale-choice" key={scale}>
          <input
            type="radio"
            name="a11y-text-scale"
            value={scale}
            checked={preferences.textScale === scale}
            onChange={() => setTextScale(scale)}
          />
          <span>{scale}{ar ? '٪' : '%'}</span>
        </label>)}
      </div>
      <output className="a11y-scale-current" aria-live="polite">{labels.currentScale}: {preferences.textScale}{ar ? '٪' : '%'}</output>
    </fieldset>
    <p className="a11y-preview" data-a11y-scale-preview style={{ fontSize: `${15 * preferences.textScale / 100}px` }}>{labels.preview}</p>
    <fieldset className="a11y-preferences-group">
      <legend>{labels.preferences}</legend>
      <div className="a11y-options-grid">
        {toggles.map(item => <label className="a11y-option" key={item.key}>
          <input type="checkbox" checked={preferences[item.key]} onChange={event => setToggle(item.key, event.target.checked)}/>
          <span>{item.label}</span>
        </label>)}
      </div>
    </fieldset>
    {preferences.readingGuide && <div className="a11y-guide-control">
      <label htmlFor="a11y-guide-position">{labels.guidePosition}</label>
      <input
        id="a11y-guide-position"
        type="range"
        min="0"
        max="100"
        value={guidePosition}
        aria-valuetext={`${Math.round(guidePosition)}%`}
        onChange={event => {
          setGuidePosition(Number(event.target.value))
          setGuideVisible(true)
        }}
      />
      <p>{labels.guideInstructions}</p>
    </div>}
    {preferences.readAloud && speechVoice && <div className="a11y-speech-controls">
      <p>{labels.readAloudHelp}</p>
      <div>
        <button type="button" className="secondary" onClick={playReadAloud} disabled={speechStatus === 'speaking' || speechStatus === 'paused'}>{labels.play}</button>
        <button type="button" className="secondary" onClick={pauseReadAloud} disabled={speechStatus !== 'speaking'}>{labels.pause}</button>
        <button type="button" className="secondary" onClick={resumeReadAloud} disabled={speechStatus !== 'paused'}>{labels.resume}</button>
        <button type="button" className="secondary" onClick={stopReadAloud} disabled={speechStatus === 'idle'}>{labels.stop}</button>
      </div>
      {speechStatus === 'error' && <p role="status">{labels.readAloudError}</p>}
      {speechStatus === 'empty' && <p role="status">{labels.readAloudEmpty}</p>}
    </div>}
    <button className="secondary a11y-reset" type="button" onClick={reset}>{labels.reset}</button>
    <p className="a11y-feedback"><NavLink to="/contact?category=accessibility" onClick={() => closePanel(false)}>{labels.feedbackAction}</NavLink></p>
  </section>
}

function ReadingGuide({
  enabled,
  visible,
  position,
  onPositionChange,
  onVisibilityChange,
}: {
  enabled: boolean
  visible: boolean
  position: number
  onPositionChange: (position: number) => void
  onVisibilityChange: (visible: boolean) => void
}) {
  useEffect(() => {
    if (!enabled) return
    let frame = 0
    let nextPosition = 50
    const handlePointerMove = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('a,button,input,textarea,select,summary,[role="button"],[role="dialog"],[role="menu"],nav,form,[contenteditable="true"],.a11y-panel,.a11y-trigger,.sidebar.open')) {
        cancelAnimationFrame(frame)
        frame = 0
        onVisibilityChange(false)
        return
      }

      nextPosition = Math.min(100, Math.max(0, event.clientY / Math.max(window.innerHeight, 1) * 100))
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        onPositionChange(nextPosition)
        onVisibilityChange(true)
      })
    }
    const handlePointerOut = (event: PointerEvent) => {
      if (event.relatedTarget === null) onVisibilityChange(false)
    }
    const hide = () => onVisibilityChange(false)

    document.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.addEventListener('pointerout', handlePointerOut)
    window.addEventListener('blur', hide)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('pointerout', handlePointerOut)
      window.removeEventListener('blur', hide)
    }
  }, [enabled, onPositionChange, onVisibilityChange])

  if (!enabled || !visible) return null
  return <div className="a11y-reading-guide" aria-hidden="true" style={{ top: `${position}%` }}/>
}
