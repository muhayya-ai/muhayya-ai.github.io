import rampExample from './rampExample.json'
import { evaluateRampCriteria, summarizeRampCriteria } from './rampCriteria'
import { assessmentReference } from './presentationReferences'
import { ConfirmDialog, PresentationDialog } from './PresentationDialog'
import { standardsCatalog, GUIDE_URL } from './standardsCatalog'
import {
  getDemoToken,
  setDemoToken,
  readLocal, writeLocal, removeLocal
} from './demoStorage'
import { resetDemo } from './demoApi'

import { PhotoQualityIndicator, AnalysisProgressPanel, MeasurementValidation, ImprovementPlan, ResultComparison } from './AssessmentInsightPanels'
import { validateMeasurements, inputValue, type AnalysisProgress, type InsightResult } from './assessmentInsights'
import type { PhotoQuality } from './imageQuality'
import { demoFetch } from './demoApi'
import { lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  Accessibility as AccessibilityIcon, AlertTriangle, ArrowUp, BarChart3, Bell, Building2, Check, CheckCircle2, ChevronRight,
  CircleHelp, ClipboardCheck, Download, FileText, History, Home, Image as ImageIcon,
  Languages, LayoutGrid, LogOut, Menu, MoreVertical, Pencil, Plus, Printer, RefreshCw, Ruler, Search, ShieldCheck,
  UploadCloud, UserRound, X,
} from 'lucide-react'
import { AccessibilityTrigger } from './AccessibilityPreferences'

const ContactPage = lazy(() => import('./ProductPages').then(module => ({ default: module.ContactPage })))
const HelpCenter = lazy(() => import('./ProductPages').then(module => ({ default: module.HelpCenter })))
const LegalPage = lazy(() => import('./ProductPages').then(module => ({ default: module.LegalPage })))
const TeamSection = lazy(() => import('./ProductPages').then(module => ({ default: module.TeamSection })))


type User = {id:number,name:string,email:string,organization?:string,preferred_language:string,notifications_enabled:boolean,created_at:string}
type Assessment = {id:number,assessment_name:string|null,facility_name:string,facility_type?:string,location?:string,assessment_date:string,notes?:string,categories:string[],measurements?:Record<string,string>,status:string,readiness_score?:number|null,assessment_coverage?:number,original_assessment_id?:number|null,facility_public_id?:string}
type AssessmentImage = {id:number,filename:string,category?:string,note?:string,quality?:PhotoQuality}
type Facility = {id:number,public_id?:string,name:string,name_ar?:string,name_en?:string,facility_type:string,custom_facility_type?:string,sector?:string,identification_type?:string,identification_value?:string,custom_identification_type?:string,identification_verification_status?:string,institutional_role?:string,custom_institutional_role?:string,registration_status?:string,is_demo?:boolean,location?:string,description?:string,region_code:string,city_code:string,neighborhood_id?:string,latitude?:number,longitude?:number,national_address:Record<string,string>,created_at?:string}
type ReportAssessment=Assessment & {reference?:string,generated_at?:string}

function assessmentName(assessment:Pick<Assessment,'id'|'assessment_name'>,t:TFunction){
  return assessment.assessment_name||t('dashboard.assessmentLabel',{id:assessmentReference(assessment.id)})
}
function validAssessmentName(value:string){
  const name=value.trim()
  return name.length>0&&[...name].length<=160&&!/[\p{Cc}\p{Cf}\p{Cs}]/u.test(name.replace(/[\u200c\u200d]/g,''))
}
const facilityTypeKeys:Record<string,string>={Educational:'education',Healthcare:'healthcare',Government:'government',Commercial:'commercial',Hospitality:'hospitality',Recreational:'recreational',Sports:'sports',Cultural:'cultural',Religious:'religious',Other:'other'}
function facilityType(facility:Facility,t:TFunction){return facility.custom_facility_type||t(`facility.${facilityTypeKeys[facility.facility_type]||'other'}`)}
function displayDate(value:string,language:string){
  const date=new Date(/^\d{4}-\d{2}-\d{2}$/.test(value)?`${value}T12:00:00Z`:value)
  return Number.isNaN(date.getTime())?value:new Intl.DateTimeFormat(language==='ar'?'ar-SA-u-ca-gregory':'en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(date)
}

const API='/api'
const getToken = getDemoToken
async function api(path:string,options:RequestInit={},onProgress?:(progress:AnalysisProgress)=>void){
  const headers=new Headers(options.headers)
  const token=getToken()
  if(token)headers.set('Authorization',`Bearer ${token}`)
  if(options.body&&!(options.body instanceof FormData))headers.set('Content-Type','application/json')
  const res=await demoFetch(API+path,{...options,headers},onProgress)
  if(!res.ok){
    const body=await res.json().catch(()=>({detail:'Request failed'}))
    throw new Error(body.detail||'Request failed')
  }
  return res.status===204?null:res.json()
}

function Logo({className=''}){return <img className={`logo ${className}`} src="/muhayya-logo-transparent.png" alt="MUHAYYA"/>}

type PublicScrollTarget=Window|HTMLElement
const publicScrollPositions=new Map<string,number>()

function getPublicScrollTarget():PublicScrollTarget{
  let element=document.querySelector<HTMLElement>('.public-site')
  while(element&&element!==document.documentElement){
    const overflowY=getComputedStyle(element).overflowY
    if((overflowY==='auto'||overflowY==='scroll')&&element.scrollHeight>element.clientHeight)return element
    element=element.parentElement
  }
  return window
}

function getScrollTop(target:PublicScrollTarget){return target instanceof HTMLElement?target.scrollTop:window.scrollY}
function getScrollHeight(target:PublicScrollTarget){return target instanceof HTMLElement?target.scrollHeight:Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)}
function getClientHeight(target:PublicScrollTarget){return target instanceof HTMLElement?target.clientHeight:window.innerHeight}
function scrollToTop(target:PublicScrollTarget,behavior:ScrollBehavior){
  target.scrollTo({top:0,behavior})
}

function focusPublicMain(){
  const main=document.querySelector<HTMLElement>('.public-site main')
  if(!main)return
  if(!main.hasAttribute('tabindex'))main.tabIndex=-1
  main.focus({preventScroll:true})
}

export function PublicScrollManager(){
  const location=useLocation()
  const navigationType=useNavigationType()
  const locationRef=useRef(location)
  const rebindScrollListener=useRef<()=>void>(()=>{})

  useLayoutEffect(()=>{
    locationRef.current=location
    rebindScrollListener.current()
    if(!document.querySelector('.public-site')||location.hash)return
    const target=getPublicScrollTarget()
    const top=navigationType==='POP'?publicScrollPositions.get(location.key)??0:0
    target.scrollTo({top,behavior:'instant'})
  },[location,navigationType])

  useLayoutEffect(()=>{
    let target:PublicScrollTarget|null=null
    const savePosition=()=>{
      const currentLocation=locationRef.current
      if(target&&document.querySelector('.public-site')){
        publicScrollPositions.set(currentLocation.key,getScrollTop(target))
      }
    }
    const bindScrollListener=()=>{
      const nextTarget=getPublicScrollTarget()
      if(target===nextTarget)return
      target?.removeEventListener('scroll',savePosition)
      target=nextTarget
      target.addEventListener('scroll',savePosition,{passive:true})
    }

    bindScrollListener()
    rebindScrollListener.current=bindScrollListener
    window.addEventListener('resize',bindScrollListener)
    const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(bindScrollListener)
    observer?.observe(document.documentElement)

    return ()=>{
      target?.removeEventListener('scroll',savePosition)
      window.removeEventListener('resize',bindScrollListener)
      observer?.disconnect()
      if(rebindScrollListener.current===bindScrollListener)rebindScrollListener.current=()=>{}
    }
  },[])

  return null
}

function InternalScrollReset(){
  const {pathname,search}=useLocation()
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'})},[pathname,search])
  return null
}

function App(){
  const {i18n,t}=useTranslation()
  const location=useLocation()
  const navigate=useNavigate()
  const [user,setUser]=useState<User|null>(null)
  const [authLoading,setAuthLoading]=useState(()=>Boolean(getToken()))
  const [mobile,setMobile]=useState(false)
  const [facilityLoadFailed,setFacilityLoadFailed]=useState(false)
  const [facilityLoadAttempt,setFacilityLoadAttempt]=useState(0)
  const [facility,setFacility]=useState<Facility|null|undefined>(undefined)
  const [notificationsOpen,setNotificationsOpen]=useState(false)
  const [notificationItems,setNotificationItems]=useState<Assessment[]>([])
  const [notificationLoadFailed,setNotificationLoadFailed]=useState(false)
  const menuButtonRef=useRef<HTMLButtonElement>(null)
  const sidebarRef=useRef<HTMLElement>(null)

  useEffect(()=>{
    document.documentElement.lang=i18n.language
    document.documentElement.dir=i18n.language==='ar'?'rtl':'ltr'
  },[i18n.language])

  useEffect(()=>{
    const token=getToken()
    if(!token)return
    api('/auth/me').then(setUser).catch(()=>setDemoToken(null)).finally(()=>setAuthLoading(false))
  },[])
  useEffect(()=>{
    const userId=user?.id
    if(!userId)return
    api('/facilities/me').then(value=>{setFacility(value);setFacilityLoadFailed(false)}).catch(()=>{setFacility(null);setFacilityLoadFailed(true)})
    api('/assessments').then(value=>{setNotificationItems(value);setNotificationLoadFailed(false)}).catch(()=>setNotificationLoadFailed(true))
  },[user?.id,facilityLoadAttempt])
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search)
    const adminToken=params.get('admin_token')
    if(adminToken){
      sessionStorage.setItem('muhayya-admin-token',adminToken)
      window.history.replaceState({}, document.title, window.location.pathname)
      navigate('/admin')
    }
  },[])

  
  useEffect(()=>{
    if(!mobile)return
    const sidebar=sidebarRef.current
    const focusable=()=>Array.from(sidebar?.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])')||[])
    requestAnimationFrame(()=>focusable()[0]?.focus())
    const handleKeyDown=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){
        setMobile(false)
        menuButtonRef.current?.focus()
        return
      }
      if(event.key!=='Tab')return
      const items=focusable()
      if(!items.length)return
      if(event.shiftKey&&document.activeElement===items[0]){
        event.preventDefault()
        items[items.length-1].focus()
      }else if(!event.shiftKey&&document.activeElement===items[items.length-1]){
        event.preventDefault()
        items[0].focus()
      }
    }
    window.addEventListener('keydown',handleKeyDown)
    return()=>window.removeEventListener('keydown',handleKeyDown)
  },[mobile])

  useEffect(()=>{
    const desktop=window.matchMedia('(min-width: 901px)')
    const closeOnDesktop=()=>{if(desktop.matches)setMobile(false)}
    desktop.addEventListener('change',closeOnDesktop)
    return()=>desktop.removeEventListener('change',closeOnDesktop)
  },[])

  const switchLang=()=>{
    const next=i18n.language==='ar'?'en':'ar'
    i18n.changeLanguage(next)
    localStorage.setItem('muhayya-language',next)
  }
  if(authLoading)return <div className="app-loading"><Logo/><div className="spinner"/></div>
  // Skip navigation is rendered on every route.
  const skipLink=<a className="skip-link" href="#main-content">{i18n.language==='ar'?'انتقل إلى المحتوى الرئيسي':'Skip to Main Content'}</a>
  if(location.pathname==='/how-it-works')return <>{skipLink}<HowItWorks switchLang={switchLang} user={user}/></>
  if(location.pathname==='/about'&&!user)return <>{skipLink}<PublicAbout switchLang={switchLang}/></>
  if(location.pathname==='/contact'||location.pathname==='/privacy'||location.pathname==='/terms'||location.pathname==='/accessibility'){
    const legalPage=location.pathname==='/privacy'?'privacy':location.pathname==='/terms'?'terms':'accessibility'
    return <>{skipLink}<div className="public-site"><PublicHeader switchLang={switchLang}/><main id="main-content">{location.pathname==='/contact'?<ContactPage user={user} onSubmit={data=>api('/support/messages',{method:'POST',body:data})}/>:<LegalPage page={legalPage}/>}</main><PublicFooter/></div></>
  }
  if(!user){
    return <>{skipLink}<Routes>
      <Route path="/" element={<PublicHome switchLang={switchLang}/>}/>
      <Route path="/about" element={<PublicAbout switchLang={switchLang}/>}/>
      <Route path="/how-it-works" element={<HowItWorks switchLang={switchLang} user={user}/>}/>
      <Route path="/login" element={<Auth onAuth={setUser} switchLang={switchLang} initialMode="login"/>}/>
      <Route path="/register" element={<Auth onAuth={setUser} switchLang={switchLang} initialMode="register"/>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes></>
  }
  if(facility===undefined)return <div className="app-loading"><Logo/><div className="spinner"/></div>
  if(facilityLoadFailed)return <div className="app-loading"><p role="alert">{t('common.loadError')}</p><button className="secondary" type="button" onClick={()=>{setFacility(undefined);setFacilityLoadFailed(false);setFacilityLoadAttempt(attempt=>attempt+1)}}>{t('common.retry')}</button></div>
  if(!facility)return <FacilityOnboarding onComplete={setFacility} switchLang={switchLang}/>

  const nav=[
    {to:'/dashboard',icon:Home,label:t('nav.dashboard')},
    {to:'/new',icon:Plus,label:t('nav.new')},
    {to:'/history',icon:History,label:t('nav.history')},
    {to:'/reports',icon:FileText,label:t('nav.reports')},
    {to:'/standards',icon:ClipboardCheck,label:t('nav.standards')},
    {to:'/about',icon:CircleHelp,label:t('nav.about')},
    {to:'/facility',icon:Building2,label:i18n.language==='ar'?'إعدادات المنشأة':'Facility Settings'},
  ]
  const logout=()=>{setDemoToken(null);setUser(null);setFacility(undefined)}
  const closeMobileMenu=()=>{setMobile(false);menuButtonRef.current?.focus()}
  const initials=user.name.trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()

  return <div className="app-shell"><InternalScrollReset/>{skipLink}
    <aside ref={sidebarRef} id="app-sidebar" className={`sidebar ${mobile?'open':''}`} role={mobile?'dialog':undefined} aria-modal={mobile||undefined} aria-label={i18n.language==='ar'?'التنقّل الرئيسي':'Main navigation'}>
      <button className="mobile-close icon-btn" onClick={closeMobileMenu} aria-label={i18n.language==='ar'?'إغلاق':'Close'}><X size={20}/></button>
      <div className="brand"><Logo/><div><strong>{t('appName')}</strong><small>MUHAYYA</small></div></div>
      <nav>{nav.map(({to,icon:Icon,label})=> <NavLink key={to} to={to} className={({isActive})=>`nav-item ${isActive?'active':''}`} onClick={closeMobileMenu}><Icon size={19}/><span>{label}</span></NavLink>)}</nav>
      <nav className="sidebar-secondary" aria-label={i18n.language==='ar'?'روابط مساندة':'Additional navigation'}><NavLink to="/help" className={({isActive})=>`nav-item ${isActive?'active':''}`} onClick={closeMobileMenu}><CircleHelp size={19}/><span>{i18n.language==='ar'?'المساعدة والدعم':'Help & Support'}</span></NavLink></nav>
      <div className="sidebar-account"><NavLink to="/profile" className="account-link"><span className="avatar">{initials||'U'}</span><div><strong>{user.name}</strong><small>{user.organization||user.email}</small></div></NavLink><button className="logout-btn" onClick={logout}><LogOut size={18}/><span>{t('common.logout')}</span></button></div>
    </aside>
    {mobile&&<button className="overlay" onClick={closeMobileMenu} aria-label={i18n.language==='ar'?'إغلاق':'Close'} tabIndex={-1} aria-hidden="true"/>}
    <main className="main" id="main-content">
      <header className="topbar">
        <button ref={menuButtonRef} className="icon-btn menu-btn" onClick={()=>setMobile(true)} aria-label={i18n.language==='ar'?'فتح القائمة':'Open menu'} aria-expanded={mobile} aria-controls="app-sidebar"><Menu size={22}/></button>
        <div className="topbar-context"><span>{t('appName')}</span><small>{t('tagline')}</small></div>
        <div className="top-actions">
          <AccessibilityTrigger/>
          <button className="lang-btn" onClick={switchLang}><Languages size={17}/><span>{i18n.language==='ar'?'English':'العربية'}</span></button>
          <div className="notification-wrap">
            <button className="icon-btn notification-btn" aria-label={t('notifications.title')} aria-expanded={notificationsOpen} onClick={()=>setNotificationsOpen(open=>!open)}>
              <Bell size={19}/>
              {user.notifications_enabled&&notificationItems.some(item=>item.status==='completed')&&<span className="notification-dot" aria-hidden="true"/>}
            </button>
            {notificationsOpen&&<section className="notification-popover" aria-label={t('notifications.title')}>
              <div className="notification-head"><strong>{t('notifications.title')}</strong><button className="icon-btn" onClick={()=>setNotificationsOpen(false)} aria-label={t('common.close')}><X size={16}/></button></div>
              {notificationLoadFailed?<p className="notification-empty" role="alert">{t('common.loadError')}</p>:!user.notifications_enabled?<p className="notification-empty">{t('notifications.disabled')}</p>:notificationItems.length?<>
                {notificationItems.slice(0,4).map(item=><button className="notification-item" key={item.id} onClick={()=>{setNotificationsOpen(false);window.location.assign(item.status==='draft'?`/new?resume=${item.id}`:`/assessment/${item.id}`)}}><span className="notification-item-icon"><ClipboardCheck size={17}/></span><span><strong>{item.facility_name}</strong><small>{t(`common.${workflowStatusKeys[item.status]||'unknownStatus'}`)}</small></span></button>)}
              </>:<p className="notification-empty">{t('notifications.empty')}</p>}
            </section>}
          </div>
          <NavLink to="/profile" className="avatar avatar-button">{initials||'U'}</NavLink>
        </div>
      </header>
      <div className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard"/>}/>
          <Route path="/dashboard" element={<Dashboard user={user} facility={facility}/>}/>
          <Route path="/new" element={<NewAssessment/>}/>
          <Route path="/history" element={<HistoryPage/>}/>
          <Route path="/assessment/:id" element={<AssessmentPage/>}/>
          <Route path="/reports" element={<ReportsPage/>}/>
          <Route path="/standards" element={<StandardsPage/>}/>
          <Route path="/about" element={<AboutPage/>}/>
          <Route path="/profile" element={
<>
  <ProfilePage user={user} onUser={setUser}/>
  <LocalDataSettings/>
</>
}/>
          <Route path="/facility" element={<FacilitySettings facility={facility} onFacility={setFacility}/>}/>
          <Route path="/help" element={<HelpCenter/>}/>

          <Route path="*" element={<Navigate to="/dashboard"/>}/>
        </Routes>
      </div>
    </main>
  </div>
}

function PublicHeader({switchLang}:{switchLang:()=>void}){
  const {t,i18n}=useTranslation()
  const [open,setOpen]=useState(false)
  const menuButtonRef=useRef<HTMLButtonElement>(null)
  const navigationRef=useRef<HTMLElement>(null)
  useEffect(()=>{
    if(!open)return
    navigationRef.current?.querySelector<HTMLElement>('a[href]')?.focus()
    const handleKeyDown=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){
        setOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    document.addEventListener('keydown',handleKeyDown)
    return()=>document.removeEventListener('keydown',handleKeyDown)
  },[open])
  return <header className="public-header">
    <NavLink className="public-brand" to="/" aria-label={t('appName')}><Logo/><span>{t('appName')}</span></NavLink>
    <nav ref={navigationRef} id="public-navigation" className={open?'public-nav open':'public-nav'} aria-label={t('public.navigationLabel')}>
      <NavLink to="/" onClick={()=>setOpen(false)}>{t('public.navHome')}</NavLink>
      <NavLink to="/about" onClick={()=>setOpen(false)}>{t('public.navAbout')}</NavLink>
      <NavLink to="/how-it-works" onClick={()=>setOpen(false)}>{t('public.navHow')}</NavLink>
      <NavLink className="public-signin public-signin-mobile" to="/login" onClick={()=>setOpen(false)}>{t('public.signIn')}</NavLink>
    </nav>
    <div className="public-header-actions">
      <button className="public-lang" onClick={switchLang}>{i18n.language==='ar'?'English':'العربية'}</button>
      <AccessibilityTrigger/>
      <NavLink className="public-signin public-signin-desktop" to="/login">{t('public.signIn')}</NavLink>
      <button ref={menuButtonRef} className="public-menu" type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open} aria-controls="public-navigation" aria-label={open?t('public.closeMenu'):t('public.openMenu')}><Menu size={22}/></button>
    </div>
  </header>
}

