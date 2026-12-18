import { createPortal } from 'react-dom'

export function TopStoreSelect({target,value,options,onChange,note}:{
  target:HTMLElement|null
  value:string
  options:{id:string;name:string;active?:boolean}[]
  onChange:(value:string)=>void
  note?:string
}) {
  if(!target || !options.length) return null
  const active=options.find(option=>option.id===value)?.active
  return createPortal(<label className="top-store-select" title={note||'Trocar loja exibida'}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/>
    </svg>
    <select aria-label="Trocar loja exibida" value={value} onChange={event=>onChange(event.target.value)}>
      {options.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}
    </select>
    {typeof active==='boolean'&&<span className="top-store-status" data-active={active} aria-label={active?'Loja ativa':'Loja inativa'}>
      {active?'Ativa':'Inativa'}
    </span>}
  </label>,target)
}
