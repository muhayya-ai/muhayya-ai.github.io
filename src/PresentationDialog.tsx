import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

export function PresentationDialog({title,closeLabel,onClose,children,wide=false}:{title:string,closeLabel:string,onClose:()=>void,children:ReactNode,wide?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current
    const previous=document.activeElement
    dialog?.showModal()
    return ()=>{
      dialog?.close()
      if(previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  },[])
  return <dialog ref={ref} className={'presentation-dialog'+(wide?' presentation-dialog-wide':'')} aria-label={title}
    onCancel={e=>{e.preventDefault();onClose()}}
    onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)onClose()}}}>
    <header className="presentation-dialog-head"><h2>{title}</h2><button className="icon-btn" type="button" aria-label={closeLabel} onClick={onClose}><X size={20}/></button></header>
    {children}
  </dialog>
}
export function ConfirmDialog({ar,title,description,onCancel,onConfirm}:{ar:boolean,title:string,description:string,onCancel:()=>void,onConfirm:()=>void}) {
  return <PresentationDialog title={title} closeLabel={ar?'إغلاق':'Close'} onClose={onCancel}>
    <p className="presentation-dialog-description">{description}</p>
    <div className="presentation-dialog-actions"><button autoFocus className="secondary" onClick={onCancel}>{ar?'إلغاء':'Cancel'}</button><button className="presentation-danger" onClick={onConfirm}>{ar?'حذف':'Delete'}</button></div>
  </PresentationDialog>
}