function PublicFooter(){
  const {t}=useTranslation()
  const [currentYear]=useState(()=>new Date().getFullYear())
  const [backToTopVisible,setBackToTopVisible]=useState(false)
  const preserveFooterBottom=useRef(false)
  const handleBackToTopVisibility=useCallback((visible:boolean)=>{
    const target=getPublicScrollTarget()
    preserveFooterBottom.current=visible&&getScrollHeight(target)-getClientHeight(target)-getScrollTop(target)<=2
    setBackToTopVisible(visible)
  },[])
  useLayoutEffect(()=>{
    if(!backToTopVisible||!preserveFooterBottom.current)return
    preserveFooterBottom.current=false
    const target=getPublicScrollTarget()
    target.scrollTo({top:getScrollHeight(target)-getClientHeight(target),behavior:'instant'})
  },[backToTopVisible])
  return <footer className={backToTopVisible?'public-footer public-footer-back-to-top-visible':'public-footer'}>
    <div className="public-footer-main">
      <Logo/>
      <p className="public-footer-made">{t('public.footerMade')}</p>
      <nav className="public-footer-primary" aria-label={t('public.footerPrimaryLabel')}>
        <NavLink to="/about#team">{t('public.teamLabel')}</NavLink>
        <span aria-hidden="true">·</span>
        <NavLink to="/contact">{t('public.footerContact')}</NavLink>
      </nav>
      <nav className="public-footer-policies" aria-label={t('public.footerPoliciesLabel')}>
        <NavLink to="/privacy">{t('public.footerPrivacy')}</NavLink>
        <span aria-hidden="true">·</span>
        <NavLink to="/terms">{t('public.footerTerms')}</NavLink>
        <span aria-hidden="true">·</span>
        <NavLink to="/accessibility">{t('public.footerAccessibility')}</NavLink>
      </nav>
    </div>
    <div className="public-footer-bottom">
      <p className="public-footer-copyright">{t('public.footerCopyright', { year: currentYear })}</p>
    </div>
    <BackToTop onVisibilityChange={handleBackToTopVisibility}/>
  </footer>
}

function BackToTop({onVisibilityChange}:{onVisibilityChange:(visible:boolean)=>void}){
  const {t}=useTranslation()
  const location=useLocation()
  const buttonRef=useRef<HTMLButtonElement>(null)
  const [visible,setVisible]=useState(false)
  const visibleRef=useRef(false)

  useEffect(()=>{
    let target:PublicScrollTarget|null=null
    const updateVisibility=()=>{
      if(!target)return
      const shouldShow=getScrollTop(target)>400&&getScrollHeight(target)>getClientHeight(target)+1
      if(!shouldShow&&document.activeElement===buttonRef.current)focusPublicMain()
      if(shouldShow!==visibleRef.current){
        visibleRef.current=shouldShow
        setVisible(shouldShow)
        onVisibilityChange(shouldShow)
      }
    }
    const onScroll=()=>updateVisibility()
    const bindScrollListener=()=>{
      const nextTarget=getPublicScrollTarget()
      if(target!==nextTarget){
        target?.removeEventListener('scroll',onScroll)
        target=nextTarget
        target.addEventListener('scroll',onScroll,{passive:true})
      }
      updateVisibility()
    }

    bindScrollListener()
    window.addEventListener('resize',bindScrollListener)
    const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(bindScrollListener)
    const publicSite=document.querySelector<HTMLElement>('.public-site')
    if(publicSite)observer?.observe(publicSite)
    return ()=>{
      target?.removeEventListener('scroll',onScroll)
      window.removeEventListener('resize',bindScrollListener)
      observer?.disconnect()
    }
  },[location.key,onVisibilityChange])

  if(!visible)return null
  const label=t('public.backToTop')
  const handleClick=()=>{
    const target=getPublicScrollTarget()
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ||document.documentElement.classList.contains('a11y-reduced-motion')
    scrollToTop(target,reducedMotion?'instant':'smooth')
    focusPublicMain()
  }

  return <button
    ref={buttonRef}
    className="public-back-to-top"
    type="button"
    aria-label={label}
    data-tooltip={label}
    onClick={handleClick}
  ><ArrowUp size={20} aria-hidden="true" focusable="false"/></button>
}

function PublicHome({switchLang}:{switchLang:()=>void}){
  const {t,i18n}=useTranslation()
  const navigate=useNavigate()
  const [openFaq,setOpenFaq]=useState<string|null>(null)
  const [showAllFaq,setShowAllFaq]=useState(false)
  const faqs=['what','audience','facilities','ai','standards','photos','measurements','results','certification','disabilities','start']
  return <div className="public-site">
    <PublicHeader switchLang={switchLang}/>
    <main id="main-content">
      <section className="public-hero">
        <div className="public-hero-copy">
          <p className="public-eyebrow">{t('public.heroEyebrow')}</p>
          <DemoPrivacyToast/>
          <h1>{t('public.heroTitle')}</h1>
          <p className="public-hero-description">{t('public.heroDescription')}</p>
          <div className="public-hero-actions">
            <button className="public-primary" onClick={()=>navigate('/register')}>{t('public.heroPrimary')}</button>
            <button className="public-text-action" onClick={()=>navigate('/how-it-works')}>{t('public.heroSecondary')}<ChevronRight size={17}/></button>
          </div>
        </div>
        <div className="public-hero-image" role="img" aria-label={i18n.language==='ar'?'مدخل مرفق مهيأ للوصول المبني':'Accessible architectural entrance'}/>
      </section>

      <section className="public-editorial" id="about">
        <div className="public-section-label">{t('public.aboutLabel')}</div>
        <div className="public-editorial-grid">
          <div>
            <h2>{t('public.aboutHeading')}</h2>
            <p>{t('public.aboutDescription')}</p>
            <button className="public-text-action" onClick={()=>navigate('/about')}>{t('public.aboutLink')}<ChevronRight size={17}/></button>
          </div>
          <div className="public-editorial-image" role="img" aria-label={t('public.architectureImageLabel')}/>
        </div>
      </section>

      <section className="public-audience">
        <p className="public-section-label">{t('public.audienceLabel')}</p>
        <h2>{t('public.audienceHeading')}</h2>
        <p className="public-audience-description">{t('public.audienceDescription')}</p>
        <div className="public-audience-details">
          <article className="public-audience-card">
            <Building2 className="public-audience-icon" size={26} strokeWidth={1.8} aria-hidden="true" focusable="false"/>
            <h3>{t('public.audienceToolsHeading')}</h3>
            <p>{t('public.audienceToolsDescription')}</p>
          </article>
          <article className="public-audience-card">
            <AccessibilityIcon className="public-audience-icon" size={26} strokeWidth={1.8} aria-hidden="true" focusable="false"/>
            <h3>{t('public.audienceImpactHeading')}</h3>
            <p>{t('public.audienceImpactDescription')}</p>
          </article>
        </div>
      </section>

      <section className="public-purpose">
        <p className="public-section-label">{t('public.purposeLabel')}</p>
        <h2>{t('public.purposeHeading')}</h2>
        <p>{t('public.purposeDescription')}</p>
      </section>

      <section className="public-faq" aria-labelledby="faq-heading">
        <div className="public-faq-layout">
          <div className="public-faq-copy">
            <p className="public-section-label">{t('public.faqLabel')}</p>
            <h2 id="faq-heading">{t('public.faqHeading')}</h2>
            <p>{t('public.faqSubtitle')}</p>
          </div>
          <div className="public-faq-content">
            <div className="public-faq-list" id="faq-list">
              {(showAllFaq?faqs:faqs.slice(0,4)).map(key=>{
                const expanded=openFaq===key
                const questionId=`faq-question-${key}`
                const answerId=`faq-answer-${key}`
                return <article className="public-faq-item" key={key}>
                  <h3>
                    <button id={questionId} className="public-faq-question" type="button" aria-expanded={expanded} aria-controls={answerId} onClick={()=>setOpenFaq(expanded?null:key)}>
                      <span>{t(`public.faq.${key}.question`)}</span>
                      <span className="public-faq-icon" aria-hidden="true">{expanded?'−':'+'}</span>
                    </button>
                  </h3>
                  <div id={answerId} className="public-faq-answer" role="region" aria-labelledby={questionId} hidden={!expanded}>
                    <p>{t(`public.faq.${key}.answer`)}</p>
                  </div>
                </article>
              })}
            </div>
            <button className="public-faq-toggle" type="button" aria-expanded={showAllFaq} aria-controls="faq-list" onClick={()=>{setShowAllFaq(!showAllFaq);setOpenFaq(null)}}>
              {showAllFaq?t('public.faqShowLess'):t('public.faqShowAll')}
            </button>
          </div>
          <div className="public-faq-contact">
            <p>{t('public.faqContactPrompt')}</p>
            <Link to="/contact">{t('public.faqContactLink')}</Link>
          </div>
        </div>
      </section>

      <section className="public-cta">
        <h2>{t('public.ctaHeading')}</h2>
        <p>{t('public.ctaDescription')}</p>
        <button className="public-primary public-primary-light" onClick={()=>navigate('/register')}>{t('public.ctaPrimary')}</button>
        <button className="public-cta-link" onClick={()=>navigate('/login')}>{t('public.ctaSecondary')}</button>
      </section>
    </main>
    <PublicFooter/>
  </div>
}

function PublicAbout({switchLang}:{switchLang:()=>void}){
  const {t}=useTranslation()
  const navigate=useNavigate()
  const sections=[
    {Icon:AccessibilityIcon,title:t('public.aboutSectionVisionTitle'),text:t('public.aboutSectionVisionText')},
    {Icon:ImageIcon,title:t('public.aboutSectionGoalTitle'),text:t('public.aboutSectionGoalText')},
    {Icon:ShieldCheck,title:t('public.aboutSectionTechnologyTitle'),text:t('public.aboutSectionTechnologyText')},
    {Icon:BarChart3,title:t('public.aboutSectionRoleTitle'),text:t('public.aboutSectionRoleText')},
  ]
  return <div className="public-site public-about-page">
    <PublicHeader switchLang={switchLang}/>
    <main id="main-content">
      <section className="public-about-intro">
        <div className="about-intro-heading"><p className="public-section-label">{t('public.navAbout')}</p><h1>{t('public.aboutPageHeading')}</h1></div>
        <p>{t('public.aboutPageDescription')}</p>
      </section>
      <section className="public-about-sections">{sections.map(({Icon,title,text})=><article key={title}><div className="about-principle-icon"><Icon aria-hidden="true" size={23}/></div><div><h2>{title}</h2><p>{text}</p></div></article>)}</section>
      <section className="public-cta about-compact-cta"><div><h2>{t('public.ctaHeading')}</h2><p>{t('public.ctaDescription')}</p></div><button className="public-primary public-primary-light" onClick={()=>navigate('/register')}>{t('public.ctaPrimary')}</button></section>
      <TeamSection/>
    </main>
    <PublicFooter/>
  </div>
}

function HowItWorks({switchLang,user}:{switchLang:()=>void,user:User|null}){
  const {t,i18n}=useTranslation()
  const navigate=useNavigate()
  const ar=i18n.language==='ar'
  const tr=(a:string,b:string)=>ar?a:b
  const [view,setView]=useState<'original'|'detection'|'results'>('detection')
  const [originalZoom,setOriginalZoom]=useState(false)
  const image=import.meta.env.BASE_URL+'examples/ramp-original.jpeg'
  const stages=[
    {Icon:UploadCloud,title:tr('إدخال البيانات','Provide inputs'),desc:tr('اختيار المنحدر وإرفاق صورة واضحة وإدخال القياسات المتاحة.','Choose the ramp, upload a clear photo and enter available measurements.')},
    {Icon:ImageIcon,title:tr('التحليل الذكي','Visual analysis'),desc:tr('اكتشاف المنحدر وتحليل خصائصه البصرية.','Detect the ramp and analyze visual features.')},
    {Icon:ClipboardCheck,title:tr('تقييم المعايير','Evaluate criteria'),desc:tr('مقارنة القياسات المدخلة بالاشتراطات المرجعية.','Compare supplied measurements with reference requirements.')},
    {Icon:FileText,title:tr('النتائج والتقرير','Results and report'),desc:tr('عرض الجاهزية والتغطية وفرص التحسين وإصدار التقرير.','Review readiness, coverage, improvements and export a report.')}
  ]
  const defaultExampleMeasurements={width:'1000',slope:'4',light:'100'}
  const [exampleMeasurements,setExampleMeasurements]=useState(defaultExampleMeasurements)
  const changeExampleMeasurement=(key:keyof typeof exampleMeasurements,value:string)=>setExampleMeasurements(prev=>({...prev,[key]:value}))
  // Match the existing assessment form: millimetres in the UI, centimetres in storage.
  const criteria=evaluateRampCriteria({
    ramp_width:exampleMeasurements.width.trim()===''?'':String(Number(exampleMeasurements.width)/10),
    ramp_slope:exampleMeasurements.slope,
    ramp_illumination:exampleMeasurements.light
  },rampExample.detected_objects.length)
  const {meets,failed,pending,evaluated,coverage,readiness}=summarizeRampCriteria(criteria)
  const exampleFields=[
    {key:'width',label:tr('العرض الصافي بين الدرابزين','Clear width between handrails'),shortLabel:tr('العرض الصافي','Clear width'),unit:tr('ملم','mm'),hint:<><bdi dir="ltr">950–1100</bdi> {tr('ملم','mm')}</>},
    {key:'slope',label:tr('ميل المنحدر','Ramp slope'),shortLabel:tr('الميل','Slope'),unit:'%',hint:<bdi dir="ltr">4–6.25%</bdi>},
    {key:'light',label:tr('الإضاءة','Illumination'),shortLabel:tr('الإضاءة','Lighting'),unit:tr('لوكس','lux'),hint:tr('100 لوكس على الأقل','Minimum 100 lux')}
  ] as const
  const exampleFinding=(c:typeof criteria[number])=>{
    if(c.status==='meets')return tr('القياس المدخل مستوفٍ للاشتراط.','The supplied measurement meets the requirement.')
    if(c.status==='requires_verification')return tr('يلزم توفير قياس صالح والتحقق منه ميدانيًا.','A valid measurement and on-site verification are required.')
    return tr('القياس المدخل خارج الاشتراط المرجعي.','The supplied measurement is outside the reference requirement.')
  }
  const names:Record<string,string>={'RAMP-WIDTH':tr('العرض الصافي بين الدرابزين','Clear width between handrails'),'RAMP-SLOPE':tr('ميل المنحدر','Ramp slope'),'RAMP-ILLUMINATION':tr('إضاءة المنحدر','Ramp illumination')}
  const requirement=(id:string)=>id==='RAMP-WIDTH'?<><bdi dir="ltr">950–1100</bdi> {tr('ملم بين الدرابزين','mm between handrails')}</>:id==='RAMP-SLOPE'?<bdi dir="ltr">4–6.25%</bdi>:tr('100 لوكس على الأقل','Minimum 100 lux')
  const units:Record<string,string>={mm:tr('ملم','mm'),'%':'%',lux:tr('لوكس','lux')}
  return <div className="public-site how-page how-refined">
    <PublicHeader switchLang={switchLang}/>
    <main id="main-content">
      <section className="how-process">
        <h2>{tr('رحلة التقييم','The assessment journey')}</h2>
        <div className="how-stages compact-stages">{stages.map(({Icon,title,desc})=><article className="compact-stage" key={title}><div className="compact-stage-icon"><Icon size={24} aria-hidden="true"/></div><h3>{title}</h3><p>{desc}</p></article>)}</div>
      </section>
      <section className="how-demo">
        <div className="how-example-heading"><div><h1>{tr('كيف يرى مُهيّأ عناصر الوصول؟','How does MUHAYYA see accessibility features?')}</h1><p>{tr('استكشف تحليل صورة منحدر وجرّب أثر القياسات على الجاهزية.','Explore a ramp analysis and try how measurements affect readiness.')}</p></div><span className="example-category"><AccessibilityIcon size={17}/>{tr('المنحدرات','Ramps')}</span></div>
        <div className="example-card">
          <div className="example-tabs" role="group" aria-label={tr('مراحل المثال','Example stages')}>
            {([['original',tr('الصورة الأصلية','Original image')],['detection',tr('الاكتشاف الذكي','AI detection')],['results',tr('المعايير والجاهزية','Criteria & readiness')]] as const).map(([key,label])=><button type="button" key={key} aria-pressed={view===key} onClick={()=>setView(key)}>{label}</button>)}
          </div>
          {view==='original'?<div className="example-original"><button type="button" aria-label={tr('تكبير الصورة الأصلية','Enlarge original image')} className="example-original-image" onClick={()=>setOriginalZoom(true)}><img src={image} alt={tr('الصورة الأصلية للمنحدر والدرابزين','Original ramp and handrail photograph')}/><span><Search size={17}/>{tr('تكبير','Enlarge')}</span></button><div><h3>{tr('الصورة المدخلة','Input photograph')}</h3><p>{tr('تُستخدم الصورة لاكتشاف المنحدر وخصائصه البصرية. وتُستكمل القياسات الفعلية اللازمة للتقييم من مدخلات المستخدم.','The visual model detects the ramp and visible features. Physical measurements required for the assessment are supplied by the user.')}</p><button className="secondary" onClick={()=>setView('detection')}>{tr('عرض الاكتشاف الذكي','View AI detection')}<ChevronRight size={17}/></button></div></div>
          :view==='detection'?<div className="example-detection"><RampDetectionPreview detections={rampExample.detected_objects} sourceUrl={image} arabic={ar}/><p className="example-note">{tr('مخرجات فعلية من YOLO11n وOpenCV. ثقة الاكتشاف ليست مطابقة للمعايير، والبكسل ليس قياسًا ميدانيًا.','Actual YOLO11n and OpenCV output. Detection confidence is not compliance; pixels are not physical measurements.')}</p></div>
          :<div className="example-results">
            <section className="example-simulation" aria-labelledby="example-simulation-title">
              <div className="example-simulation-heading"><div><h3 id="example-simulation-title">{tr('جرّب التقييم بنفسك','Try the assessment yourself')}</h3><p>{tr('غيّر القياسات أو اتركها فارغة.','Edit measurements or leave them blank.')}</p></div><div className="example-simulation-actions"><button type="button" className="secondary example-scenario" onClick={()=>setExampleMeasurements({width:'800',slope:'8',light:'80'})}>{tr('جرّب مثالًا غير مستوفٍ','Try a non-compliant example')}</button><button className="secondary example-reset" type="button" onClick={()=>setExampleMeasurements(defaultExampleMeasurements)}><RefreshCw size={15}/>{tr('إعادة ضبط','Reset')}</button></div></div>
              <div className="example-measurement-grid">{exampleFields.map(f=><label key={f.key} className="example-measurement-label" htmlFor={'example-'+f.key}><span className="example-field-caption"><strong className="example-full-label">{f.label}</strong><strong className="example-short-label">{f.shortLabel}</strong><small id={'example-hint-'+f.key}>{f.hint}</small></span><div className="unit-input"><input id={'example-'+f.key} aria-label={f.label} type="number" inputMode="decimal" min="0" step="any" value={exampleMeasurements[f.key]} onChange={e=>changeExampleMeasurement(f.key,e.target.value)} aria-describedby={'example-hint-'+f.key} dir="ltr"/><span>{f.unit}</span></div></label>)}</div>
            </section>
            <div aria-live="polite" className="visually-hidden">{tr(`الجاهزية: ${readiness===null?'غير متاحة':readiness+'%'}، التغطية: ${coverage}%، مستوفٍ: ${meets}، غير مستوفٍ: ${failed}، يتطلب التحقق: ${pending}`,`Readiness: ${readiness===null?'not available':readiness+'%'}, coverage: ${coverage}%, meets: ${meets}, does not meet: ${failed}, requires verification: ${pending}`)}</div>
            <div className="example-result-summary"><div className="example-overview"><div className="ramp-score-grid">
              {[[tr('جاهزية المعايير المقيّمة','Evaluated criteria readiness'),readiness,tr('من المعايير التي أمكن تقييمها','Of evaluated criteria')],[tr('تغطية المعايير','Assessment coverage'),coverage,tr(`${evaluated} من أصل ${criteria.length} معايير`,`${evaluated} of ${criteria.length} criteria evaluated`)]].map(([label,value,detail],i)=><div className="ramp-score-box" key={i}><span>{label}</span><strong dir="ltr">{value===null?'—':value+'%'}</strong><div className={'ramp-progress'+(i?' coverage':'')}><div style={{width:String(value??0)+'%'}}/></div><small>{detail}</small></div>)}
            </div>
            <div className="ramp-status-grid">{[['meets',meets,tr('مستوفٍ','Meets')],['notMeet',failed,tr('غير مستوفٍ','Does not meet')],['verify',pending,tr('يتطلب تحققًا','Verify')]].map(([cls,count,label])=><div key={cls}><strong>{count}</strong><span className={'status '+cls}>{label}</span></div>)}</div></div>
            <div className="example-criteria-heading"><h3>{tr('تفاصيل المعايير','Criterion findings')}</h3><a href={GUIDE_URL} target="_blank" rel="noopener noreferrer">{tr('الدليل المرجعي','Reference guide')} <ChevronRight size={12}/></a></div>
            <div className="example-criteria">{criteria.map(c=><article key={c.identifier}><div className="example-criterion-title"><strong>{names[c.identifier]}</strong><span className={'status example-criterion-status '+(c.status==='meets'?'meets':c.status==='does_not_meet'?'notMeet':'verify')} title={exampleFinding(c)}>{c.status==='meets'?tr('مستوفٍ','Meets'):c.status==='does_not_meet'?tr('غير مستوفٍ','Does not meet'):tr('يتطلب تحققًا','Verify')}</span></div><div className="example-criterion-values"><div><small>{tr('القياس','Measured')}</small><b>{c.measured_value===null?'—':c.measurement_unit==='%'?<bdi dir="ltr">{c.measured_value}%</bdi>:<><bdi dir="ltr">{Number(c.measured_value.toPrecision(12))}</bdi> {units[c.measurement_unit]}</>}</b></div><div><small>{tr('الاشتراط','Requirement')}</small><b>{requirement(c.identifier)}</b></div></div>{c.status!=='meets'&&<p className={`example-finding ${c.status==='does_not_meet'?'finding-fail':'finding-verify'}`}>{exampleFinding(c)}</p>}<small className="example-standard">{tr('الدليل المرجعي، ص.','Reference guide, p.')} {c.identifier==='RAMP-SLOPE'?12:11}</small></article>)}</div>
            </div><p className="example-note">{tr('قياسات افتراضية غير مستخرجة من الصورة ولا تُحفظ. النتيجة أولية للمعايير الثلاثة وفق الدليل المبسط لمعايير الوصول الشامل، وليست اعتمادًا رسميًا.','Hypothetical inputs, not image-derived or saved. Preliminary results for three criteria from the Simplified Universal Accessibility Guide, not official certification.')}</p>
          </div>}
        </div>
        {originalZoom&&<PresentationDialog wide title={tr('الصورة الأصلية','Original photograph')} closeLabel={tr('إغلاق','Close')} onClose={()=>setOriginalZoom(false)}><img className="dialog-original-image" src={image} alt={tr('المنحدر','Ramp')}/></PresentationDialog>}
      </section>
      <section className="how-details-compact">
        <details><summary>{tr('التقنيات المستخدمة','Technology used')}</summary><p>{tr('نموذج YOLO11n لاكتشاف المنحدرات، وOpenCV لتحليل الحواف في الصورة، ومحرك قواعد لمقارنة القياسات المدخلة بالاشتراطات المرجعية.','YOLO11n detects ramps; OpenCV analyzes image-space edges; a rule-based engine compares supplied measurements with reference requirements.')}</p></details>
        <details><summary>{tr('كيف تُحسب الجاهزية والتغطية؟','How are readiness and coverage calculated?')}</summary><p>{tr('الجاهزية = عدد المعايير المستوفية ÷ عدد المعايير المقيّمة. التغطية = عدد المعايير التي أمكن تقييمها ÷ إجمالي المعايير المختارة. تضرب النتيجتان في 100، ولا تُحسب حالات التحقق ضمن المعايير المقيّمة.','Readiness = met criteria ÷ evaluated criteria; coverage = evaluated criteria ÷ all selected criteria. Both are multiplied by 100. Criteria requiring verification do not count as evaluated.')}</p></details>
        <details><summary>{tr('حدود التقييم والتحقق الميداني','Assessment limitations and field verification')}</summary><p>{t('public.verificationDescription')} {t('public.verificationAdditional')}</p><p>{tr('لا يُعدّ التقييم شهادة اعتماد رسمية.','The assessment is not an official certification.')}</p></details>
      </section>
      <section className="public-cta how-cta"><h2>{t('public.howCtaHeading')}</h2><p className="how-cta-description">{t('public.howCtaDescription')}</p><button type="button" className="public-primary public-primary-light" onClick={()=>navigate(user?'/new':'/register')}>{t('public.howCtaPrimary')}</button></section>
    </main>
    <PublicFooter/>
  </div>
}

