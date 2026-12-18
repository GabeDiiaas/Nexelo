import type { Operator } from './OperatorIdentity'
import { PageHeading } from './PageHeading'
import { formatOrderDate } from './orderDate'
import { useEffect, useRef, useState } from 'react'
import './Entregador.css'
type Disponivel={id:string|number;cliente_nome:string;endereco_entrega:string;bairro_entrega?:string|null;taxa_entrega:string|number;total?:string|number;desconto?:number|null;status:string;criado_em:string}
type Entrega={id:string|number;pedido_id:string|number|null;pedido_numero:string|number;cliente_nome:string;telefone:string;endereco_entrega:string;bairro_entrega?:string|null;taxa:string|number;total?:string|number|null;desconto?:number|null;status:string;pedido_status:string|null;exige_codigo_entrega:boolean;aceita_em:string;finalizada_em:string|null;chegada_em?:string|null}
type Resumo={concluidas:string|number;ganhos:string|number;em_andamento:string|number;previsto:string|number}
const api=String(import.meta.env.VITE_API_URL||'/api').replace(/\/$/,'')
const money=(valor:string|number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(valor)||0)
const labels:Record<string,string>={APROVADO:'Aprovado',PREPARO:'Em preparo',PRONTO:'Pronto',SAIU_ENTREGA:'Saiu para entrega',ENTREGUE:'Entregue',CANCELADO:'Cancelado',ACEITA:'Aceita',EM_ROTA:'Em rota',CONCLUIDA:'Concluída',CANCELADA:'Cancelada'}
function EnderecoEntrega({endereco,bairro}:{endereco:string;bairro?:string|null}) {
  const destino=[endereco,bairro].filter(Boolean).join(', ').trim()
  return <p className="driver-address"><span>{endereco}{bairro?' · '+bairro:''}</span>{destino&&<a className="driver-map-link" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}`} target="_blank" rel="noopener noreferrer" aria-label="Abrir endereço no mapa" title="Abrir endereço no mapa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg></a>}</p>
}
export function EntregadorPage({companyId,operator}:{companyId:string;operator:Operator}) {
  const [available,setAvailable]=useState<Disponivel[]>([]),[mine,setMine]=useState<Entrega[]>([]),[summary,setSummary]=useState<Resumo|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(''),[revision,setRevision]=useState(0),[canAccept,setCanAccept]=useState(false),[canUpdate,setCanUpdate]=useState(false),[confirming,setConfirming]=useState<Entrega|null>(null),[code,setCode]=useState('')
  const [canClear,setCanClear]=useState(false)
  const clearHistory=async()=>{
    if(!canClear||busy||!window.confirm('Apagar todas as suas entregas concluídas e canceladas nesta loja? Os ganhos confirmados serão zerados e o vínculo com o entregador será removido desses pedidos. Os pedidos e as entregas em andamento serão mantidos. Esta ação é permanente.'))return
    setBusy('limpar')
    setError('')
    setNotice('')
    try{
      const response=await fetch(base+'/historico',{method:'DELETE',credentials:'include'})
      const data=await response.json()
      if(!response.ok)throw new Error(data.mensagem)
      setNotice(data.total===1?'Uma entrega removida do histórico.':data.total+' entregas removidas do histórico.')
      setRevision(value=>value+1)
    }catch(e){setError(e instanceof Error?e.message:'Erro ao limpar histórico.')}
    finally{setBusy('')}
  }
  const summaryKey=`nexelo-entregador-resumo-${companyId}-${operator.userCode||operator.name}`
  const [summaryHidden,setSummaryHidden]=useState(()=>{
    try{return localStorage.getItem(summaryKey)==='oculto'}catch{return false}
  })
  const toggleSummary=()=>{
    const next=!summaryHidden
    setSummaryHidden(next)
    try{localStorage.setItem(summaryKey,next?'oculto':'visivel')}catch{/* A escolha continua válida nesta tela. */}
  }
  const base=`${api}/entregador/${encodeURIComponent(companyId)}`
  const watch=useRef<number|null>(null),lastSent=useRef(0),sendingLocation=useRef(false)
  const [tracking,setTracking]=useState<string|null>(null),[trackingMessage,setTrackingMessage]=useState('')
  const stopTracking=()=>{if(watch.current!==null)navigator.geolocation.clearWatch(watch.current);watch.current=null;setTracking(null)}
  const startTracking=(pedido:string|number)=>{if(!window.isSecureContext||!navigator.geolocation){setTrackingMessage('Localização indisponível. Use HTTPS e habilite o GPS.');return}stopTracking();const id=String(pedido);setTracking(id);setTrackingMessage('Solicitando permissão para compartilhar a localização durante a entrega.');lastSent.current=0;watch.current=navigator.geolocation.watchPosition(position=>{if(sendingLocation.current||Date.now()-lastSent.current<10000)return;lastSent.current=Date.now();sendingLocation.current=true;void fetch(`${base}/${encodeURIComponent(id)}/localizacao`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({latitude:position.coords.latitude,longitude:position.coords.longitude,precisao:position.coords.accuracy})}).then(async response=>{if(!response.ok){const data=await response.json();throw new Error(data.mensagem||'Não foi possível enviar a localização.')}setTrackingMessage('Localização sendo compartilhada durante esta entrega.')}).catch(error=>setTrackingMessage(error instanceof Error?error.message:'Falha ao enviar a localização.')).finally(()=>{sendingLocation.current=false})},error=>{if(error.code===1){stopTracking();setTrackingMessage('Permissão de localização negada. Permita o acesso no navegador e toque em Compartilhar localização para tentar novamente.')}else setTrackingMessage('Não foi possível obter a localização. Verifique o GPS e mantenha a tela aberta; o sistema continuará tentando.')},{enableHighAccuracy:true,maximumAge:0,timeout:15000})}
  useEffect(()=>()=>{if(watch.current!==null)navigator.geolocation.clearWatch(watch.current)},[base])
  useEffect(()=>{if(!loading&&!error&&tracking&&!mine.some(item=>String(item.pedido_id)===tracking&&item.pedido_status==='SAIU_ENTREGA'&&item.status==='EM_ROTA')){stopTracking();setTrackingMessage('Compartilhamento encerrado: entrega finalizada ou indisponível.')}},[mine,loading,tracking,error])
  useEffect(()=>{let active=true,running=false;setLoading(true);setError('')
    const load=async()=>{if(running)return;running=true;try{const response=await fetch(base,{credentials:'include',cache:'no-store'}),data=await response.json();if(!response.ok)throw new Error(data.mensagem);if(active){setAvailable(data.disponiveis);setMine(data.minhas);setSummary(data.resumo);setCanClear(data.pode_limpar===true);setCanAccept(data.pode_aceitar);setCanUpdate(data.pode_atualizar);setError('')}}catch(e){if(active)setError(e instanceof Error?e.message:'Erro ao carregar entregas.')}finally{running=false;if(active)setLoading(false)}}
    void load();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void load()},10000);return()=>{active=false;window.clearInterval(timer)}
  },[base,revision])
  const action=async(pedido:string|number,acao:'aceitar'|'sair'|'chegar'|'entregar',codigo='')=>{if(busy)return;setBusy(String(pedido));setNotice('');setError('');try{const response=await fetch(`${base}/${encodeURIComponent(String(pedido))}/${acao}`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(codigo?{codigo_entrega:codigo}:{})}),data=await response.json();if(!response.ok)throw new Error(data.mensagem);setNotice(data.mensagem);setConfirming(null);setCode('');if(acao==='sair'){setMine(current=>current.map(item=>String(item.pedido_id)===String(pedido)?{...item,pedido_status:'SAIU_ENTREGA',status:'EM_ROTA'}:item));try{startTracking(pedido)}catch{setTracking(null);setTrackingMessage('Entrega iniciada, mas não foi possível ativar a localização. Use Compartilhar localização para tentar novamente.')}}else if(acao==='chegar'){setMine(current=>current.map(item=>String(item.pedido_id)===String(pedido)?{...item,chegada_em:data.chegada_em}:item))}else if(acao==='entregar'&&tracking===String(pedido)){stopTracking();setTrackingMessage('Compartilhamento de localização encerrado.')}setRevision(value=>value+1)}catch(e){setError(e instanceof Error?e.message:'Não foi possível atualizar a entrega.')}finally{setBusy('')}}
  return <><PageHeading title="Entregador" description="Acompanhe suas entregas e os valores recebidos por pedido."/>
    <div className="driver-page driver-dashboard">{notice&&<p className="driver-notice" role="status">{notice}</p>}{trackingMessage&&<p className="driver-notice" role="status">{trackingMessage} Mantenha esta tela aberta para compartilhar a localização.{tracking&&<button type="button" onClick={()=>{stopTracking();setTrackingMessage('Compartilhamento pausado.')}}>Parar</button>}</p>}{error&&<p className="driver-error" role="alert">{error}</p>}<div className="driver-summary-heading">
  <h2>Resumo das entregas</h2>
  <button type="button" aria-expanded={!summaryHidden} aria-controls="driver-summary-metrics" onClick={toggleSummary}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={summaryHidden?'m6 9 6 6 6-6':'m6 15 6-6 6 6'}/>
    </svg>
    {summaryHidden?'Mostrar resumo':'Ocultar resumo'}
  </button>
</div><div className="driver-metrics" id="driver-summary-metrics" hidden={summaryHidden}>
  {([
    ['Ganhos confirmados',money(summary?.ganhos||0),'green','M4 6h16v12H4zM8 12l2.5 2.5L16 9'],
    ['Ganhos previstos',money(summary?.previsto||0),'blue','M4 7h16v10H4zM12 10v4m-2-2h4'],
    ['Entregas concluídas',summary?.concluidas||0,'green','M4 5h16v15H4zM8 12l2.5 2.5L16 9'],
    ['Em andamento',summary?.em_andamento||0,'amber','M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z'],
  ] as const).map(([label,value,tone,icon])=><article key={label}>
    <span className="driver-metric-icon" data-tone={tone} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icon}/></svg>
    </span>
    <div><small>{label}</small><strong>{loading?'—':value}</strong></div>
  </article>)}
</div>
{loading?<section className="driver-panel">Carregando entregas...</section>:<><section className="driver-panel"><header><div><h2>Pedidos disponíveis</h2><p>Pedidos aprovados aguardando um entregador.</p></div><span>{available.length}</span></header>{available.length?available.map(order=><article className="driver-row" key={String(order.id)}><div><strong>Pedido #{order.id} · {order.cliente_nome}</strong><EnderecoEntrega endereco={order.endereco_entrega} bairro={order.bairro_entrega}/><small>{labels[order.status]||order.status} · {formatOrderDate(order.criado_em)}</small></div><div className="driver-actions"><b>{money(order.taxa_entrega)}</b>{Boolean(order.desconto)&&<small className="driver-order-discount">Desconto do pedido {money(order.desconto??0)}</small>}{canAccept&&<button type="button" disabled={Boolean(busy)} onClick={()=>void action(order.id,'aceitar')}>Aceitar entrega</button>}</div></article>):<div className="driver-empty">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16v13H4zM4 13h5l1 2h4l1-2h5"/></svg>
  <strong>Nenhum pedido disponível</strong>
  <span>Novos pedidos aprovados aparecem aqui.</span>
</div>}</section><section className="driver-panel"><header><div><h2>Minhas entregas</h2><p>Pedidos aceitos e seu histórico.</p></div><span>{mine.length}</span></header>
    {canClear&&mine.some(item=>['CONCLUIDA','CANCELADA'].includes(item.status))&&<div className="driver-history-tools">
      <button type="button" disabled={!!busy} onClick={()=>void clearHistory()}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>
        {busy==='limpar'?'Limpando…':'Limpar meu histórico'}
      </button>
    </div>}{mine.length?mine.map(item=><article className="driver-row driver-history-item" key={String(item.id)}>
      <div className="driver-history-info">
        <strong><span>Pedido #{item.pedido_numero}</span><span className="driver-name-divider"> · </span>{item.cliente_nome}</strong>
        <EnderecoEntrega endereco={item.endereco_entrega} bairro={item.bairro_entrega}/>
        <div className="driver-history-meta">
          {item.telefone&&<a href={'tel:'+item.telefone.replace(/[^+0-9]/g,'')}>{item.telefone}</a>}
          <small data-state={item.status}>{labels[item.pedido_status||item.status]||item.status}{!item.pedido_id&&item.status!=='CONCLUIDA'?' · Pedido removido':''}</small>
        </div>
      </div>
      <div className="driver-actions"><b>{money(item.taxa)}</b>{Boolean(item.desconto)&&<small className="driver-order-discount">Desconto do pedido {money(item.desconto??0)}</small>}{item.pedido_id&&item.pedido_status==='SAIU_ENTREGA'&&item.status==='EM_ROTA'&&tracking!==String(item.pedido_id)&&<button type="button" onClick={()=>startTracking(item.pedido_id!)}>Compartilhar localização</button>}{item.pedido_id&&canUpdate&&item.pedido_status==='PRONTO'&&item.status==='ACEITA'&&<button type="button" disabled={Boolean(busy)} onClick={()=>void action(item.pedido_id!,'sair')}>Sair para entrega</button>}{item.pedido_id&&item.pedido_status==='SAIU_ENTREGA'&&item.status==='EM_ROTA'&&
  (item.chegada_em
    ? <span className="driver-arrival-confirmed">Chegada confirmada</span>
    : canUpdate&&<button type="button" className="driver-arrival-action" disabled={Boolean(busy)}
        onClick={()=>void action(item.pedido_id!,'chegar')}>Confirmar chegada</button>)}{item.pedido_id&&canUpdate&&item.pedido_status==='SAIU_ENTREGA'&&['ACEITA','EM_ROTA'].includes(item.status)&&<button type="button" disabled={Boolean(busy)} onClick={()=>{if(item.exige_codigo_entrega){setError('');setCode('');setConfirming(item)}else void action(item.pedido_id!,'entregar')}}>Confirmar entrega</button>}</div></article>):<p className="driver-empty">Você ainda não aceitou entregas.</p>}</section></>}{confirming&&<div className="modal-bg"><div className="modal driver-code-modal" role="dialog" aria-modal="true" aria-labelledby="driver-code-title"><header><span><h2 id="driver-code-title">Confirmar entrega</h2><p>Solicite o código de quatro dígitos ao cliente.</p></span><button type="button" aria-label="Fechar" onClick={()=>setConfirming(null)}>×</button></header><form onSubmit={event=>{event.preventDefault();if(confirming.pedido_id)void action(confirming.pedido_id,'entregar',code)}}><label>Código de entrega<input required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={code} onChange={event=>setCode(event.target.value.replace(/\D/g,'').slice(0,4))}/></label>{error&&<p className="driver-error" role="alert">{error}</p>}<footer><button type="button" onClick={()=>setConfirming(null)}>Cancelar</button><button className="primary" disabled={Boolean(busy)}>Confirmar</button></footer></form></div></div>}</div></>
}