function Auth({onAuth,switchLang,initialMode='login'}:{onAuth:(u:User)=>void,switchLang:()=>void,initialMode?:'login'|'register'}){
  const {t,i18n}=useTranslation()
  const [mode,setMode]=useState<'login'|'register'|'forgot'>(initialMode)
  const [showPassword,setShowPassword]=useState(false)
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)
  const submit=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();setError('');setLoading(true)
    const fd=new FormData(e.currentTarget)
    if(mode==='forgot'){setError(t('auth.demoNote'));setLoading(false);return}
    if(mode==='register'&&fd.get('password')!==fd.get('confirm')){setError(i18n.language==='ar'?'كلمتا المرور غير متطابقتين':'Passwords do not match');setLoading(false);return}
    try{
      if(mode==='register')await api('/auth/register',{method:'POST',body:JSON.stringify({name:fd.get('name'),email:fd.get('email'),password:fd.get('password'),organization:fd.get('organization')||null})})
      const data=await api('/auth/login',{method:'POST',body:JSON.stringify({email:fd.get('email'),password:fd.get('password')})})
      setDemoToken(data.access_token)
      onAuth(await api('/auth/me'))
    }catch(err){setError(err instanceof Error?err.message:'Unable to continue')}
    finally{setLoading(false)}
  }
  return <main id="main-content" className="auth-page"><section className="auth-aside"><div className="auth-branding"><Logo/><div className="auth-branding-copy"><h1>{i18n.language==='ar'?'نحو مرافق أكثر إتاحةً للجميع':'Towards More Accessible Facilities for All'}</h1><p>{i18n.language==='ar'?'منصّة ذكيّة تدعم التقييم المبدئيّ لإمكانيّة الوصول في المرافق العامّة.':'An intelligent platform supporting preliminary accessibility assessments of public facilities.'}</p></div></div></section><section className="auth-main"><div className="auth-utility-controls"><AccessibilityTrigger/><button className="lang-btn" onClick={switchLang}><Languages size={18}/>{i18n.language==='ar'?'English':'العربية'}</button></div><form className="auth-card" onSubmit={submit}><NavLink className="auth-back-home" to="/"><ChevronRight size={16}/>{t('auth.backHome')}</NavLink><div className="auth-mobile-logo"><Logo/></div><h2>{mode==='login'?t('auth.login'):mode==='register'?t('auth.register'):t('auth.forgot')}</h2>
    {mode==='register'&&<label>{t('auth.name')}<input name="name" required autoComplete="name"/></label>}
    <label>{t('auth.email')}<input name="email" type="email" required autoComplete="email"/></label>
    {mode!=='forgot'&&<label>{t('auth.password')}<div className="password-field"><input name="password" type={showPassword?'text':'password'} required minLength={6} autoComplete={mode==='login'?'current-password':'new-password'}/><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-pressed={showPassword} aria-label={showPassword?(i18n.language==='ar'?'إخفاء كلمة المرور':'Hide password'):(i18n.language==='ar'?'إظهار كلمة المرور':'Show password')}>{showPassword?(i18n.language==='ar'?'إخفاء':'Hide'):(i18n.language==='ar'?'إظهار':'Show')}</button></div></label>}
    {mode==='register'&&<><label>{t('auth.confirm')}<input name="confirm" type={showPassword?'text':'password'} required/></label><label>{t('auth.organization')}<input name="organization"/></label></>}
    {error&&<div className="form-error" role="alert" aria-live="polite">{error}</div>}<button className="primary full" disabled={loading} type="submit">{loading?'…':mode==='login'?t('auth.signIn'):mode==='register'?t('auth.register'):t('auth.submit')}</button>
    {mode==='login'&&<div className="auth-links"><button type="button" onClick={()=>setMode('forgot')}>{t('auth.forgot')}</button><button type="button" onClick={()=>setMode('register')}>{t('auth.noAccount')} {t('auth.register')}</button></div>}
    {mode!=='login'&&<button type="button" className="text-btn" onClick={()=>setMode('login')}>{t('auth.login')}</button>}
  </form></section></main>
}

function PageHead({title,subtitle,action}:{title:string,subtitle?:string,action?:ReactNode}){return <div className="page-head"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>}

function Dashboard({user,facility}:{user:User,facility:Facility}){
  const {t,i18n}=useTranslation();const navigate=useNavigate();const [items,setItems]=useState<Assessment[]>([]);const [loading,setLoading]=useState(true);const [loadError,setLoadError]=useState('')
  const [summary,setSummary]=useState<{total_assessments:number,completed_assessments:number,verification_assessments:number,generated_reports:number,latest_assessment:any}|null>(null)
  useEffect(()=>{Promise.all([api('/assessments'),api('/dashboard')]).then(([assessments,data])=>{setItems(assessments);setSummary(data)}).catch(()=>setLoadError(t('common.loadError'))).finally(()=>setLoading(false))},[t])
  const latest=summary?.latest_assessment
  return <>
    <section className="dashboard-hero">
      <div className="hero-image" aria-hidden="true"/>
      <div className="hero-copy">
        <p className="eyebrow">{t('dashboard.welcome')}، <strong>{user.name}</strong></p>
        <h1>{t('dashboard.heroTitle')}</h1>
        <p>{t('dashboard.heroText')}</p>
        <button className="hero-action" onClick={()=>navigate('/new')}><Plus size={18}/>{t('dashboard.start')}</button>
      </div>
    </section>

    

    {loading?<div className="card loading-card"><div className="skeleton"/><div className="skeleton"/></div>:loadError?<div className="form-error" role="alert">{loadError}</div>:summary&&<>
      <div className="metric-grid">
        <Metric icon={ClipboardCheck} value={summary.total_assessments} label={t('dashboard.total')}/>
        <Metric icon={CheckCircle2} value={summary.completed_assessments} label={t('dashboard.completed')}/>
        <Metric icon={AlertTriangle} value={summary.verification_assessments} label={t('dashboard.verification')}/>
        <Metric icon={FileText} value={summary.generated_reports} label={t('dashboard.reports')}/>
      </div>
      <div className="dashboard-content-grid">
        <section className="card recent">
          <div className="card-head"><h2>{t('dashboard.recent')}</h2>{items.length>0&&<button className="text-btn" onClick={()=>navigate('/history')}>{t('dashboard.viewAll')}</button>}</div>
          {items.length?items.slice(0,4).map(a=><button className="assessment-row" key={a.id} aria-label={`${assessmentName(a,t)}${a.assessment_name?` — ${t('dashboard.assessmentLabel',{id:assessmentReference(a.id)})}`:''} — ${a.facility_name}`} onClick={()=>navigate(a.status==='draft'?`/new?resume=${a.id}`:`/assessment/${a.id}`)}>
            <div className="facility-mark">{a.categories.includes('parking')?<Building2 size={18}/>:<ClipboardCheck size={18}/>}</div>
            <div><strong><bdi>{assessmentName(a,t)}</bdi></strong><span>{a.assessment_name&&<>{t('dashboard.assessmentLabel',{id:assessmentReference(a.id)})} · </>}{a.categories.map(c=>t(`categories.${c}`)).join(' · ')}</span><small>{a.facility_name}</small></div>
            <div className="row-meta"><Status status={a.status}/><small>{displayDate(a.assessment_date,i18n.language)}</small>{a.status==='draft'&&<span className="resume-label">{i18n.language==='ar'?'استكمال التقييم':'Resume Assessment'}</span>}</div>
          </button>):<div className="recent-empty"><strong>{t('dashboard.empty')}</strong><p>{t('dashboard.emptyText')}</p><button className="secondary" onClick={()=>navigate('/new')}><Plus size={16}/>{t('dashboard.start')}</button></div>}
        </section>
        <section className="card latest-result">
          <div className="card-head"><h2>{t('dashboard.latest')}</h2></div>
          {latest?<><div className="latest-layout">{latest.image_id?<div className="latest-thumb"><ImagePreview id={latest.image_id} alt={latest.facility_name}/></div>:<div className="latest-thumb latest-placeholder"><Building2 size={28}/></div>}<div><span className="latest-category">{latest.categories.map((c:string)=>t(`categories.${c}`)).join(' · ')}</span><strong><bdi>{assessmentName(latest,t)}</bdi></strong><small>{latest.facility_name} · {displayDate(latest.assessment_date,i18n.language)}</small><Status status={latest.status}/></div></div>{latest.readiness_score!==null&&latest.readiness_score!==undefined&&<div className="latest-score"><span>{i18n.language==='ar'?'جاهزية المعايير المقيّمة':'Readiness of evaluated criteria'}</span><strong dir="ltr">{latest.readiness_score}%</strong></div>}{typeof latest.assessment_coverage==='number'&&<div className="latest-coverage"><span>{i18n.language==='ar'?'تغطية المعايير':'Assessment coverage'}</span><strong dir="ltr">{latest.assessment_coverage}%</strong></div>}<button className="secondary full-report" onClick={()=>navigate(`/assessment/${latest.id}`)}>{t('dashboard.viewReport')}<ChevronRight size={16}/></button></>:<div className="latest-empty"><div className="empty-art"><ClipboardCheck size={26}/></div><strong>{t('dashboard.noResult')}</strong><p>{t('dashboard.noResultText')}</p></div>}
        </section>
      </div>
      <section className="card registered-facility-card">
        <div className="facility-mark"><Building2 size={20}/></div>
        <div className="registered-facility-details">
          <h2>{t('dashboard.registeredFacility')}</h2>
          <strong>{facility.name}</strong>
          <p>{facilityType(facility,t)} · {t('facility.makkahCity')}</p>
          <small>{t('facility.publicId')}: {facility.public_id||'—'}</small>
        </div>
        <button className="text-btn" onClick={()=>navigate('/facility')}>{t('dashboard.viewFacility')}</button>
      </section>
    </>}
  </>
}
function Metric({icon:Icon,value,label}:{icon:any,value:number,label:string}){return <div className="metric-card"><div className="metric-icon"><Icon size={20}/></div><div><strong>{value}</strong><span>{label}</span></div></div>}
const workflowStatusKeys:Record<string,string>={draft:'draft',awaiting_analysis:'awaitingAnalysis',analyzing:'analyzing',needs_info:'additionalInfo',verification:'additionalInfo',completed:'completed',failed:'analysisFailed'}
const workflowStatusClasses:Record<string,string>={draft:'draft',awaiting_analysis:'draft',analyzing:'analyzing',needs_info:'verify',verification:'verify',completed:'meets',failed:'notMeet'}
function Status({status}:{status:string}){const {t}=useTranslation();const key=workflowStatusKeys[status]||'unknownStatus';const cls=workflowStatusClasses[status]||'draft';return <span className={`status ${cls}`}>{t(`common.${key}`)}</span>}

const categoryKeys=['parking','ramps','entrances','elevators'] as const
const workflowSteps=(t:TFunction)=>[t('assessment.stepInfo'),t('assessment.stepCategories'),t('assessment.images'),t('assessment.measurements'),t('analysis.title')]

type WorkflowForm={name:string,facility:string,type:string,location:string,date:string,notes:string}
type SavedDraftInputs={step:number,form:WorkflowForm,measurements:Record<string,string>}
type EarlyDraftInputs={step:number,form:WorkflowForm,selected:string[]}
type WorkflowSnapshot={step:number,assessmentId:number|null,originalAssessmentId:number|null,reassessmentSource:Assessment|null,savedName:string|null,savedDate:string,legacyName:string,form:WorkflowForm,selected:string[],savedSelected:string[],files:AssessmentImage[],measurements:Record<string,string>}

function NewAssessment(){
  const {t,i18n}=useTranslation();const navigate=useNavigate()
  const location=useLocation()
  const [initial]=useState<WorkflowSnapshot|null>(()=>{
    if(location.state?.restoreAssessment){
      const stored=sessionStorage.getItem('muhayya-assessment-return')
      if(stored){try{return JSON.parse(stored) as WorkflowSnapshot}catch{return null}}
    }
    if(location.search)return null
    const early=readLocal<EarlyDraftInputs|null>('draft-start',null)
    return early?{step:early.step===2?2:1,assessmentId:null,originalAssessmentId:null,reassessmentSource:null,savedName:null,savedDate:'',legacyName:'',form:early.form,selected:early.selected,savedSelected:[],files:[],measurements:{}}:null
  })
  const restored=useRef(Boolean(initial))
  const [searchParams]=useSearchParams()
  const [step,setStep]=useState(initial?.step??1);const [assessmentId,setAssessmentId]=useState<number|null>(initial?.assessmentId??null)
  const [originalAssessmentId,setOriginalAssessmentId]=useState<number|null>(initial?.originalAssessmentId??null)
  const [reassessmentSource,setReassessmentSource]=useState<Assessment|null>(initial?.reassessmentSource??null)
  const [savedName,setSavedName]=useState<string|null>(initial?.savedName??null);const [legacyName,setLegacyName]=useState(initial?.legacyName??'')
  const [savedDate,setSavedDate]=useState(initial?.savedDate??'')
  const [nameError,setNameError]=useState('')
  const [facility,setRegisteredFacility]=useState<Facility|null>(null)
  const [form,setForm]=useState<WorkflowForm>(()=>initial?.form??{name:'',facility:'',type:'',location:'',date:new Intl.DateTimeFormat('sv-SE',{
      timeZone:'Asia/Riyadh',
      year:'numeric',
      month:'2-digit',
      day:'2-digit'
    }).format(new Date()),notes:''})
  const [selected,setSelected]=useState<string[]>(initial?.selected??[]);const [files,setFiles]=useState<AssessmentImage[]>(initial?.files??[])
  const [savedSelected,setSavedSelected]=useState<string[]>(initial?.savedSelected??[])
  const [measurements,setMeasurements]=useState<Record<string,string>>(initial?.measurements??{});const [error,setError]=useState('')
  const [busy,setBusy]=useState(false);const [analysisAvailable,setAnalysisAvailable]=useState<boolean|null>(null)
  const [progress,setProgress]=useState<AnalysisProgress|null>(null)
  const [draftReady,setDraftReady]=useState(!searchParams.get('resume')&&!searchParams.get('reassess')||Boolean(initial))
  const [draftSave,setDraftSave]=useState<'saved'|'error'|null>(null)
  const [resetEarly,setResetEarly]=useState(false)
  const active=useRef(true);useEffect(()=>{active.current=true;return()=>{active.current=false}},[])
  useEffect(()=>{api('/facilities/me').then(f=>{setRegisteredFacility(f);if(f)setForm(v=>({...v,facility:f.name,type:f.facility_type,location:f.location||''}))}).catch(()=>setRegisteredFacility(null))},[])
  useEffect(()=>{
    if(restored.current){sessionStorage.removeItem('muhayya-assessment-return');restored.current=false;return}
    const resumeId=searchParams.get('resume')
    const reassessId=searchParams.get('reassess')
    const targetId=resumeId||reassessId
    if(!targetId)return
    if(reassessId)setOriginalAssessmentId(Number(reassessId))
    Promise.all([api(`/assessments/${targetId}`),api(`/assessments/${targetId}/images`)])
      .then(([assessment,images])=>{
        if(resumeId){
          if(assessment.status!=='draft'){navigate(`/assessment/${assessment.id}`,{replace:true});return}
          setOriginalAssessmentId(assessment.original_assessment_id??null)
          const fallback=t('dashboard.assessmentLabel',{id:assessmentReference(assessment.id)})
          setAssessmentId(Number(resumeId));setSavedName(assessment.assessment_name);setLegacyName(fallback)
          setSavedDate(assessment.assessment_date)
          setForm(v=>({...v,name:assessment.assessment_name||fallback,date:assessment.assessment_date,notes:assessment.notes||''}))
        }else{
          setReassessmentSource(assessment)
          setForm(v=>({...v,date:assessment.assessment_date,notes:assessment.notes||''}))
        }
        setSelected(Array.isArray(assessment.categories)?assessment.categories:[])
        setSavedSelected(resumeId&&Array.isArray(assessment.categories)?assessment.categories:[])
        setMeasurements(assessment.measurements||{})
        setFiles(resumeId?images:[])
        setStep(resumeId?assessment.workflow_step||3:1)
        const saved=resumeId?readLocal<SavedDraftInputs|null>('draft-inputs-'+resumeId,null):null
        if(saved){setForm(v=>({...v,name:saved.form.name,date:saved.form.date,notes:saved.form.notes}));setMeasurements(saved.measurements);setStep(Math.max(1,Math.min(5,saved.step)))}
        setDraftReady(true)
      })
      .catch(()=>setError(i18n.language==='ar'?'تعذر استئناف المسودة':'Unable to resume the draft'))
  },[searchParams])
  useEffect(()=>{
    if(!draftReady||busy)return
    try{
      if(assessmentId)writeLocal('draft-inputs-'+assessmentId,{step,form,measurements} satisfies SavedDraftInputs)
      else if(!searchParams.get('resume')&&!searchParams.get('reassess')){
        if(!form.name.trim()&&!form.notes.trim()&&!selected.length&&step===1){removeLocal('draft-start');setDraftSave(null);return}
        writeLocal('draft-start',{step,form,selected} satisfies EarlyDraftInputs)
      }else return
      setDraftSave('saved')
    }catch{setDraftSave('error')}
  },[assessmentId,step,form,measurements,selected,draftReady,busy,searchParams])
  const input=useRef<HTMLInputElement>(null)
  const nameInput=useRef<HTMLInputElement>(null)
  const steps=workflowSteps(t)
  const refreshAnalysisAvailability=async()=>{
    try{const status=await api('/analysis/status');setAnalysisAvailable(Boolean(status.available))}
    catch{setAnalysisAvailable(false)}
  }
  useEffect(()=>{refreshAnalysisAvailability()},[])

  const guidance:Record<string,{title:string,items:string[]}>={
    parking:{title:i18n.language==='ar'?'إرشادات تصوير المواقف المخصصة':'Accessible Parking Photography Guidance',items:i18n.language==='ar'?['صور مكان الوقوف كاملاً مع مسارات الوصول المجاورة','أدرج العلامات واللوحات والإشارات المرئية','تجنب الوقوف المركبة أمام العناصر المهمة','التقط زوايا إضافية عند وجود ازدحام بصري']:['Capture the complete parking space and adjacent access aisle','Include markings, signage, and identification','Avoid parked vehicles blocking important features','Use additional angles when visual obstructions exist']},
    ramps:{title:i18n.language==='ar'?'إرشادات تصوير المنحدر':'Ramp Photography Guidance',items:i18n.language==='ar'?['أظهر بداية المنحدر ونهايته كاملة','أدرج الدرابزينات والعوائق القريبة','تجنب التقريب أو قص حواف المنحدر','التقط صوراً إضافية من عدة زوايا']:['Show the complete ramp from beginning to end','Include handrails and nearby obstructions','Avoid cropping the ramp edges','Capture additional angles when needed']},
    entrances:{title:i18n.language==='ar'?'إرشادات تصوير الأبواب':'Door Photography Guidance',items:i18n.language==='ar'?['أظهر المدخل ومسار الوصول المحيط به','أدرج فتحة الباب والعتبة إن ظهرتا','تجنب قص الباب أو العتبة','التقط مسار الدخول من الخارج والداخل']:['Capture the complete entrance and approach route','Include the door opening and threshold where visible','Avoid cropping important entrance details','Photograph approach routes from outside and inside']},
    elevators:{title:i18n.language==='ar'?'إرشادات تصوير المصعد':'Elevator Photography Guidance',items:i18n.language==='ar'?['أظهر مدخل المصعد والباب كاملاً','أدرج لوحة التحكم والمساحة الداخلية عند توفرها','تجنب انعكاسات الإضاءة أو الازدحام','التقط مقطعاً واضحاً لأزرار التحكم']:['Show the elevator entrance and door completely','Include controls and relevant interior features','Avoid glare and visual obstruction','Capture controls clearly']},
  }

  const nameUpdate=()=>savedName===null&&form.name.trim()===legacyName?{}:{assessment_name:form.name.trim()}
  const nextFromInfo=async()=>{
    if(!validAssessmentName(form.name)){setNameError(t('assessment.nameInvalid'));nameInput.current?.focus();return}
    setNameError('');setError('')
    if(assessmentId){
      setBusy(true)
      try{
        const updates={...nameUpdate(),assessment_date:form.date,notes:form.notes}
        const result=await api(`/assessments/${assessmentId}`,{method:'PATCH',body:JSON.stringify(updates)})
        setSavedName(result.assessment_name);setSavedDate(form.date)
      }catch{setError(t('assessment.renameFailed'));return}
      finally{setBusy(false)}
    }
    setStep(2)
  }
  const createAssessment=async()=>{
    if(!facility||!selected.length)return
    setBusy(true);setError('')
    try{
      if(assessmentId){
        const r=await api(`/assessments/${assessmentId}`,{method:'PATCH',body:JSON.stringify({...nameUpdate(),assessment_date:form.date,notes:form.notes,categories:selected,workflow_step:3})})
        setSavedName(r.assessment_name);setSavedDate(form.date);setSavedSelected(selected);setStep(3)
      }else{
        const r=await api('/assessments',{method:'POST',body:JSON.stringify({assessment_name:form.name.trim(),facility_name:facility.name,facility_type:facility.facility_type,location:facility.location,assessment_date:form.date,notes:form.notes,categories:selected,measurements,original_assessment_id:originalAssessmentId})})
        setAssessmentId(r.id);setSavedName(r.assessment_name);setSavedDate(form.date);setSavedSelected(selected);setStep(3);removeLocal('draft-start');setDraftReady(false);navigate(`/new?resume=${r.id}`,{replace:true})
      }
    }catch(e){setError(e instanceof Error?e.message:'Unable to create assessment')}
    finally{setBusy(false)}
  }
  const addFiles=async(list:FileList|null)=>{
    if(!list||!assessmentId||busy)return
    setBusy(true);setError('')
    const fd=new FormData()
    for(const file of Array.from(list)){if(!['image/jpeg','image/png'].includes(file.type)){setError(i18n.language==='ar'?'يرجى اختيار ملفات JPG أو PNG فقط':'Only JPG and PNG files are supported');continue}fd.append('files',file)}
    fd.append('category',selected[0]||'ramps');fd.append('note','')
    try{if(Array.from(fd.entries()).some(x=>x[0]==='files')){const r=await api(`/assessments/${assessmentId}/images`,{method:'POST',body:fd});setFiles(v=>[...v,...r])}}catch(e){setError(e instanceof Error?e.message:'Upload failed')}
    finally{setBusy(false);if(input.current)input.current.value=''}
  }
  const savePhotoStep=async()=>{if(!assessmentId)return;setBusy(true);setError('');try{await api(`/assessments/${assessmentId}`,{method:'PATCH',body:JSON.stringify({workflow_step:4})});setStep(4)}catch(e){setError(e instanceof Error?e.message:t('common.actionError'))}finally{setBusy(false)}}
  const saveMeasurements=async()=>{if(!assessmentId)return;if(selected[0]==='ramps'&&validateMeasurements(measurements).invalid.length){setError(i18n.language==='ar'?'صححي القياسات غير الصالحة أولًا.':'Correct invalid measurements first.');return}setBusy(true);setError('');try{await api(`/assessments/${assessmentId}`,{method:'PATCH',body:JSON.stringify({measurements,workflow_step:5})});setStep(5)}catch(e){setError(e instanceof Error?e.message:t('common.actionError'))}finally{setBusy(false)}}
  const editFacility=()=>{
    const snapshot:WorkflowSnapshot={step,assessmentId,originalAssessmentId,reassessmentSource,savedName,savedDate,legacyName,form,selected,savedSelected,files,measurements}
    try{sessionStorage.setItem('muhayya-assessment-return',JSON.stringify(snapshot));navigate('/facility',{state:{assessmentReturn:location.pathname+location.search}})}
    catch{setError(t('common.actionError'))}
  }
  const runAnalysis=async()=>{
    if(!assessmentId)return
    if(!analysisAvailable){setError(t('analysis.unavailable'));return}
    setBusy(true);setError('');setProgress({phase:'loading',completed:0,total:files.length})
    try{
      await api(`/assessments/${assessmentId}/analyze`,{method:'POST',body:'{}'},p=>{if(active.current)setProgress(p)})
      removeLocal('draft-inputs-'+assessmentId)
      if(active.current){setDraftReady(false);navigate(`/assessment/${assessmentId}`)}
    }catch(e){if(active.current){const message=e instanceof Error?e.message:'';if(message.toLowerCase().includes('currently unavailable')){setAnalysisAvailable(false);setError(t('analysis.unavailable'))}else setError(message||t('common.actionError'))}}
    finally{if(active.current){setProgress(null);setBusy(false)}}
  }

  const [deleteImageId,setDeleteImageId]=useState<number|null>(null)
  const removeImage=async(id:number)=>{setDeleteImageId(null);try{await api(`/images/${id}`,{method:'DELETE'});setFiles(v=>v.filter(f=>f.id!==id))}catch{setError(t('common.actionError'))}}

  return <>{resetEarly&&<ConfirmDialog ar={i18n.language==='ar'} title={i18n.language==='ar'?'مسح مدخلات المسودة؟':'Clear pending draft?'} description={i18n.language==='ar'?'سيتم مسح الاسم والملاحظات والفئة غير المحفوظة كتقييم.':'Pending name, notes and category will be cleared.'} onCancel={()=>setResetEarly(false)} onConfirm={()=>{setResetEarly(false);removeLocal('draft-start');setForm(f=>({...f,name:'',notes:''}));setSelected([]);setStep(1);setDraftSave(null)}}/>}{deleteImageId!==null&&<ConfirmDialog ar={i18n.language==='ar'} title={i18n.language==='ar'?'حذف الصورة؟':'Delete image?'} description={i18n.language==='ar'?'ستُحذف هذه الصورة من التقييم.':'This image will be removed from the assessment.'} onCancel={()=>setDeleteImageId(null)} onConfirm={()=>removeImage(deleteImageId)}/>}
    <PageHead title={t('assessment.title')} subtitle={t('dashboard.subtitle')}/>
    <div className="assessment-workspace"><main className="workspace-main"><div className="workflow-progress" aria-label={i18n.language==='ar'?'خطوات التقييم':'Assessment steps'}>{steps.map((label,i)=><button key={label} aria-current={step===i+1?'step':undefined} className={step===i+1?'active':step>i+1?'complete':''} disabled={busy} onClick={()=>i+1<step&&setStep(i+1)}><span>{step>i+1?<Check size={14}/>:i+1}</span><b>{label}</b></button>)}</div>
      <section className="card workspace-card">
        {step===1&&<div><div className="section-heading"><p className="eyebrow">01</p><h2>{t('assessment.stepInfo')}</h2><p>{i18n.language==='ar'?'بيانات المنشأة المسجلة تظهر تلقائياً':'Your registered facility information is loaded automatically.'}</p></div>
          {reassessmentSource&&<p className="assessment-origin">{t('assessment.reassessmentOf')}: <bdi>{assessmentName(reassessmentSource,t)}</bdi> · {t('dashboard.assessmentLabel',{id:assessmentReference(reassessmentSource.id)})}</p>}
          {facility?<div className="registered-facility"><div className="facility-mark"><Building2 size={20}/></div><div><b><bdi>{facility.name}</bdi></b><small>{facilityType(facility,t)} · {t('facility.makkahCity')}</small></div><button type="button" className="text-btn" onClick={editFacility}><Pencil size={16}/>{i18n.language==='ar'?'تعديل بيانات المنشأة':'Edit Facility Details'}</button></div>:<div className="form-error">{i18n.language==='ar'?'يجب تسجيل المنشأة قبل إنشاء تقييم':'Facility registration is required before creating an assessment'}</div>}
          <div className="form-grid spacious assessment-detail-fields"><label className="span-2"><span>{t('assessment.name')} <span aria-hidden="true">*</span></span><input ref={nameInput} dir="auto" required maxLength={160} value={form.name} placeholder={t('assessment.namePlaceholder')} aria-invalid={Boolean(nameError)} aria-describedby={`assessment-name-help${nameError?' assessment-name-error':''}`} onChange={e=>{setForm({...form,name:e.target.value});setNameError('')}}/><small id="assessment-name-help">{t('assessment.nameHelp')}</small>{nameError&&<small id="assessment-name-error" className="assessment-name-error" role="alert">{nameError}</small>}</label></div>
          <div className="form-grid spacious assessment-detail-fields"><label>{t('assessment.date')}<input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label><label className="span-2">{t('assessment.notes')}<textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label></div></div>}
        {step===2&&<div><div className="section-heading"><p className="eyebrow">02</p><h2>{t('assessment.selectCategories')}</h2><p>{i18n.language==='ar'?'اختر فئة الوصول المراد تقييمها':'Choose the accessibility feature to assess.'}</p></div><div className="scope-notice" role="note">
      <ShieldCheck size={21}/>
      <div>
        <strong>{i18n.language==='ar'
          ? 'نطاق التقييم الحالي'
          : 'Current assessment scope'}</strong>
        <p>{i18n.language==='ar'
          ? 'يدعم نموذج الذكاء الاصطناعي في الإصدار الحالي تقييم المنحدرات، فيما يجري تطوير دعم الفئات الأخرى ضمن المراحل القادمة من المشروع.'
          : 'The current AI model supports ramp assessment. Support for other accessibility categories is planned for future development.'}</p>
      </div>
    </div>
    <div className="category-grid">{categoryKeys.map((key,i)=>{const Icon=[LayoutGrid,ChevronRight,ShieldCheck,Building2,UserRound][i];return <button type="button" disabled={key!=='ramps'} aria-pressed={selected.includes(key)} className={`category-card ${selected.includes(key)?'selected':''}`} key={key} onClick={()=>setSelected(selected.includes(key)?selected.filter(x=>x!==key):[...selected,key])}><div className="category-icon"><Icon size={21}/></div><div><strong>{t(`categories.${key}`)}</strong>
    {key!=='ramps'&&<small className="development-label">
      {i18n.language==='ar'?'قيد التطوير':'In development'}
    </small>}<span>{t(`categories.${key}Description`)}</span></div><span className="category-check">{selected.includes(key)&&<Check size={15}/>}</span></button>})}</div></div>}
        {step===3&&<div><div className="section-heading"><p className="eyebrow">03</p><h2>{t('assessment.images')}</h2><p>{t('assessment.uploadText')}</p></div>
          {selected[0]&&<section className="photography-guidance" aria-labelledby="photography-guidance-title"><h3>{t('assessment.photoHeading')}</h3><h4 id="photography-guidance-title">{guidance[selected[0]].title}</h4><ul>{guidance[selected[0]].items.map(item=><li key={item}>{item}</li>)}</ul><p className="guidance-privacy">{i18n.language==='ar'?'تجنّب تصوير الأشخاص أو لوحات المركبات أو الوثائق الشخصية.':'Avoid identifiable people, vehicle plates, and private documents.'}</p></section>}
          <div className="dropzone" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();addFiles(e.dataTransfer.files)}}><div className="upload-icon"><UploadCloud size={28}/></div><h3>{t('assessment.uploadTitle')}</h3><p>{t('assessment.uploadText')} · JPG, JPEG, PNG · {i18n.language==='ar'?'حتى 10 ميجابايت':'Up to 10 MB'}</p><button type="button" className="secondary" disabled={busy} onClick={()=>input.current?.click()}><Plus size={16}/>{t('assessment.browse')}</button><input ref={input} hidden aria-label={t('assessment.browse')} type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" disabled={busy} multiple onChange={e=>addFiles(e.target.files)}/></div>{files.length>0&&<div className="image-grid">{files.map(f=><div className="image-thumb" key={f.id}><ImagePreview id={f.id} alt={f.filename}/><button type="button" aria-label={i18n.language==='ar'?`إزالة ${f.filename}`:`Remove ${f.filename}`} disabled={busy} onClick={()=>setDeleteImageId(f.id)}><X size={15}/></button><span>{f.filename}</span><PhotoQualityIndicator quality={f.quality} ar={i18n.language==='ar'}/></div>)}</div>}{files.some(f=>f.quality?.warnings.length)&&<p className="insight-footnote">{i18n.language==='ar'?'تنبيهات جودة تقريبية من فحص الصورة، لا تمنع التقييم ولا تغيّر درجة الجاهزية.':'Advisory checks only; quality warnings do not block analysis or change readiness.'}</p>}</div>}
        {step===4&&<MeasurementStep category={selected[0]||'ramps'} values={measurements} setValues={setMeasurements} multiple={files.length!==1}/>}
        {step===5&&<div className="run-step"><div className="run-symbol"><ClipboardCheck size={34}/></div><h2>{t('analysis.title')}</h2><p>{t('analysis.readyText')}</p><div className={`analysis-availability ${analysisAvailable?'available':'unavailable'}`} role="status" aria-live="polite">{analysisAvailable===null?t('analysis.checking'):analysisAvailable?t('analysis.available'):t('analysis.unavailable')}</div><button type="button" className="text-btn" disabled={busy} onClick={refreshAnalysisAvailability}>{t('analysis.checkAgain')}</button><div className="run-summary"><span><b><bdi>{form.name}</bdi></b><small>{form.facility} · {selected.map(c=>t(`categories.${c}`)).join('، ')}</small></span><span><b>{files.length}</b><small>{i18n.language==='ar'?'صورة مرفوعة':'uploaded photos'}</small></span></div></div>}
        {step===5&&progress&&<AnalysisProgressPanel progress={progress} ar={i18n.language==='ar'}/>}
        {error&&<div className="form-error" role="alert">{error}</div>}
        {(assessmentId||draftSave)&&<div className="draft-save-state" role="status">{draftSave==='error'?<><AlertTriangle size={15}/>{i18n.language==='ar'?'تعذر حفظ التغييرات محليًا':'Unable to save local changes'}</>:draftSave==='saved'?<><CheckCircle2 size={15}/>{i18n.language==='ar'?'تم حفظ مدخلات المسودة محليًا · تنتهي مع جلسة العرض خلال 24 ساعة':'Draft inputs saved locally · expire with the 24-hour demo session'}</>:null}{!assessmentId&&!searchParams.get('reassess')&&draftSave==='saved'&&<button type="button" className="text-btn draft-reset" disabled={busy} onClick={()=>setResetEarly(true)}>{i18n.language==='ar'?'مسح المدخلات':'Clear inputs'}</button>}</div>}
        <div className="workflow-actions">{step>1&&<button className="secondary" disabled={busy} onClick={()=>setStep(step-1)}>{t('common.previous')}</button>}<span/>{step===5&&analysisAvailable&&busy&&<p role="status" aria-live="polite">{t('analysis.processing')}</p>}<button className="primary" disabled={busy||(step===1&&!facility)||(step===2&&!selected.length)||(step===3&&!assessmentId)||(step===4&&selected[0]==='ramps'&&validateMeasurements(measurements).invalid.length>0)||(step===5&&(!files.length||!analysisAvailable))} onClick={()=>{if(step===1)nextFromInfo();else if(step===2)createAssessment();else if(step===3)savePhotoStep();else if(step===4)saveMeasurements();else runAnalysis()}}>{step===5?busy?t('analysis.processing'):t('analysis.analyze'):t('common.next')}</button></div>
      </section>
    </main><aside className="assessment-summary"><div className="summary-head"><span>{i18n.language==='ar'?'ملخص التقييم':'Assessment summary'}</span><b>{step}/5</b></div><div className="summary-facility"><div className="facility-mark"><Building2 size={18}/></div><div><b><bdi>{facility?.name||'—'}</bdi></b><small>{facility?`${facilityType(facility,t)} · ${t('facility.makkahCity')}`:t('assessment.facilityType')}</small></div></div><div className="summary-list"><p><span>{t('assessment.name')}</span><b><bdi>{assessmentId?(savedName||legacyName||'—'):'—'}</bdi></b></p><p><span>{t('assessment.date')}</span><b>{savedDate?displayDate(savedDate,i18n.language):'—'}</b></p><p><span>{i18n.language==='ar'?'الفئات المختارة':'Selected categories'}</span><b>{savedSelected.length}</b></p><p><span>{t('assessment.images')}</span><b>{files.length}</b></p></div><div className="summary-categories"><b>{i18n.language==='ar'?'الفئات المختارة':'Selected categories'}</b>{savedSelected.length?savedSelected.map(c=><span key={c}><Check size={13}/>{t(`categories.${c}`)}</span>):<small>{i18n.language==='ar'?'لم يتم الاختيار بعد':'Not selected yet'}</small>}</div></aside></div>
  </>
}

function MeasurementStep({category,values,setValues,multiple}:{category:string,values:Record<string,string>,setValues:(v:Record<string,string>)=>void,multiple:boolean}){
  const {i18n,t}=useTranslation();const fields:Record<string,{key:string,label:string,unit:string}[]>={
    parking:[{key:'parking_width',label:i18n.language==='ar'?'عرض مكان الوقوف':'Parking bay width',unit:'cm'},{key:'parking_route_width',label:i18n.language==='ar'?'عرض مسار الوصول':'Access route width',unit:'cm'}],
    ramps:[
      {key:'ramp_width',label:i18n.language==='ar'?'العرض الصافي بين الدرابزين':'Clear width between handrails',unit:'mm'},
      {key:'ramp_rise',label:i18n.language==='ar'?'الارتفاع الرأسي':'Vertical rise',unit:'mm'},
      {key:'ramp_run',label:i18n.language==='ar'?'طول الجزء الأفقي':'Horizontal run',unit:'mm'},
      {key:'ramp_slope',label:i18n.language==='ar'?'نسبة الميل':'Ramp slope',unit:'%'},
      {key:'ramp_illumination',label:i18n.language==='ar'?'مستوى الإضاءة':'Illumination level',unit:'lux'},
    ],
    entrances:[{key:'door_clear_width',label:i18n.language==='ar'?'عرض الفتحة الصافية':'Door clear opening',unit:'cm'},{key:'threshold_height',label:i18n.language==='ar'?'ارتفاع العتبة':'Threshold height',unit:'cm'}],
    elevators:[{key:'elevator_door_width',label:i18n.language==='ar'?'عرض باب المصعد':'Elevator door width',unit:'cm'},{key:'elevator_control_height',label:i18n.language==='ar'?'ارتفاع أزرار التحكم':'Control height',unit:'cm'}],
  }
  const updateValue=(key:string,value:string)=>{
    const next={...values,[key]:['ramp_width','ramp_rise','ramp_run'].includes(key)&&value!==''?String(Number(value)/10):value}
    if(value)next[`${key}_source`]='user-provided'
    else delete next[`${key}_source`]
    setValues(next)
  }
  return <div><div className="section-heading"><p className="eyebrow">04</p><h2>{t('assessment.measurements')}</h2><p>{t('assessment.measurementGuidance')}</p></div>{category==='ramps'&&<div className="card" style={{padding:16,marginBottom:16}}><p>{i18n.language==='ar'?'جميع القياسات اختيارية. أدخل القياسات الميدانية لمنحدر واحد فقط. يمكن حساب الميل من الارتفاع الرأسي والطول الأفقي، أو إدخاله مباشرة.':'All measurements are optional. Enter on-site measurements for one ramp only. Slope can be calculated from vertical rise and horizontal run, or entered directly.'}</p></div>}<div className="measurement-grid">{(fields[category]||fields.ramps).map(field=><label key={field.key}>{field.label}<div className="unit-input"><input type="number" min="0" step="any" value={inputValue(field.key,values)} aria-invalid={category==='ramps'&&validateMeasurements(values).invalid.includes(field.key)} inputMode="decimal" dir="ltr" onChange={e=>updateValue(field.key,e.target.value)} aria-describedby={`${field.key}-source`}/><span>{i18n.language==='ar'?({'mm':'ملم','cm':'سم','lux':'لوكس','%':'%'} as Record<string,string>)[field.unit]||field.unit:field.unit}</span></div><small id={`${field.key}-source`}>{values[field.key]?i18n.language==='ar'?'مصدر القياس: إدخال المستخدم':'Source: user-provided':i18n.language==='ar'?'لم يُدخل':'Not entered'}</small></label>)}</div>{category==='ramps'&&<MeasurementValidation ar={i18n.language==='ar'} values={values} multiple={multiple}/>}</div>
}

function AssessmentNameEditor({assessment,onSaved,onCancel}:{assessment:Assessment,onSaved:(name:string)=>void,onCancel:()=>void}){
  const {t}=useTranslation()
  const [name,setName]=useState(assessmentName(assessment,t));const [error,setError]=useState('');const [busy,setBusy]=useState(false)
  const inputId=`assessment-name-edit-${assessment.id}`
  const save=async(event:FormEvent)=>{
    event.preventDefault()
    if(!validAssessmentName(name)){setError(t('assessment.nameInvalid'));return}
    setBusy(true);setError('')
    try{
      const result=await api(`/assessments/${assessment.id}`,{method:'PATCH',body:JSON.stringify({assessment_name:name.trim()})})
      onSaved(result.assessment_name)
    }catch{setError(t('assessment.renameFailed'))}
    finally{setBusy(false)}
  }
  return <form className="assessment-name-editor" onSubmit={save}><label htmlFor={inputId}>{t('assessment.name')}</label><input id={inputId} dir="auto" autoFocus required maxLength={160} value={name} aria-invalid={Boolean(error)} aria-describedby={error?`${inputId}-error`:undefined} onChange={event=>{setName(event.target.value);setError('')}}/>{error&&<p id={`${inputId}-error`} className="assessment-name-error" role="alert">{error}</p>}<div><button className="primary" type="submit" disabled={busy}>{t('common.save')}</button><button className="secondary" type="button" disabled={busy} onClick={onCancel}>{t('common.cancel')}</button></div></form>
}

function HistoryActions({assessment,onRename,onDelete}:{assessment:Assessment,onRename:()=>void,onDelete:()=>void}){
  const {t,i18n}=useTranslation();const navigate=useNavigate();const [open,setOpen]=useState(false)
  const container=useRef<HTMLDivElement>(null);const trigger=useRef<HTMLButtonElement>(null)
  const ar=i18n.language==='ar'
  useEffect(()=>{
    if(!open)return
    container.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
    const outside=(event:MouseEvent)=>{if(!container.current?.contains(event.target as Node))setOpen(false)}
    document.addEventListener('pointerdown',outside)
    return()=>document.removeEventListener('pointerdown',outside)
  },[open])
  const close=()=>{setOpen(false);trigger.current?.focus()}
  return <div className="history-actions"><button className="secondary history-primary" type="button" onClick={()=>navigate(assessment.status==='draft'?`/new?resume=${assessment.id}`:`/assessment/${assessment.id}`)}>{assessment.status==='draft'?(ar?'استكمال التقييم':'Resume Assessment'):(ar?'عرض التقييم':'View Assessment')}</button>
    <div className="history-menu" ref={container}><button ref={trigger} className="icon-btn" type="button" aria-label={`${ar?'إجراءات التقييم':'Assessment actions'} — ${assessmentName(assessment,t)}`} aria-haspopup="menu" aria-expanded={open} onClick={()=>setOpen(!open)}><MoreVertical size={19}/></button>
      {open&&<div className="history-menu-items" role="menu" onKeyDown={event=>{
        if(event.key==='Escape'){event.preventDefault();close();return}
        if(event.key==='Tab'){setOpen(false);return}
        if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return
        event.preventDefault()
        const buttons=Array.from(container.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')||[])
        const index=buttons.indexOf(document.activeElement as HTMLButtonElement)
        const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:event.key==='ArrowDown'?(index+1)%buttons.length:(index-1+buttons.length)%buttons.length
        buttons[next]?.focus()
      }}>
        <button role="menuitem" type="button" onClick={()=>{setOpen(false);onRename()}}>{t('assessment.rename')}</button>
        <button role="menuitem" type="button" onClick={()=>{setOpen(false);navigate(`/assessment/${assessment.id}`)}}>{ar?'عرض التفاصيل':'View Details'}</button>
        <button role="menuitem" type="button" onClick={()=>{setOpen(false);navigate(`/new?reassess=${assessment.id}`)}}>{ar?'إعادة التقييم':'Reassess'}</button>
        <button role="menuitem" type="button" className="danger" onClick={()=>{close();onDelete()}}>{ar?'حذف التقييم':'Delete Assessment'}</button>
      </div>}
    </div>
  </div>
}

function HistoryPage(){
  const {t,i18n}=useTranslation();const navigate=useNavigate();const [items,setItems]=useState<Assessment[]>([]);const [query,setQuery]=useState('');const [filter,setFilter]=useState('all');const [error,setError]=useState('');const [editingId,setEditingId]=useState<number|null>(null)
  useEffect(()=>{api('/assessments').then(setItems).catch(()=>setError(t('common.loadError')))},[t])
  const filtered=items.filter(a=>(assessmentName(a,t).toLowerCase().includes(query.toLowerCase())||a.facility_name.toLowerCase().includes(query.toLowerCase())||a.categories.some(c=>t(`categories.${c}`).toLowerCase().includes(query.toLowerCase())))&&(filter==='all'||a.status===filter))
  const [deleteId,setDeleteId]=useState<number|null>(null)
  const remove=async(id:number)=>{setDeleteId(null);try{await api(`/assessments/${id}`,{method:'DELETE'});setItems(v=>v.filter(a=>a.id!==id))}catch{setError(t('common.actionError'))}}
  return <>{deleteId!==null&&<ConfirmDialog ar={i18n.language==='ar'} title={i18n.language==='ar'?'حذف التقييم؟':'Delete assessment?'} description={i18n.language==='ar'?'سيُحذف التقييم وصوره المحفوظة. لا يمكن التراجع عن هذا الإجراء.':'The assessment and its images will be deleted. This cannot be undone.'} onCancel={()=>setDeleteId(null)} onConfirm={()=>remove(deleteId)}/>}<PageHead title={t('nav.history')}/>{error&&<div className="form-error" role="alert">{error}</div>}<section className="card table-card"><div className="table-tools"><div className="search-box"><Search size={18}/><input aria-label={t('common.search')} placeholder={t('common.search')} value={query} onChange={e=>setQuery(e.target.value)}/></div><select aria-label={t('common.filter')} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{t('common.filter')}</option><option value="draft">{t('common.draft')}</option><option value="completed">{t('common.completed')}</option><option value="verification">{t('common.additionalInfo')}</option><option value="failed">{t('common.analysisFailed')}</option></select></div><div className="table-wrap"><table><thead><tr><th>{t('assessment.name')}</th><th>{t('common.facility')}</th><th>{t('common.category')}</th><th>{t('common.date')}</th><th>{t('common.status')}</th><th>{t('common.actions')}</th></tr></thead><tbody>{filtered.map(a=><tr key={a.id}><td>{editingId===a.id?<AssessmentNameEditor assessment={a} onCancel={()=>setEditingId(null)} onSaved={name=>{setItems(items=>items.map(item=>item.id===a.id?{...item,assessment_name:name}:item));setEditingId(null)}}/>:<><button className="link" onClick={()=>navigate(a.status==='draft'?`/new?resume=${a.id}`:`/assessment/${a.id}`)}><bdi>{assessmentName(a,t)}</bdi></button>{a.assessment_name&&<small className="assessment-reference">{t('dashboard.assessmentLabel',{id:assessmentReference(a.id)})}</small>}</>}</td><td><bdi>{a.facility_name}</bdi></td><td>{a.categories.map(c=>t(`categories.${c}`)).join('، ')}</td><td>{displayDate(a.assessment_date,i18n.language)}</td><td><Status status={a.status}/></td><td><HistoryActions assessment={a} onRename={()=>setEditingId(a.id)} onDelete={()=>setDeleteId(a.id)}/></td></tr>)}</tbody></table></div>{filtered.length===0&&<div className="empty"><Search size={28}/><b>{t('reports.empty')}</b></div>}</section></>
}

function ImagePreview({id,alt}:{id:number,alt:string}){
  const [src,setSrc]=useState('')
  useEffect(()=>{let active=true;let objectUrl='';setSrc('');const run=async()=>{const token=getToken();const r=await demoFetch(`${API}/images/${id}/file`,{headers:token?{Authorization:`Bearer ${token}`}:{}});if(r.ok){const blob=await r.blob();if(active){objectUrl=URL.createObjectURL(blob);setSrc(objectUrl)}}};run().catch(()=>{if(active)setSrc('')});return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl)}},[id])
  return src?<img src={src} alt={alt} onError={()=>setSrc('')}/>:<div className="no-image"><ImageIcon size={34}/></div>
}


function RampDetectionPreview({id,sourceUrl,detections,arabic}:{
  id?:number,
  sourceUrl?:string,
  detections:any[],
  arabic:boolean
}){
  const [src,setSrc]=useState('')
  const [dimensions,setDimensions]=useState({width:0,height:0})
  const [failed,setFailed]=useState(false)
  const [zoom,setZoom]=useState(false)

  useEffect(()=>{
    let active=true
    let objectUrl=''

    setSrc('')
    setFailed(false)
    setDimensions({width:0,height:0})

    if(sourceUrl){setSrc(sourceUrl);return}
    const token=getToken()

    demoFetch(`${API}/images/${id}/file`,{
      headers:token?{Authorization:`Bearer ${token}`}:{}
    }).then(async response=>{
      if(!response.ok)throw new Error('Image unavailable')
      const blob=await response.blob()

      if(active){
        objectUrl=URL.createObjectURL(blob)
        setSrc(objectUrl)
      }
    }).catch(()=>{
      if(active)setFailed(true)
    })

    return ()=>{
      active=false
      if(objectUrl)URL.revokeObjectURL(objectUrl)
    }
  },[id,sourceUrl])

  const colors=['#D4A447','#4286B5']

  const validLines=(item:any)=>
    (Array.isArray(item.measurement_lines)?item.measurement_lines:[])
      .filter((line:any)=>
        Array.isArray(line.points)&&
        line.points.length===4&&
        line.points.every(Number.isFinite)&&
        Number.isFinite(line.length_px)
      )

  const confidence=(item:any)=>
    typeof item.confidence==='number'&&Number.isFinite(item.confidence)
      ?Math.max(0,Math.min(100,item.confidence*100))
      :null

  const confidenceLabel=(item:any)=>{
    const value=confidence(item)
    return value===null?'—':value.toFixed(2)+'%'
  }

  const lineName=(line:any,index:number)=>
    line.label==='primary_edge_candidate'
      ?(arabic?'الحافة المرشحة الأولى':'Primary edge candidate')
      :line.label==='secondary_edge_candidate'
      ?(arabic?'الحافة المرشحة الثانية':'Secondary edge candidate')
      :(arabic?'الحافة المرشحة':'Edge candidate')+' '+(index+1)

  const hasLines=detections.some(item=>validLines(item).length>0)

  const visual=<div className="ai-detection-image">

        {failed&&<p className="ai-image-message">
          {arabic?'تعذّر تحميل الصورة.':'Image unavailable.'}
        </p>}

        {!src&&!failed&&<p className="ai-image-message">
          {arabic?'جارٍ تحميل الصورة...':'Loading image...'}
        </p>}

        {src&&!failed&&<img
          src={src}
          alt={arabic?'صورة المنحدر مع نتائج التحليل البصري':'Ramp image with visual analysis'}
          onError={()=>setFailed(true)}
          onLoad={e=>setDimensions({
            width:e.currentTarget.naturalWidth,
            height:e.currentTarget.naturalHeight
          })}
        />}

        {!failed&&dimensions.width>0&&<svg
          viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
          aria-hidden="true"
        >

          {detections.map((item,index)=>{

            const box=item.bounding_box

            if(!Array.isArray(box)||box.length!==4||
              !box.every(Number.isFinite))return null

            const [x1,y1,x2,y2]=box

            const fontSize=Math.max(12,dimensions.width*0.023)
            const badgeWidth=fontSize*4.6
            const badgeX=Math.max(0,Math.min(x1,dimensions.width-badgeWidth))
            const badgeY=Math.max(0,y1-fontSize*1.6)

            return <g key={index}>

              <rect
                x={x1}
                y={y1}
                width={Math.max(0,x2-x1)}
                height={Math.max(0,y2-y1)}
                fill="none"
                stroke="#426B58"
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
              />

              <rect
                x={badgeX}
                y={badgeY}
                width={badgeWidth}
                height={fontSize*1.6}
                rx={fontSize*0.15}
                fill="#294D3D"
              />

              <text
                x={badgeX+fontSize*0.35}
                y={badgeY+fontSize*1.12}
                fontSize={fontSize}
                fill="white"
                direction="ltr"
                textAnchor="start"
              >
                {confidenceLabel(item)}
              </text>

              {validLines(item).map((line:any,i:number)=>{

                const [ax,ay,bx,by]=line.points
                const color=colors[i%colors.length]

                const mx=(ax+bx)/2
                const my=(ay+by)/2

                const labelX=Math.max(
                  fontSize*3.5,
                  Math.min(dimensions.width-fontSize*3.5,mx)
                )

                const labelY=Math.max(
                  fontSize*1.5,
                  Math.min(dimensions.height-fontSize,my-fontSize*0.5)
                )

                return <g key={i}>

                  <line
                    x1={ax}
                    y1={ay}
                    x2={bx}
                    y2={by}
                    stroke="#FFFFFF"
                    strokeWidth="5"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />

                  <line
                    x1={ax}
                    y1={ay}
                    x2={bx}
                    y2={by}
                    stroke={color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />

                  <circle
                    cx={ax}
                    cy={ay}
                    r={fontSize*0.17}
                    fill={color}
                  />

                  <circle
                    cx={bx}
                    cy={by}
                    r={fontSize*0.17}
                    fill={color}
                  />

                  <rect
                    x={labelX-fontSize*3.5}
                    y={labelY-fontSize}
                    width={fontSize*7}
                    height={fontSize*1.45}
                    rx={fontSize*0.18}
                    fill="#FFFFFF"
                    opacity="0.96"
                  />

                  <text
                    x={labelX}
                    y={labelY}
                    textAnchor="middle"
                    fontSize={fontSize}
                    fontWeight="600"
                    fill="#26332B"
                    direction="ltr"
                  >
                    {Number(line.length_px).toFixed(2)} px
                  </text>

                </g>
              })}

            </g>
          })}

        </svg>}

      </div>

  return <article className="ai-detection-card"><div className="ai-visual-panel">
    <div className="analysis-zoom-wrap">{visual}{src&&!failed&&<button className="analysis-zoom secondary" type="button" onClick={()=>setZoom(true)} aria-label={arabic?'تكبير صورة التحليل':'Enlarge analysis image'}><Search size={16}/></button>}</div>
    {zoom&&<PresentationDialog title={arabic?'صورة التحليل':'Analysis image'} closeLabel={arabic?'إغلاق':'Close'} wide onClose={()=>setZoom(false)}>{visual}</PresentationDialog>}
      <div className="ai-image-legend">

        {detections.length>0&&<span>
          <i style={{background:'#426B58'}}/>
          {arabic?'نطاق الاكتشاف':'Detection boundary'}
        </span>}

        {hasLines&&<span>
          <i style={{background:colors[0]}}/>
          {arabic?'الحافة المرشحة الأولى':'First candidate edge'}
        </span>}

        {detections.some(item=>validLines(item).length>1)&&
          <span>
            <i style={{background:colors[1]}}/>
            {arabic?'الحافة المرشحة الثانية':'Second candidate edge'}
          </span>
        }

      </div>

    </div>

    <div className="ai-detection-details">

      <h3>{arabic?'التحليل البصري':'Visual analysis'}</h3>

      <div className="ai-object-count">
        <span>{arabic?'المنحدرات المكتشفة':'Detected ramps'}</span>
        <strong>{detections.length}</strong>
      </div>

      {detections.length===0?

        <p className="ai-measurement-note">
          {arabic?'لم يُكتشف منحدر في الصورة.':'No ramp was detected.'}
        </p>

        :detections.map((item,index)=>

          <div className="ai-object-details" key={index}>

            <div className="ai-detection-row">

              <div>
                <b>{arabic?'منحدر':'Ramp'} {index+1}</b>
                <small>
                  {arabic?'ثقة الاكتشاف':'Detection confidence'}
                </small>
              </div>

              <strong dir="ltr">
                {confidenceLabel(item)}
              </strong>

            </div>

            {confidence(item)!==null&&
              <div className="ai-confidence-track">
                <div style={{width:`${confidence(item)}%`}}/>
              </div>
            }

            {validLines(item).length>0?

              <div className="ai-geometry">

                <h4>
                  {arabic?'القياسات البصرية':'Image-space measurements'}
                </h4>

                {validLines(item).map((line:any,i:number)=>

                  <div className="ai-edge-card" key={i}>

                    <div className="ai-edge-heading">
                      <i style={{background:colors[i%colors.length]}}/>
                      <b>{lineName(line,i)}</b>
                    </div>

                    <div className="ai-edge-metrics">

                      <div>
                        <small>{arabic?'طول الخط':'Line length'}</small>
                        <strong dir="ltr">
                          {Number(line.length_px).toFixed(2)} px
                        </strong>
                      </div>

                      <div>
                        <small>
                          {arabic?'الزاوية في الصورة':'Image angle'}
                        </small>
                        <strong dir="ltr">
                          {Number.isFinite(line.image_angle_degrees)
                            ?Number(line.image_angle_degrees).toFixed(2)+'°'
                            :'—'}
                        </strong>
                      </div>

                    </div>

                  </div>
                )}

              </div>

              :<p className="ai-measurement-note">
                {arabic
                  ?'لا توجد خطوط تحليل بصري مسجّلة لهذا الاكتشاف.'
                  :'No visual edge measurements are recorded for this detection.'}
              </p>
            }

          </div>
        )
      }

      {hasLines&&<p className="ai-measurement-note">
        {arabic
          ?'تمثل هذه القياسات حواف مرشحة في الصورة، وليست أبعاد المنحدر أو ميله الفعلي. تتطلب القياسات المادية معايرة أو تحققًا ميدانيًا.'
          :'These measurements represent candidate image edges, not physical ramp dimensions or slope. Physical measurements require calibration or on-site verification.'}
      </p>}

    </div>

  </article>
}

function AssessmentPage(){
  const {t,i18n}=useTranslation();const {id}=useParams();const navigate=useNavigate();const [assessment,setAssessment]=useState<any|null>(null);const [images,setImages]=useState<AssessmentImage[]>([]);const [results,setResults]=useState<any[]>([]);const [measurements,setMeasurements]=useState<any[]>([]);const [tab,setTab]=useState<'images'|'results'>('images');const [loadError,setLoadError]=useState('');const [renaming,setRenaming]=useState(false)
  const [previous,setPrevious]=useState<{assessment:Assessment,results:InsightResult[]}|null>(null)
  const [comparisonError,setComparisonError]=useState(false)
  useEffect(()=>{
    setPrevious(null);setComparisonError(false)
    const previousId=assessment?.original_assessment_id
    if(!previousId||!assessment?.id||previousId===assessment.id)return
    let live=true
    Promise.all([api(`/assessments/${previousId}`),api(`/assessments/${previousId}/results`)]).then(([a,r])=>{if(!live)return;if(a.facility_name!==assessment.facility_name||!a.categories?.includes('ramps')||!assessment.categories?.includes('ramps')){setComparisonError(true);return}setPrevious({assessment:a,results:r})}).catch(()=>{if(live)setComparisonError(true)})
    return()=>{live=false}
  },[assessment?.id,assessment?.original_assessment_id])
  useEffect(()=>{
    if(!id)return
    Promise.all([api(`/assessments/${id}`),api(`/assessments/${id}/images`),api(`/assessments/${id}/results`),api(`/assessments/${id}/measurements`)]).then(([a,imgs,analysis,records])=>{setAssessment(a);setImages(imgs);setResults(analysis);setMeasurements(records);setTab(analysis.length?'results':'images')}).catch(()=>setLoadError(t('common.loadError')))
  },[id,t])
  if(loadError)return <div className="form-error" role="alert">{loadError}</div>
  if(!assessment)return <div className="card loading-card"><div className="skeleton"/></div>

  const rampCriterionNames:Record<string,string>={
    'RAMP-WIDTH':i18n.language==='ar'?'العرض الصافي بين الدرابزين':'Clear width between handrails',
    'RAMP-SLOPE':i18n.language==='ar'?'ميل المنحدر':'Ramp slope',
    'RAMP-ILLUMINATION':i18n.language==='ar'?'إضاءة المنحدر':'Ramp illumination',
    'RAMP-DETECTION':i18n.language==='ar'?'اكتشاف المنحدر':'Ramp detection',
    'UNSUPPORTED-CATEGORY':i18n.language==='ar'?'فئة خارج نطاق النموذج':'Unsupported category'
  }
  const criterionResults=results.flatMap(result=>result.criterion_evaluations||[])

  const arabic = i18n.language === 'ar'
  const resultTranslations:Record<string,string> = {"950–1100 mm between handrails": "950–1100 ملم بين الدرابزين", "Minimum 100 lux": "100 لوكس على الأقل", "The provided measurement meets the requirement.": "القياس المدخل مستوفٍ للاشتراط المرجعي.", "The provided measurement does not meet the requirement.": "القياس المدخل غير مستوفٍ للاشتراط المرجعي.", "On-site verification is required.": "يتطلب المعيار التحقق الميداني.", "Verify the clear width between handrails.": "التحقق من العرض الصافي بين الدرابزين.", "Resolve conflicting slope measurements.": "مراجعة التعارض بين قياسات الميل.", "Verify the ramp slope on-site.": "التحقق ميدانيًا من ميل المنحدر.", "Measure and verify illumination on-site.": "قياس مستوى الإضاءة والتحقق منه ميدانيًا.","950–1100 mm": "950–1100 ملم بين الدرابزين", "At least 100 lux": "100 لوكس على الأقل", "4–6.25%": "4–6.25%", "Simplified Universal Accessibility Guide, p. 11": "الدليل المبسط لإمكانية الوصول، ص. 11", "Simplified Universal Accessibility Guide, p. 12": "الدليل المبسط لإمكانية الوصول، ص. 12", "Reliable on-site measurement is required.": "يتطلّب تقييم هذا المعيار قياسًا ميدانيًا موثوقًا.", "The supplied measurement meets the selected requirement.": "القياس المدخل يستوفي الاشتراط المحدد.", "The supplied measurement does not meet the selected requirement.": "القياس المدخل لا يستوفي الاشتراط المحدد.", "Verify ramp width on-site.": "قياس العرض الصافي بين الدرابزين ميدانيًا.", "Verify ramp slope on-site.": "قياس ميل المنحدر ميدانيًا.", "Verify illumination on-site.": "قياس مستوى الإضاءة ميدانيًا.", "Review and adjust the clear width between handrails.": "مراجعة العرض الصافي بين الدرابزين وتعديله وفق الاشتراط المرجعي.", "Review the ramp design and adjust its slope with a qualified specialist.": "مراجعة تصميم المنحدر وضبط نسبة الميل بالتنسيق مع مختص.", "Improve illumination and repeat the on-site measurement.": "تحسين مستوى الإضاءة وإعادة قياسه ميدانيًا.", "Recheck the conflicting slope measurements.": "إعادة التحقق من قياسات الميل المتعارضة.", "Upload a clearer image or verify ramp presence on-site.": "إرفاق صورة أوضح أو التحقق من وجود المنحدر ميدانيًا.", "Assess each detected ramp separately.": "تقييم كل منحدر مكتشف على حدة.", "This category is outside the current model scope.": "هذه الفئة خارج نطاق النموذج الحالي.", "Meets": "مستوفٍ للمعيار", "Does Not Meet": "غير مستوفٍ للمعيار", "mm": "ملم", "cm": "سم", "lux": "لوكس", "px": "بكسل"}
  const localizeResult = (value:string) =>
    arabic ? resultTranslations[value] || value : value
  const displayRequirement = (value:string) => localizeResult(value).split(/(\d+(?:\.\d+)?(?:[–-]\d+(?:\.\d+)?)?%?)/g).map((part,i)=>i%2?<bdi dir="ltr" key={i}>{part}</bdi>:part)

  const rampCriteria = criterionResults.filter(item =>
    ['RAMP-WIDTH','RAMP-SLOPE','RAMP-ILLUMINATION'].includes(item.identifier)
  )

  const singleRampScope =
    results.length === 1 &&
    results[0].type === 'real' &&
    (results[0].detected_objects || []).length === 1 &&
    rampCriteria.length === 3 &&
    new Set(rampCriteria.map(item=>item.identifier)).size === 3

  const meets = singleRampScope
    ? rampCriteria.filter(item=>item.status==='meets').length : 0

  const fails = singleRampScope
    ? rampCriteria.filter(item=>item.status==='does_not_meet').length : 0

  const evaluated = meets + fails
  const pending = 3 - evaluated

  const readiness = evaluated
    ? Number((meets/evaluated*100).toFixed(2)) : null

  const coverage = Number((evaluated/3*100).toFixed(2))

  const showRampSummary = results.some(result =>
    result.type === 'real' &&
    (result.criterion_evaluations || []).some(
      (item:any)=>String(item.identifier).startsWith('RAMP-')
    )
  )

  const estimatedMeasurements=results
      .flatMap(result=>result.estimated_measurements||[])
      .filter(item=>!['primary_edge_candidate','secondary_edge_candidate'].includes(item.measurement_name))
  const statusCount=(status:string)=>criterionResults.filter(item=>item.status===status).length
    const sourceLabel=(source:string)=>{
      if(source==='calculated-from-user-input')
        return arabic?'محسوب من القياسات المدخلة':'Calculated from user-provided measurements';
    const sourceKey:Record<string,string>={'user-provided':'userProvided','ai-estimated':'modelEstimated','model_estimated':'modelEstimated',verified:'verified',missing:'missing'};return t(`results.sources.${sourceKey[source]||'unknown'}`)}
    const criterionStatusClass=(status:string)=>status==='meets'?'meets':status==='does_not_meet'?'notMeet':'verify'
  return <><PageHead title={assessmentName(assessment,t)} subtitle={`${t('dashboard.assessmentLabel',{id:assessmentReference(assessment.id)})} · ${assessment.facility_name} · ${displayDate(assessment.assessment_date,i18n.language)} · ${assessment.categories.map((c:string)=>t(`categories.${c}`)).join(' · ')}`} action={<div className="page-actions"><Status status={assessment.status}/><button className="secondary" onClick={()=>setRenaming(true)}>{t('assessment.rename')}</button><button className="secondary" onClick={()=>navigate(`/new?reassess=${assessment.id}`)}><RefreshCw size={16}/>{i18n.language==='ar'?'إعادة التقييم':'Start Reassessment'}</button><button className="secondary" onClick={()=>navigate('/reports')}><FileText size={17}/>{t('nav.reports')}</button></div>}/>{renaming&&<section className="card assessment-rename-card"><AssessmentNameEditor assessment={assessment} onCancel={()=>setRenaming(false)} onSaved={name=>{setAssessment((current:Assessment)=>({...current,assessment_name:name}));setRenaming(false)}}/></section>}<div className="tabs"><button className={tab==='results'?'active':''} onClick={()=>setTab('results')}>{t('results.title')}</button><button className={tab==='images'?'active':''} onClick={()=>setTab('images')}>{t('assessment.images')}</button></div>
    {tab==='images'?<section className="assessment-detail-grid"><div className="card image-gallery">{images.length?images.map(img=><div className="detail-image" key={img.id}><ImagePreview id={img.id} alt={img.filename}/><div><b>{t(`categories.${img.category||assessment.categories[0]||'ramps'}`)}</b><span>{img.filename}</span><PhotoQualityIndicator quality={img.quality} ar={i18n.language==='ar'}/></div></div>):<div className="empty"><ImageIcon size={30}/><b>{t('analysis.noImages')}</b></div>}</div><aside className="card detail-summary"><h2>{t('assessment.stepInfo')}</h2><dl><dt>{t('assessment.name')}</dt><dd><bdi>{assessmentName(assessment,t)}</bdi></dd><dt>{t('common.facility')}</dt><dd><bdi>{assessment.facility_name}</bdi></dd><dt>{t('facility.publicId')}</dt><dd><bdi>{assessment.facility_public_id||'—'}</bdi></dd><dt>{t('assessment.facilityType')}</dt><dd>{facilityTypeKeys[assessment.facility_type]?t(`facility.${facilityTypeKeys[assessment.facility_type]}`):assessment.facility_type||'—'}</dd><dt>{t('assessment.location')}</dt><dd><bdi>{assessment.location||'—'}</bdi></dd><dt>{t('assessment.date')}</dt><dd>{displayDate(assessment.assessment_date,i18n.language)}</dd></dl></aside></section>:<section>
      {results.some(result=>result.type==='demo')&&<div className="demo-banner"><AlertTriangle size={17}/>{i18n.language==='ar'?'هذه نتائج توضيحيّة لمنشأة تجريبيّة وليست نتائج حقيقيّة.':'These illustrative results belong to a demo facility and are not real findings.'}</div>}


      {results.some(result=>result.type==='real'&&images.some(img=>String(img.id)===String(result.image_id)&&['ramp','ramps'].includes(img.category||assessment.categories[0])))&&
        <section className="card ai-detection-section" id="assessment-evidence">
          <div className="ai-section-heading">
            <h2>{i18n.language==='ar'?'نتائج الاكتشاف الذكي':'AI Detection Results'}</h2>
            <span>YOLO11n + OpenCV</span>
          </div>

          <div className="ai-detection-grid">
            {results.filter(result=>
              result.type==='real' &&
              images.some(img=>String(img.id)===String(result.image_id) &&
                ['ramp','ramps'].includes(img.category||assessment.categories[0]))
            ).map((result,index)=>
              <RampDetectionPreview
                key={result.id||index}
                id={result.image_id}
                detections={result.detected_objects||[]}
                arabic={i18n.language==='ar'}
              />
            )}
          </div>

          <p className="ai-detection-note">
            {i18n.language==='ar'
              ?'نسبة الثقة تعبّر عن اكتشاف المنحدر، ولا تعبّر عن مطابقته لمعايير إمكانية الوصول.'
              :'Detection confidence does not represent accessibility compliance.'}
          </p>
        </section>
      }
      {showRampSummary ? <section className="card ramp-summary">
        <div className="ai-section-heading">
          <h2>{arabic?'ملخص التقييم':'Assessment Summary'}</h2>
          <span className="status verify">
            {arabic?'تقييم أولي':'Preliminary assessment'}
          </span>
        </div>

        <div className="ramp-score-grid">
          <div className="ramp-score-box">
            <span>{arabic?'جاهزية المعايير المقيّمة':'Evaluated Criteria Readiness'}</span>
            <strong>{readiness===null?'—':`${readiness}%`}</strong>
            <div className="ramp-progress">
              <div style={{width:`${readiness??0}%`}}/>
            </div>
            <small>{arabic?'من المعايير التي أمكن تقييمها':'Based on evaluated criteria'}</small>
          </div>

          <div className="ramp-score-box">
            <span>{arabic?'تغطية المعايير':'Assessment Coverage'}</span>
            <strong>{coverage}%</strong>
            <div className="ramp-progress coverage">
              <div style={{width:`${coverage}%`}}/>
            </div>
            <small>{arabic?`${evaluated} من أصل 3 معايير`:`${evaluated} of 3 criteria evaluated`}</small>
          </div>
        </div>

        <div className="ramp-status-grid">
          <div><strong>{meets}</strong><span className="status meets">{t('common.meets')}</span></div>
          <div><strong>{fails}</strong><span className="status notMeet">{t('common.notMeet')}</span></div>
          <div><strong>{pending}</strong><span className="status verify">{t('common.verify')}</span></div>
        </div>

        <p className="ramp-summary-note">
          {arabic
            ?'تعكس الجاهزية نتائج المعايير المختارة فقط، وتستند إلى القياسات المدخلة. ولا تمثّل اعتمادًا رسميًا لجاهزية المنشأة.'
            :'Readiness reflects selected criteria based on supplied measurements and does not establish official facility accessibility compliance.'}
        </p>

        {!singleRampScope&&<p className="ramp-summary-note">
          {arabic?'يتطلب احتساب الجاهزية تقييم صورة واحدة لمنحدر واحد.':'Readiness requires an assessment of one image containing one ramp.'}
        </p>}
      </section> : (
        <div className="results-grid"><section className="card readiness-card"><p>{t('results.readiness')}</p><strong>{assessment.readiness_score??'—'}</strong><span>{assessment.readiness_score==null?t('results.notCalculated'):'%'}</span></section><section className="card chart-card"><h2>{t('results.distribution')}</h2>{criterionResults.length?<div className="text-status-summary"><p><span className="status meets">{t('common.meets')}: {statusCount('meets')}</span></p><p><span className="status notMeet">{t('common.notMeet')}: {statusCount('does_not_meet')}</span></p><p><span className="status verify">{t('common.verify')}: {statusCount('requires_verification')}</span></p></div>:<p>{t('results.noFindings')}</p>}</section></div>
      )}

      
      {criterionResults.length>0?<section className="criterion-findings-section" aria-labelledby="criterion-findings-heading">
        <div className="criterion-findings-header"><h2 id="criterion-findings-heading">{t('results.criteria')}</h2>{singleRampScope&&<a className="criterion-shared-evidence" href="#assessment-evidence" onClick={e=>{e.preventDefault();document.getElementById('assessment-evidence')?.scrollIntoView({block:'start',behavior:'smooth'})}}><ImageIcon size={16}/>{arabic?'دليل اكتشاف المنحدر (لا يثبت القياسات)':'Ramp detection evidence (not measurement proof)'}</a>}</div>
        <div className="criterion-findings-grid">{criterionResults.map((item,index)=><article className={`card criterion-finding-card ${criterionStatusClass(item.status)}`} key={`${item.identifier}-${index}`}>
          <header className="finding-card-heading"><div className="finding-card-title"><div className={`criterion-status ${criterionStatusClass(item.status)}`}>{item.status==='meets'?<CheckCircle2 size={19}/>:item.status==='does_not_meet'?<AlertTriangle size={19}/>:<CircleHelp size={19}/>}</div><h3>{rampCriterionNames[item.identifier]||item.identifier||t('standards.pending')}</h3></div><CriterionStatus status={item.status}/></header>
          <div className="finding-card-measurements"><div className="finding-card-measured"><small>{t('results.measuredValue')}</small><strong>{item.measured_value==null?'—':item.measurement_unit==='%'?<bdi dir="ltr">{item.measured_value}%</bdi>:<><bdi dir="ltr">{item.measured_value}</bdi> {localizeResult(item.measurement_unit||'')}</>}</strong>{item.measured_value!=null&&<span>{sourceLabel(item.measurement_source||'unknown')}</span>}</div>{item.applicable_requirement&&<div><small>{arabic?'الاشتراط المرجعي':'Reference requirement'}</small><b>{displayRequirement(item.applicable_requirement)}</b>{item.standard_source&&<a href={GUIDE_URL} target="_blank" rel="noopener noreferrer">{localizeResult(item.standard_source)}</a>}</div>}</div>
          {item.explanation&&<p className="finding-card-explanation">{localizeResult(item.explanation)}</p>}
          {Array.isArray(item.evidence)&&item.evidence.length>0&&<p className="finding-card-detail"><strong>{t('results.evidence')}:</strong> {item.evidence.join(' · ')}</p>}
          {Array.isArray(item.evidence_required)&&item.evidence_required.length>0&&<p className="finding-card-detail"><strong>{t('results.evidenceRequired')}:</strong> {item.evidence_required.join(' · ')}</p>}
          {item.recommendation&&<div className="finding-card-recommendation"><strong>{arabic?'التوصية':'Recommendation'}</strong><p>{localizeResult(item.recommendation)}</p></div>}
        </article>)}</div>
      </section>:<section className="card empty-result"><div className="empty-art"><ClipboardCheck size={26}/></div><strong>{t('results.noFindings')}</strong></section>}
      {singleRampScope&&<ImprovementPlan key={assessment.id} results={results} values={assessment.measurements||{}} ar={arabic} onReassess={()=>navigate(`/new?reassess=${assessment.id}`)}/>}
      {previous&&<ResultComparison before={previous.results} after={results} beforeName={assessmentName(previous.assessment,t)} afterName={assessmentName(assessment,t)} ar={arabic}/>}
      {comparisonError&&<section className="card insight-card"><p className="insight-warning"><CircleHelp size={16}/>{arabic?'لا يتوفر التقييم السابق المرتبط أو يختلف نطاقه.':'The linked previous assessment is unavailable or its scope differs.'}</p></section>}
      {estimatedMeasurements.some(m=>!['primary_edge_candidate','secondary_edge_candidate'].includes(m.measurement_name))&&<section className="card criteria"><h2>{t('results.estimatedMeasurements')}</h2>{estimatedMeasurements.filter(m=>!['primary_edge_candidate','secondary_edge_candidate'].includes(m.measurement_name)).map((measurement,index)=><div className="criterion" key={`${measurement.measurement_name}-${index}`}><div className="criterion-status verify"><Ruler size={18}/></div><div><b>{measurement.measurement_name==='primary_edge_candidate'?(i18n.language==='ar'?'الحافة المرشحة الأولى':'Primary edge candidate'):measurement.measurement_name==='secondary_edge_candidate'?(i18n.language==='ar'?'الحافة المرشحة الثانية':'Secondary edge candidate'):measurement.measurement_name}</b><strong>{measurement.value===null?'—':`${measurement.value} ${measurement.unit||''}`}</strong><small>{sourceLabel(measurement.source||'model_estimated')}{measurement.method?` · ${measurement.method}`:''}{measurement.uncertainty!==null&&measurement.uncertainty!==undefined?` · ±${measurement.uncertainty} ${measurement.unit||''}`:''}</small></div>{measurement.reference_required&&<span className="status verify">{t('common.verify')}</span>}</div>)}</section>}
      {measurements.length>0&&<section className="card criteria"><h2>{i18n.language==='ar'?'القياسات المسجّلة':'Recorded Measurements'}</h2>{measurements.map(record=><div className="criterion" key={record.id}><div className="criterion-status verify"><CircleHelp size={18}/></div><div><b>{({ramp_width:i18n.language==='ar'?'العرض الصافي بين الدرابزين':'Clear width between handrails',ramp_slope:i18n.language==='ar'?'ميل المنحدر':'Ramp slope',ramp_run:i18n.language==='ar'?'الطول الأفقي للمنحدر':'Ramp run',ramp_rise:i18n.language==='ar'?'الارتفاع الرأسي للمنحدر':'Vertical rise',ramp_illumination:i18n.language==='ar'?'مستوى الإضاءة':'Illumination'} as Record<string,string>)[record.name]||record.name}</b><strong>{record.value===null?'—':`${record.value} ${localizeResult(record.unit||'')}`}</strong><small>{t('results.measurementSource')}: {sourceLabel(record.source)}</small></div><span className="status verify">{record.verification_status==='verified'?sourceLabel('verified'):t('common.verify')}</span></div>)}</section>}
    </section>}
  </>
}

function CriterionStatus({status}:{status:string}){const {t}=useTranslation();const cls=status==='meets'?'meets':status==='does_not_meet'?'notMeet':'verify';const key=status==='meets'?'meets':status==='does_not_meet'?'notMeet':'verify';return <span className={`status ${cls}`}>{t(`common.${key}`)}</span>}

function ReportsPage(){
  const {t,i18n}=useTranslation();const [items,setItems]=useState<ReportAssessment[]>([]);const [query,setQuery]=useState('');const [downloadError,setDownloadError]=useState('');const [reportFilter,setReportFilter]=useState('all')
  const [preview,setPreview]=useState<{report:ReportAssessment,filename:string,pages:string[],blob:Blob}|null>(null)
  const [rendering,setRendering]=useState<number|null>(null)
  const refresh=async()=>{
    const [assessments,reports]=await Promise.all([api('/assessments'),api('/reports')])
    const generated=new Map<number,ReportAssessment>(reports.map((report:ReportAssessment)=>[report.id,report]))
    setItems(assessments.map((assessment:Assessment)=>({...assessment,...generated.get(assessment.id)})))
  }
  useEffect(()=>{refresh().catch(()=>setDownloadError(t('common.loadError')))},[t])
  
const download=async(a:ReportAssessment)=>{
  if(rendering!==null)return
  setRendering(a.id);setDownloadError('')
  try{
    await (await import('./demoReport')).printDemoReport(a,i18n.language)

    const savedReport = await demoFetch('/api/reports',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({assessment_id:a.id})
    })

    if(!savedReport.ok)
      throw new Error('Unable to register generated report')

    await refresh()
  }catch(error){
    setDownloadError(
      error instanceof Error
        ? error.message
        : t('reports.downloadError')
    )
  } finally {setRendering(null)}
}
const openPreview=async(a:ReportAssessment)=>{
  if(rendering!==null)return
  setRendering(a.id);setDownloadError('')
  try{const output=await (await import('./demoReport')).printDemoReport(a,i18n.language,true);setPreview({report:a,...output})}catch{setDownloadError(t('reports.downloadError'))}finally{setRendering(null)}
}
const savePreview=async()=>{
  if(!preview)return
  const url=URL.createObjectURL(preview.blob);const link=document.createElement('a');link.href=url;link.download=preview.filename;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  try{await api('/reports',{method:'POST',body:JSON.stringify({assessment_id:preview.report.id})});await refresh()}catch{setDownloadError(t('reports.downloadError'))}
  setPreview(null)
}

  const filtered=items.filter(a=>(assessmentName(a,t).toLowerCase().includes(query.toLowerCase())||a.facility_name.toLowerCase().includes(query.toLowerCase())||a.categories.some(c=>t(`categories.${c}`).toLowerCase().includes(query.toLowerCase()))||a.reference?.toLowerCase().includes(query.toLowerCase()))&&(reportFilter==='all'||(reportFilter==='generated'&&!!a.generated_at)||(reportFilter==='notGenerated'&&!a.generated_at)||a.status===reportFilter||(reportFilter==='hasIssues'&&typeof a.readiness_score==='number'&&a.readiness_score<100)||(reportFilter==='partialCoverage'&&typeof a.assessment_coverage==='number'&&a.assessment_coverage<100)))
  return <>{preview&&<PresentationDialog wide title={i18n.language==='ar'?'معاينة التقرير':'Report preview'} closeLabel={i18n.language==='ar'?'إغلاق':'Close'} onClose={()=>setPreview(null)}><div className="report-preview-pages">{preview.pages.map((page,index)=><img key={index} className="report-preview-image" src={page} alt={(i18n.language==='ar'?'صفحة ':'Page ')+(index+1)}/>)}</div><div className="report-preview-actions"><button className="primary" onClick={savePreview}><Download size={17}/>{t('common.download')}</button></div></PresentationDialog>}<PageHead title={t('reports.title')} subtitle={t('reports.subtitle')}/>{downloadError&&<div className="form-error" role="alert">{downloadError}</div>}<section className="card table-card"><div className="table-tools"><div className="search-box"><Search size={18}/><input aria-label={t('common.search')} placeholder={t('common.search')} value={query} onChange={e=>setQuery(e.target.value)}/></div><select aria-label={t('common.filter')} value={reportFilter} onChange={e=>setReportFilter(e.target.value)}><option value="all">{t('common.filter')}</option><option value="generated">{i18n.language==='ar'?'تم توليد التقرير':'Generated'}</option><option value="notGenerated">{i18n.language==='ar'?'لم يُولّد التقرير':'Not generated'}</option><option value="completed">{t('common.completed')}</option><option value="verification">{t('common.additionalInfo')}</option><option value="hasIssues">{i18n.language==='ar'?'توجد معايير غير مستوفاة':'Non-compliant criteria'}</option><option value="partialCoverage">{i18n.language==='ar'?'تغطية غير مكتملة':'Incomplete coverage'}</option></select><button className="secondary" onClick={()=>window.print()}><Printer size={17}/>{i18n.language==='ar'?'طباعة قائمة التقارير':'Print Reports List'}</button></div><div className="table-wrap"><table><thead><tr><th>{t('assessment.name')}</th><th>{t('common.facility')}</th><th>{t('common.category')}</th>
<th>{i18n.language==='ar'?'تاريخ التقييم':'Assessment date'}</th>
<th>{i18n.language==='ar'?'آخر إنشاء للتقرير':'Last generated'}</th>
<th>{t('reports.reference')}</th><th>{t('reports.type')}</th><th>{t('common.status')}</th><th>{t('common.actions')}</th></tr></thead><tbody>{filtered.map(a=><tr key={a.id}><td><bdi>{assessmentName(a,t)}</bdi>{a.assessment_name&&<small className="assessment-reference">{t('dashboard.assessmentLabel',{id:assessmentReference(a.id)})}</small>}</td><td><bdi>{a.facility_name}</bdi></td><td>{a.categories.map(c=>t(`categories.${c}`)).join('، ')}</td><td>{displayDate(a.assessment_date,i18n.language)}</td>
<td>
  <bdi>
    {a.generated_at
      ? new Intl.DateTimeFormat(
          i18n.language==='ar'?'ar-SA-u-ca-gregory':'en-GB',
          {
            timeZone:'Asia/Riyadh',
            year:'numeric',
            month:'2-digit',
            day:'2-digit',
            hour:'2-digit',
            minute:'2-digit',
            second:'2-digit',
            hourCycle:'h23'
          }
        ).format(new Date(a.generated_at))
      : '—'}
  </bdi>
</td>
<td><bdi>{a.reference||t('reports.notGenerated')}</bdi></td><td>{t(`reports.types.${a.status==='completed'?'completed':a.status==='verification'?'verification':a.status==='failed'?'failed':'draft'}`)}</td><td><Status status={a.status}/></td><td><div className="report-action-stack"><button className="secondary report-download" disabled={rendering!==null} onClick={()=>openPreview(a)}>{rendering===a.id?(i18n.language==='ar'?'جارٍ التحضير…':'Preparing…'):(i18n.language==='ar'?'معاينة':'Preview')}</button><button className="secondary report-download" disabled={rendering!==null} onClick={()=>download(a)} aria-label={`${a.reference?t('common.download'):t('reports.generate')} — ${assessmentName(a,t)}`}><Download size={16}/>{a.reference?t('common.download'):t('reports.generate')}</button></div></td></tr>)}</tbody></table></div>{filtered.length===0&&<div className="empty"><FileText size={30}/><b>{t('reports.empty')}</b></div>}</section></>
}

function StandardsPage(){
  const {t,i18n}=useTranslation()
  const ar=i18n.language==='ar', l=ar?0:1
  const groups=['ramps','parking','entrances','elevators']
  const icons=[AccessibilityIcon,LayoutGrid,ShieldCheck,Building2]
  return <>
    <PageHead title={t('standards.title')} subtitle={ar?'اشتراطات الوصول الشامل وفق المعايير السعودية':'Reference requirements for universal accessibility'}/>
    <section className="card standards-reference">
      <div><span className="eyebrow">{ar?'المرجع المعتمد':'REFERENCE GUIDE'}</span>
      <h2>{ar?'الدليل المبسّط لمعايير الوصول الشامل للمنشآت':'Simplified Guide to Universal Accessibility Standards for Facilities'}</h2>
      <p>{ar?'وزارة البلديات والإسكان':'Ministry of Municipalities and Housing'}</p></div>
      <a className="standards-guide-link" href={GUIDE_URL} target="_blank" rel="noopener noreferrer">{ar?'الاطّلاع على الدليل الرسمي':'View official guide'} ↗</a>
    </section>
    <p className="standards-scope-note">{ar?'تُطبّق النسخة الحالية ثلاثة معايير مختارة للمنحدرات الاعتيادية اعتمادًا على القياسات المدخلة. بقية الاشتراطات مرجعية ولا تدخل في حساب الجاهزية.':'The current version evaluates three selected standard ramp criteria using provided measurements. Other requirements are for reference and do not affect readiness scores.'}</p>
    <div className="standards-accordion">{groups.map((key,index)=>{
      const Icon=icons[index], rows=standardsCatalog.filter(r=>r.category===key)
      return <details className="card standards-group" key={key}>
        <summary><div className="facility-mark">{key==='ramps'?<Icon size={22}/>:<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{key==='parking'?<><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/></>:key==='entrances'?<><path d="M5 21V3h14v18M3 21h18M5 3l10 3v15"/><path d="M12 13h.1"/></>:<><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M12 7v14M8 4l2-2 2 2m2-2 2 2 2-2"/></>}</svg>}</div><div className="standards-group-heading"><h2>{t(`categories.${key}`)}</h2><small>{key==='ramps'?(ar?'٣ معايير مفعّلة · اشتراط مرجعي واحد':'3 active criteria · 1 reference criterion'):key==='entrances'?(ar?'اشتراطات أبواب دورات المياه المهيأة':'Accessible restroom door requirements'):(ar?`${rows.length} اشتراطات مرجعية مختارة`:`${rows.length} selected reference criteria`)}</small></div><span className={'standards-state '+(key==='ramps'?'active':'')}>{key==='ramps'?(ar?'٣ معايير مفعّلة':'3 active criteria'):(ar?'مرجعي':'Reference only')}</span><span className="standards-arrow" aria-hidden="true">⌄</span></summary>
        <div className="standards-group-body">{key==='entrances'&&<p className="standards-scope-note">{ar?'هذه الاشتراطات تخص أبواب دورات المياه المهيأة ولا تُعمّم على جميع الأبواب.':'These requirements concern accessible restroom doors, not all doors.'}</p>}
        {rows.map(r=><article className="standard-item" key={r.identifier}><div className="standard-item-heading"><h3>{r.title[l]}</h3><span className={'standards-state '+(r.supported?'active':'')}>{r.supported?(ar?'مطبّق حاليًا':'Currently applied'):(ar?'مرجعي':'Reference only')}</span></div><div className="standard-requirement">{r.requirement[l]}</div><p><strong>{ar?'طريقة التقييم':'Assessment method'}</strong></p><p>{r.method[l]}</p><small>{ar?'الدليل المبسّط، ص.':'Simplified guide, p.'} {r.page}</small></article>)}
        </div></details>
    })}</div>
    <p className="standards-scope-note">{ar?'اشتراطات مختارة للتقييم الأولي؛ يُرجع إلى الدليل الرسمي للتحقق من التفاصيل والاستثناءات.':'Selected preliminary assessment requirements; consult the official guide for details and exceptions.'}</p>
  </>
}

function AboutPage(){
  const {t}=useTranslation()
  return <><PageHead title={t('about.title')}/><section className="about-hero card"><Logo/><div><p className="eyebrow">MUHAYYA</p><h2>{t('tagline')}</h2></div></section><div className="about-grid"><AboutCard icon={ShieldCheck} title={t('about.purpose')} text={t('about.purposeText')}/><AboutCard icon={BarChart3} title={t('about.ai')} text={t('about.aiText')}/><AboutCard icon={LayoutGrid} title={t('about.workflow')} text={<ol>{workflowSteps(t).map(label=><li key={label}>{label}</li>)}</ol>}/><AboutCard icon={AlertTriangle} title={t('about.limitations')} text={t('about.limitationsText')}/></div></>
}
function AboutCard({icon:Icon,title,text}:{icon:typeof ShieldCheck,title:string,text:ReactNode}){return <section className="card about-card"><div className="about-card-header"><div className="metric-icon"><Icon size={23} strokeWidth={2}/></div><h2>{title}</h2></div>{typeof text==='string'?<p>{text}</p>:text}</section>}

const makkahNeighborhoods=[
  ['aziziyah','العزيزية','Al Aziziyah'],['awali','العوالي','Al Awali'],['sharai','الشرائع','Al Shara’i'],
  ['naseem','النسيم','Al Naseem'],['shawqiyah','الشوقية','Al Shawqiyah'],['rusayfah','الرصيفة','Al Rusayfah'],
  ['zahir','الزاهر','Al Zaher'],['nuzhah','النزهة','Al Nuzhah'],['kakiyyah','الكعكية','Al Kakiyyah'],
  ['batha_quraysh','بطحاء قريش','Batha Quraysh'],['hamra_umm_jud','الحمراء وأم الجود','Al Hamra and Umm Al Jud'],
] as const

function FacilityForm({initial,onSaved,mode}:{initial?:Facility|null,onSaved:(f:Facility)=>void,mode:'onboarding'|'settings'}){
  const {t,i18n}=useTranslation()
  const [step,setStep]=useState(mode==='onboarding'?1:0)
  const [name]=useState(initial?.name||'')
  const [nameAr,setNameAr]=useState(initial?.name_ar||initial?.name||'')
  const [nameEn,setNameEn]=useState(initial?.name_en||'')
  const [type,setType]=useState(initial?.facility_type||'')
  const [customType,setCustomType]=useState(initial?.custom_facility_type||'')
  const [sector,setSector]=useState(initial?.sector||'')
  const [identType,setIdentType]=useState(initial?.identification_type||'')
  const [identValue,setIdentValue]=useState(initial?.identification_value||'')
  const [customIdentType,setCustomIdentType]=useState(initial?.custom_identification_type||'')
  const [role,setRole]=useState(initial?.institutional_role||'')
  const [customRole,setCustomRole]=useState(initial?.custom_institutional_role||'')
  const [description]=useState(initial?.description||'')
  const [location]=useState(initial?.location||'')
  const [neighborhood,setNeighborhood]=useState(initial?.neighborhood_id||'')
  const [latitude,setLatitude]=useState(initial?.latitude?.toString()||'')
  const [longitude,setLongitude]=useState(initial?.longitude?.toString()||'')
  const [nationalAddress,setNationalAddress]=useState<Record<string,string>>(initial?.national_address||{})
  const [error,setError]=useState('')
  const lat=Number(latitude),lng=Number(longitude)
  const coordinatesValid=latitude!==''&&longitude!==''&&Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=-90&&lat<=90&&lng>=-180&&lng<=180
  const save=async()=>{
    setError('')
    if((!nameAr.trim()&&!nameEn.trim())||!type||!sector||!role){setError(i18n.language==='ar'?'يرجى استكمال اسم المنشأة ونوعها وقطاعها وصفتك المؤسسية':'Please complete the facility name, type, sector, and institutional role');return}
    if(type==='Other'&&!(customType.trim())){setError(i18n.language==='ar'?'يرجى تحديد نوع المنشأة':'Please specify the facility type');return}
    if(role==='Other'&&!(customRole.trim())){setError(i18n.language==='ar'?'يرجى تحديد الصفة المؤسسية':'Please specify your institutional role');return}
    if(identType==='Other'&&!(customIdentType.trim())){setError(i18n.language==='ar'?'يرجى تحديد نوع الرقم التعريفي':'Please specify the identification type');return}
    if(identType&&identType!=='Not Available'&&identType!=='Other'&&!identValue.trim()){setError(i18n.language==='ar'?'يرجى إدخال الرقم التعريفي أو اختيار عدم التوفر':'Enter the identification number or select Not Available');return}
    if(latitude!==''||longitude!==''){
      if(!coordinatesValid){setError(i18n.language==='ar'?'الإحداثيات المدخلة غير صالحة':'The entered coordinates are invalid');return}
    }
    try{
      const saved=await api('/facilities/me',{method:'PUT',body:JSON.stringify({
        name:nameAr.trim()||name.trim(),name_ar:nameAr.trim()||null,name_en:nameEn.trim()||null,
        facility_type:type,custom_facility_type:type==='Other'?customType.trim():null,
        sector,identification_type:identType||null,identification_value:identType==='Not Available'?null:identValue.trim()||null,
        custom_identification_type:identType==='Other'?customIdentType.trim():null,
        institutional_role:role,custom_institutional_role:role==='Other'?customRole.trim():null,
        location,description,region_code:'MAKKAH_REGION',city_code:'MAKKAH',registration_status:'complete',
        neighborhood_id:neighborhood||null,latitude:coordinatesValid?lat:null,longitude:coordinatesValid?lng:null,national_address:nationalAddress,
      })})
      onSaved(saved)
    }catch(e){setError(e instanceof Error?e.message:'Unable to save facility')}
  }
  const setAddress=(key:string,value:string)=>setNationalAddress(v=>({...v,[key]:value}))
  const typeLabels:Record<string,string>={Educational:i18n.language==='ar'?'منشأة تعليمية':'Educational Facility',Healthcare:i18n.language==='ar'?'منشأة صحية':'Healthcare Facility',Government:i18n.language==='ar'?'منشأة حكومية':'Government Facility',Commercial:i18n.language==='ar'?'منشأة تجارية':'Commercial Facility',Hospitality:i18n.language==='ar'?'منشأة ضيافة':'Hospitality Facility',Recreational:i18n.language==='ar'?'منشأة ترفيهية':'Recreational Facility',Sports:i18n.language==='ar'?'منشأة رياضية':'Sports Facility',Cultural:i18n.language==='ar'?'منشأة ثقافية':'Cultural Facility',Religious:i18n.language==='ar'?'منشأة دينية':'Religious Facility',Other:i18n.language==='ar'?'أخرى':'Other'}
  const sectors=[['Government',i18n.language==='ar'?'حكومي':'Government'],['Private',i18n.language==='ar'?'خاص':'Private'],['NonProfit',i18n.language==='ar'?'غير ربحي':'Non-Profit']] as const
  const roles=[['Owner',i18n.language==='ar'?'مالك المنشأة':'Facility Owner'],['Manager',i18n.language==='ar'?'مدير المنشأة':'Facility Manager'],['Operations',i18n.language==='ar'?'مسؤول التشغيل والصيانة':'Operations and Maintenance Officer'],['Accessibility',i18n.language==='ar'?'مسؤول إمكانية الوصول':'Accessibility Officer'],['Quality',i18n.language==='ar'?'مسؤول الجودة':'Quality Officer'],['Representative',i18n.language==='ar'?'ممثل المنشأة':'Facility Representative'],['Other',i18n.language==='ar'?'أخرى':'Other']] as const
  const identificationTypes=[['Unified National Establishment Number',i18n.language==='ar'?'الرقم الوطني الموحد للمنشأة':'Saudi Unified National Establishment Number'],['Commercial Registration Number',i18n.language==='ar'?'رقم السجل التجاري':'Commercial Registration Number'],['Facility License Number',i18n.language==='ar'?'رقم الترخيص':'Facility License Number'],['Other',i18n.language==='ar'?'رقم تعريفي آخر':'Other Institutional Identification Number'],['Not Available',i18n.language==='ar'?'لا يتوفر رقم':'Not Available']] as const
  const maskIdentification=(value:string)=>value.length<=4?value:`${'•'.repeat(Math.max(0,value.length-4))}${value.slice(-4)}`
  return <div className="facility-workspace"><aside className="facility-progress"><Logo/><p className="eyebrow">MUHAYYA</p>{mode==='onboarding'?<h1>{i18n.language==='ar'?'لنبدأ بالتعرف على منشأتك':'Let’s Get to Know Your Facility'}</h1>:<h2><bdi>{initial?.name}</bdi></h2>}<p>{t('facility.scope')}</p>{initial?.public_id&&<div className="scope-badge"><ShieldCheck size={16}/><span><bdi>{initial.public_id}</bdi></span></div>}</aside>
    <main className="facility-form"><div className="facility-form-head"><p className="eyebrow">{mode==='onboarding'?(i18n.language==='ar'?'معلومات المنشأة':'Facility Information'):'Facility / المنشأة'}</p><h2>{mode==='onboarding'?t('facility.title'):t('facility.settings')}</h2></div>
      {mode==='onboarding'&&<div className="onboarding-progress" aria-label={i18n.language==='ar'?'خطوات التهيئة':'Onboarding progress'}><span className="active">1</span><span>2</span><span>3</span></div>}
      {step!==2&&<><section className="facility-section"><h3>{i18n.language==='ar'?'بيانات المنشأة':'Facility details'}</h3><div className="form-grid spacious">
        <label>{i18n.language==='ar'?'اسم المنشأة بالعربية':'Facility name in Arabic'}<input value={nameAr} onChange={e=>setNameAr(e.target.value)} required autoComplete="organization"/></label>
        <label>{i18n.language==='ar'?'اسم المنشأة بالإنجليزية':'Facility name in English'}<input value={nameEn} onChange={e=>setNameEn(e.target.value)} autoComplete="organization"/></label>
        <label>{t('facility.type')}<select value={type} onChange={e=>setType(e.target.value)} required><option value="">—</option>{['Educational','Healthcare','Government','Commercial','Hospitality','Recreational','Sports','Cultural','Religious','Other'].map(v=><option key={v} value={v}>{typeLabels[v]}</option>)}</select></label>
        {type==='Other'&&<label>{i18n.language==='ar'?'حدد نوع المنشأة':'Specify facility type'}<input value={customType} onChange={e=>setCustomType(e.target.value)} required/></label>}
        <label>{i18n.language==='ar'?'القطاع':'Facility sector'}<select value={sector} onChange={e=>setSector(e.target.value)} required><option value="">—</option>{sectors.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
        <label>{i18n.language==='ar'?'صفتك في المنشأة':'Your role within the facility'}<select value={role} onChange={e=>setRole(e.target.value)} required><option value="">—</option>{roles.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
        {role==='Other'&&<label>{i18n.language==='ar'?'حدد الصفة المؤسسية':'Specify institutional role'}<input value={customRole} onChange={e=>setCustomRole(e.target.value)} required/></label>}
      </div></section>
      <section className="facility-section"><h3>{t('facility.location')}</h3><div className="location-fields"><label>{t('facility.region')}<input value={i18n.language==='ar'?'منطقة مكة المكرمة':'Makkah Region'} disabled/></label><label>{t('facility.city')}<input value={i18n.language==='ar'?'مكة المكرمة':'Makkah'} disabled/></label><label className="span-2">{t('facility.neighborhood')}<input list="makkah-neighborhoods" value={neighborhood} onChange={e=>setNeighborhood(e.target.value)} placeholder={i18n.language==='ar'?'ابحث عن حي...':'Search a neighborhood...'}/><datalist id="makkah-neighborhoods">{makkahNeighborhoods.map(n=><option key={n[0]} value={n[0]}>{i18n.language==='ar'?n[1]:n[2]}</option>)}</datalist></label></div></section>
      <section className="facility-section"><h3>{t('facility.nationalAddress')}</h3><div className="form-grid"><label>{t('facility.building')}<input value={nationalAddress.building||''} onChange={e=>setAddress('building',e.target.value)}/></label><label>{t('facility.street')}<input value={nationalAddress.street||''} onChange={e=>setAddress('street',e.target.value)}/></label><label>{t('facility.postal')}<input inputMode="numeric" value={nationalAddress.postal||''} onChange={e=>setAddress('postal',e.target.value)}/></label><label>{t('facility.additional')}<input inputMode="numeric" value={nationalAddress.additional||''} onChange={e=>setAddress('additional',e.target.value)}/></label><label className="span-2">{t('facility.shortAddress')}<input value={nationalAddress.short_address||''} onChange={e=>setAddress('short_address',e.target.value)}/></label></div></section>
      <section className="facility-section"><h3>{i18n.language==='ar'?'الرقم التعريفي الرسمي للمنشأة':'Official Facility Identification'}</h3><div className="form-grid spacious"><label>{i18n.language==='ar'?'نوع الرقم التعريفي':'Identification type'}<select value={identType} onChange={e=>{setIdentType(e.target.value);if(e.target.value==='Not Available')setIdentValue('')}}><option value="">—</option>{identificationTypes.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>{identType==='Other'&&<label>{i18n.language==='ar'?'حدد نوع الرقم':'Specify identification type'}<input value={customIdentType} onChange={e=>setCustomIdentType(e.target.value)}/></label>}{identType&&identType!=='Not Available'&&<label>{i18n.language==='ar'?'رقم التعريف':'Identification number'}<input value={identValue} onChange={e=>setIdentValue(e.target.value)} inputMode="text" autoComplete="off"/></label>}<p className="span-2 helper-text">{t('facility.identificationOptional')}</p></div></section>
      <section className="facility-section"><h3>{t('facility.precise')}</h3><div className="coordinate-layout"><div className="coordinate-fields"><label>{t('facility.latitude')}<input type="number" step="any" value={latitude} onChange={e=>setLatitude(e.target.value)} placeholder="21.3891"/></label><label>{t('facility.longitude')}<input type="number" step="any" value={longitude} onChange={e=>setLongitude(e.target.value)} placeholder="39.8579"/></label></div><div className="map-preview"><div className="map-preview-label"><ImageIcon size={16}/><span>{t('facility.mapPreview')}</span></div>{coordinatesValid?<iframe title="Makkah location preview" src={`https://www.openstreetmap.org/export/embed.html?bbox=${lng-0.01}%2C${lat-0.01}%2C${lng+0.01}%2C${lat+0.01}&layer=mapnik&marker=${lat}%2C${lng}`}/>:<div className="map-placeholder"><Building2 size={30}/><span>{t('facility.mapNote')}</span></div>}</div></div></section>
      </>} 
      {step===2&&<section className="facility-section review-section"><h3>{i18n.language==='ar'?'راجع بيانات منشأتك':'Review Your Facility Information'}</h3><dl className="facility-review"><dt>{i18n.language==='ar'?'اسم المنشأة':'Facility name'}</dt><dd>{nameAr||name}</dd><dt>{i18n.language==='ar'?'الاسم بالإنجليزية':'English name'}</dt><dd>{nameEn||'—'}</dd><dt>{i18n.language==='ar'?'النوع':'Facility type'}</dt><dd>{type==='Other'?customType:typeLabels[type]||'—'}</dd><dt>{i18n.language==='ar'?'القطاع':'Sector'}</dt><dd>{sector==='Government'?sectors[0][1]:sector==='Private'?sectors[1][1]:sector==='NonProfit'?sectors[2][1]:'—'}</dd><dt>{i18n.language==='ar'?'الرقم التعريفي':'Identification'}</dt><dd>{identType==='Not Available'?(i18n.language==='ar'?'لا يتوفر رقم':'Not Available'):identType?`${identType==='Other'?customIdentType:identificationTypes.find(v=>v[0]===identType)?.[1]} — ${maskIdentification(identValue)}`:'—'}</dd><dt>{i18n.language==='ar'?'الصفة المؤسسية':'Institutional role'}</dt><dd>{role==='Other'?customRole:roles.find(v=>v[0]===role)?.[1]||'—'}</dd><dt>{i18n.language==='ar'?'الموقع':'Location'}</dt><dd>{i18n.language==='ar'?'مكة المكرمة':'Makkah'}, {makkahNeighborhoods.find(v=>v[0]===neighborhood)?.[i18n.language==='ar'?1:2]||location||'—'}</dd></dl></section>}
      {error&&<div className="form-error" role="alert">{error}</div>}<div className="facility-actions"><span>{initial?.public_id?`${i18n.language==='ar'?'الرقم التعريفي في مُهَيَّأ':'MUHAYYA Facility ID'}: ${initial.public_id}`:i18n.language==='ar'?'سيتم إنشاء الرقم التعريفي في مُهَيَّأ عند اكتمال التسجيل':'A MUHAYYA Facility ID will be generated when registration is completed.'}</span>{mode==='onboarding'&&step===1?<button className="primary" type="button" onClick={()=>setStep(2)}><ChevronRight size={17}/>{i18n.language==='ar'?'مراجعة البيانات':'Review details'}</button>:mode==='onboarding'&&step===2?<><button className="secondary" type="button" onClick={()=>setStep(1)}>{i18n.language==='ar'?'رجوع':'Back'}</button><button className="primary" type="button" onClick={save}><Check size={17}/>{i18n.language==='ar'?'تأكيد التسجيل':'Complete registration'}</button></>:<button className="primary" type="button" onClick={save}><Check size={17}/>{t('facility.save')}</button>}</div>
    </main>
  </div>
}

function FacilityOnboarding({onComplete,switchLang}:{onComplete:(f:Facility)=>void,switchLang:()=>void}){
  const {i18n}=useTranslation()
  return <div className="facility-page"><div className="facility-utility-controls"><AccessibilityTrigger/><button className="lang-btn facility-language" onClick={switchLang}><Languages size={18}/>{i18n.language==='ar'?'English':'العربية'}</button></div><FacilityForm mode="onboarding" onSaved={onComplete}/></div>
}

function FacilitySettings({facility,onFacility}:{facility:Facility,onFacility:(f:Facility)=>void}){
  const {t}=useTranslation();const navigate=useNavigate();const location=useLocation()
  const returnPath=typeof location.state?.assessmentReturn==='string'&&location.state.assessmentReturn.startsWith('/new')?location.state.assessmentReturn:null
  const back=()=>{if(returnPath)navigate(returnPath,{state:{restoreAssessment:true}})}
  return <><PageHead title={t('facility.settings')}/>{returnPath&&<button type="button" className="secondary facility-return" onClick={back}>{t('common.back')}</button>}<FacilityForm initial={facility} mode="settings" onSaved={saved=>{onFacility(saved);back()}}/></>
}

function ProfilePage({user,onUser}:{user:User,onUser:(u:User)=>void}){
  const {t,i18n}=useTranslation();const [name,setName]=useState(user.name);const [email,setEmail]=useState(user.email);const [organization,setOrganization]=useState(user.organization||'');const [language,setLanguage]=useState(i18n.language);const [notifications,setNotifications]=useState(user.notifications_enabled);const [password,setPassword]=useState({current:'',next:'',confirm:''});const [message,setMessage]=useState('')
  const privacyActions=[
    {request:'copy',label:'requestCopy',Icon:Download},
    {request:'correction',label:'requestCorrection',Icon:Pencil},
    {request:'destruction',label:'requestDestruction',Icon:X},
    {request:'withdraw_consent',label:'withdrawConsent',Icon:RefreshCw},
    {request:'contact',label:'contact',Icon:CircleHelp},
  ] as const
  useEffect(()=>{setName(user.name);setEmail(user.email);setOrganization(user.organization||'')},[user])
  const save=async()=>{setMessage('');try{const u=await api('/auth/me',{method:'PATCH',body:JSON.stringify({name,email,organization,preferred_language:language,notifications_enabled:notifications})});onUser(u);i18n.changeLanguage(language);localStorage.setItem('muhayya-language',language);setMessage(i18n.language==='ar'?'تم حفظ التغييرات':'Changes saved')}catch(e){setMessage(e instanceof Error?e.message:'Unable to save')}}
  const changePassword=async()=>{if(password.next!==password.confirm){setMessage(i18n.language==='ar'?'كلمتا المرور غير متطابقتين':'Passwords do not match');return}try{await api('/auth/change-password',{method:'POST',body:JSON.stringify({current_password:password.current,new_password:password.next})});setPassword({current:'',next:'',confirm:''});setMessage(i18n.language==='ar'?'تم تغيير كلمة المرور':'Password changed')}catch(e){setMessage(e instanceof Error?e.message:'Unable to change password')}}
  const initials=name.trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()
  return <><PageHead title={t('profilePage.title')}/><div className="profile-grid"><section className="card profile-summary"><div className="profile-avatar">{initials||'U'}</div><h2><bdi>{name}</bdi></h2><p><bdi>{email}</bdi></p><small>{t('profilePage.created')}: {displayDate(user.created_at,i18n.language)}</small></section><section className="card profile-form">
    <section className="profile-section"><h2>{t('profilePage.account')}</h2><div className="form-grid"><label>{t('auth.name')}<input value={name} onChange={e=>setName(e.target.value)}/></label><label>{t('auth.email')}<input type="email" dir="ltr" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="span-2">{t('auth.organization')}<input value={organization} onChange={e=>setOrganization(e.target.value)}/></label></div></section>
    <section className="profile-section"><h2>{t('profilePage.preferences')}</h2><div className="form-grid"><label>{t('common.language')}<select value={language} onChange={e=>setLanguage(e.target.value)}><option value="ar">العربية</option><option value="en">English</option></select></label><label>{t('profilePage.notifications')}<button type="button" role="switch" aria-checked={notifications} className={`toggle ${notifications?'on':''}`} onClick={()=>setNotifications(!notifications)}><i/></button></label></div><div className="profile-actions"><button className="primary" onClick={save}>{t('profilePage.saveChanges')}</button></div></section>
    <section className="profile-section"><h2>{t('profilePage.changePassword')}</h2><div className="form-grid"><label>{t('profilePage.oldPassword')}<input type="password" value={password.current} onChange={e=>setPassword({...password,current:e.target.value})}/></label><label>{t('profilePage.newPassword')}<input type="password" value={password.next} onChange={e=>setPassword({...password,next:e.target.value})}/></label><label className="span-2">{t('auth.confirm')}<input type="password" value={password.confirm} onChange={e=>setPassword({...password,confirm:e.target.value})}/></label></div><div className="profile-actions"><button className="secondary" onClick={changePassword}>{t('profilePage.changePassword')}</button></div></section>
    <section className="profile-section" aria-labelledby="privacy-management-heading">
      <h2 id="privacy-management-heading">{t('privacyManagement.title')}</h2>
      <p className="privacy-management-description">{t('privacyManagement.description')}</p>
      <div className="privacy-action-grid">{privacyActions.map(({request,label,Icon})=><Link className="secondary privacy-action" key={request} to={`/contact?category=privacy&request=${request}`}>
        <Icon size={17} aria-hidden="true"/><span>{t(`privacyManagement.${label}`)}</span>
      </Link>)}<Link className="secondary privacy-action" to="/privacy"><ShieldCheck size={17} aria-hidden="true"/><span>{t('privacyManagement.policy')}</span></Link></div>
    </section>
    {message&&<div className="profile-message" role="status">{message}</div>}</section></div></>
}

export default App


function LocalDataSettings() {
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')

  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [confirmClear,setConfirmClear]=useState(false)
  const clear = async () => {
    setConfirmClear(false)

    setBusy(true)
    setError('')

    try {
      await resetDemo()
    } catch {
      setBusy(false)
      setError(ar
        ? 'تعذّر مسح البيانات المحلية.'
        : 'Unable to clear local data.')
    }
  }

  return (
    <section className="local-data-settings">
      {confirmClear&&<ConfirmDialog ar={ar} title={ar?'مسح البيانات المحلية؟':'Clear local data?'} description={ar?'ستُحذف جميع التقييمات والصور والنتائج المحفوظة محليًا. لا يمكن التراجع.':'All local assessments, images and results will be permanently deleted.'} onCancel={()=>setConfirmClear(false)} onConfirm={clear}/>}
      <h2>{ar ? 'البيانات المحلية' : 'Local data'}</h2>

      <p>
        {ar
          ? 'تُعالج الصور وتُحفظ بيانات التقييم داخل متصفحك لمدة تصل إلى 24 ساعة، ولا تُرسل إلى خوادم مُهَيَّأ.'
          : 'Images are processed and assessment data is stored in your browser for up to 24 hours. They are not sent to MUHAYYA servers.'}
      </p>

      <button
        type="button"
        disabled={busy}
        onClick={()=>setConfirmClear(true)}
        className="local-data-clear"
      >
        {ar ? 'مسح البيانات المحلية' : 'Clear local data'}
      </button>

      {error && <p role="alert">{error}</p>}
    </section>
  )
}


function DemoPrivacyToast(){
  const {i18n}=useTranslation()
  const ar=i18n.language==='ar'

  const [visible,setVisible]=useState(
    ()=>sessionStorage.getItem('muhayya-demo-notice-dismissed')!=='yes'
  )

  if(!visible)return null

  const dismiss=()=>{
    sessionStorage.setItem('muhayya-demo-notice-dismissed','yes')
    setVisible(false)
  }

  return (
    <aside
      className="demo-privacy-toast"
      role="note"
      dir={ar?'rtl':'ltr'}
      aria-label={ar?'تنبيه النسخة الاستعراضية':'Demonstration notice'}
    >
      <div className="demo-toast-heading">
        <ShieldCheck size={23}/>
        <strong>
          {ar?'نسخة استعراضيّة':'Demonstration version'}
        </strong>
        <button
          type="button"
          className="demo-toast-close"
          onClick={dismiss}
          aria-label={ar?'إغلاق التنبيه':'Dismiss notice'}
        >
          <X size={17}/>
        </button>
      </div>

      <p>
        {ar
          ? 'تجربتك محليّة وخصوصيّتك محلّ اهتمامنا. تُعالج الصور وتُحفظ بياناتك مؤقتًا داخل متصفحك، دون إرسالها إلى خوادم مُهَيَّأ.'
          : 'Your experience is local, and your privacy matters to us. Images are processed and data is temporarily stored in your browser without being sent to MUHAYYA servers.'}
      </p>

      <NavLink to="/privacy">
        {ar
          ? 'المزيد عن خصوصيّة بياناتك'
          : 'Learn more about your data privacy'}
      </NavLink>
    </aside>
  )
}

