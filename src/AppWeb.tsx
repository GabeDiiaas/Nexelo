import { formatOrderDate } from './orderDate'
import { useEffect, useRef, useState } from 'react'
import './AppWeb.css'
import { TopStoreSelect } from './TopStoreSelect'
import { PageHeading } from './PageHeading'

type HorarioDia={dia:string;aberto:boolean;inicio:string;fim:string}
const diasSemana=[{id:'segunda',nome:'Segunda-feira'},{id:'terca',nome:'Terça-feira'},{id:'quarta',nome:'Quarta-feira'},{id:'quinta',nome:'Quinta-feira'},{id:'sexta',nome:'Sexta-feira'},{id:'sabado',nome:'Sábado'},{id:'domingo',nome:'Domingo'}]
const horariosPadrao=():HorarioDia[]=>diasSemana.map(({id})=>({dia:id,aberto:false,inicio:'08:00',fim:'17:00'}))
const dataHoraLoja=(agora:Date)=>{const partes=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Fortaleza',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(agora).map(parte=>[parte.type,parte.value]));return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}`}
const horarioAceito=(horarios:HorarioDia[]|undefined,valor:string)=>{if(!horarios||horarios.length!==7||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor))return false;const data=new Date(valor.slice(0,10)+'T12:00:00Z');if(!Number.isFinite(data.getTime())||data.toISOString().slice(0,10)!==valor.slice(0,10))return false;const dia=['domingo','segunda','terca','quarta','quinta','sexta','sabado'][data.getUTCDay()],horario=horarios.find(item=>item.dia===dia),hora=valor.slice(11);return Boolean(horario?.aberto&&hora>=horario.inicio&&hora<horario.fim)}
const acceptedPayments = [
  ['PIX','Pix'], ['DINHEIRO','Dinheiro'], ['CARTAO_CREDITO','Cartão de crédito'], ['CARTAO_DEBITO','Cartão de débito'],
] as const
type StorePayment = typeof acceptedPayments[number][0]
const defaultStorePayments = acceptedPayments.map(([value])=>value)
type Config={preparo_minutos?:number|null;titulo:string;descricao:string;cor:string;ativo:boolean;produtos:string[];servicos:string[];instagram:string;facebook:string;whatsapp:string;horario:string;horarios_semanais:HorarioDia[];endereco:string;aceita_troco:boolean;aceita_agendamento:boolean;taxa_entrega:string|number;aceita_entregas:boolean;aprovar_pedidos_automaticamente:boolean;pedidos_somente_hoje:boolean;formas_pagamento:StorePayment[]}
type OrderItem={id?:string|number;tipo?:string;nome:string;quantidade:number;valor:number;preco_original?:number;observacao?:string}
type Order={id:string|number;cliente_nome:string;telefone:string;observacao:string;itens:OrderItem[];total:string|number;status:string;criado_em:string;forma_pagamento?:string|null;troco_para?:string|number|null;pix_informado_pago?:boolean;exige_codigo_entrega?:boolean;agendado_para?:string|null;tipo_entrega?:string;endereco_entrega?:string|null;bairro_entrega?:string|null;taxa_entrega?:string|number;entregador_nome?:string|null;chegada_em?:string|null;numero_pedido_cliente?:string|number;total_pedidos_cliente?:string|number}
type NextOrderStatus='APROVADO'|'RECUSADO'|'PREPARO'|'PRONTO'|'SAIU_ENTREGA'|'ENTREGUE'|'CANCELADO'
type Item={id:string|number;nome:string;descricao?:string;valor:string|number;categoria?:string;imagem?:string|null;estoque?:number|string;tipo:'produto'|'servico';preco_original?:number}
type BairroEntrega={id:string|number;nome:string;taxa:string|number}
type Promocao={geral?:boolean;id?:string|number;destaque_vitrine?:boolean;produto_id:string|number|null;servico_id?:string|number|null;nome:string;codigo:string|null;percentual:string|number;data_validade:string|null}
const promocaoSeAplica = (item: Item, promocao: Promocao) => {
  if (promocao.geral) return Boolean(promocao.codigo)
  const id = item.tipo === 'servico' ? promocao.servico_id : promocao.produto_id
  return id != null && String(id) === String(item.id)
}
type TrackedOrder={id:string;token:string}
type ClienteVitrine={cliente_nome:string;telefone:string;total_pedidos_cliente:string|number}
type TrackingStatus={status?:string;atualizado_em?:string;telefone?:string;cliente_nome?:string;chegada_em?:string|null;total?:string|number;taxa_entrega?:string|number;desconto?:number|null;tipo_entrega?:string;error?:string}
const normalizarTelefone=(valor:string)=>{const numeros=valor.replace(/\D/g,'');return /^55\d{10,11}$/.test(numeros)?numeros.slice(2):numeros}
function orderWhatsAppLink(phone:string|undefined,orderId:string|number|undefined) {
  if(!phone?.trim()||orderId==null)return null
  const digits=phone.replace(/\D/g,'')
  const international=phone.trim().startsWith('+')||/^55\d{10,11}$/.test(digits)
  const number=international?digits:/^[1-9]\d{9,10}$/.test(digits)?'55'+digits:''
  if(!/^[1-9]\d{9,14}$/.test(number))return null
  const message=encodeURIComponent(`Olá! Estou entrando em contato sobre o pedido #${orderId}.`)
  return `https://wa.me/${number}?text=${message}`
}
const api=String(import.meta.env.VITE_API_URL||'/api').replace(/\/$/,'')
const money=(value:string|number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(value)||0)
const lineDiscount = (item:OrderItem) => item.preco_original == null ? null
  : Math.max(0,Math.round(item.preco_original*100)-Math.round(item.valor*100))*item.quantidade/100
const orderDiscount = (order:Order) => order.itens.length&&order.itens.every(item=>item.preco_original!=null)
  ? order.itens.reduce((sum,item)=>sum+(lineDiscount(item)??0),0)
  : null
const initial=(name:string):Config=>({titulo:name,descricao:'Escolha seus favoritos e envie seu pedido.',cor:'#0969da',ativo:false,produtos:[],servicos:[],instagram:'',facebook:'',whatsapp:'',horario:'',horarios_semanais:[],endereco:'',aceita_troco:false,aceita_agendamento:false,taxa_entrega:0,aceita_entregas:false,aprovar_pedidos_automaticamente:false,pedidos_somente_hoje:false,formas_pagamento:defaultStorePayments})
const customerOrdersLabel=(order:Order)=>{const total=Number(order.total_pedidos_cliente),numero=Number(order.numero_pedido_cliente);if(!total||!numero)return '';return `${numero===1?'Primeiro pedido · ':''}${total} ${total===1?'pedido na loja':'pedidos na loja'}`}
const paymentLabel=(value?:string|null)=>( {PIX:'Pix',DINHEIRO:'Dinheiro',CARTAO_CREDITO:'Cartão de crédito',CARTAO_DEBITO:'Cartão de débito'} as Record<string,string>)[value||'']||'Não informada'
const orderStatusLabel=(status:string,tipoEntrega?:string)=>status==='ENTREGUE'&&tipoEntrega==='RETIRADA'?'Retirado':({PENDENTE:'Pendente',APROVADO:'Aprovado',RECUSADO:'Recusado',PREPARO:'Em preparo',PRONTO:'Pronto',SAIU_ENTREGA:'Saiu para entrega',ENTREGUE:'Entregue',CANCELADO:'Cancelado'} as Record<string,string>)[status]||status
const nextOrderStep=({status,tipo_entrega}:Order):{status:NextOrderStatus;label:string}|null=>tipo_entrega==='RETIRADA'&&['PRONTO','SAIU_ENTREGA'].includes(status)?{status:'ENTREGUE',label:'Confirmar retirada'}:({PENDENTE:{status:'APROVADO',label:'Aprovar pedido'},APROVADO:{status:'PREPARO',label:'Iniciar preparo'},PREPARO:{status:'PRONTO',label:'Marcar como pronto'},PRONTO:{status:'SAIU_ENTREGA',label:'Saiu para entrega'},SAIU_ENTREGA:{status:'ENTREGUE',label:'Confirmar entrega'}} as Record<string,{status:NextOrderStatus;label:string}>)[status]||null
const safeSocialLink=(value:string|undefined)=>{if(!value)return '';try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:''}catch{return ''}}
async function json(url:string,options?:RequestInit){const response=await fetch(url,{credentials:'include',...options});const data=await response.json();if(!response.ok)throw new Error(data.mensagem||'Não foi possível concluir a operação.');return data}

type ConfirmCredential=(message:string)=>Promise<string|null>
export async function clearAppWebHistory(companyId:string,confirmCredential:ConfirmCredential):Promise<string|null>{
  const credencial=await confirmCredential('Excluir definitivamente todos os pedidos do App Web da loja selecionada, inclusive os pedidos em andamento? O acompanhamento dos clientes deixará de funcionar.')
  if(credencial===null)return null
  const data=await json(`${api}/app-web/admin/${encodeURIComponent(companyId)}/pedidos`,{
    method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({credencial}),
  })
  return data.mensagem
}

function MapaEntrega({companyId,orderId,token}:{companyId:string;orderId:string|number;token?:string}) {
  const [location,setLocation]=useState<{latitude:number;longitude:number;atualizado_em:string}|null>(null),[error,setError]=useState('')
  useEffect(()=>{let active=true;setLocation(null);const endpoint=token?`${api}/app-web/publico/${encodeURIComponent(companyId)}/pedidos/${encodeURIComponent(orderId)}/localizacao`:`${api}/app-web/admin/${encodeURIComponent(companyId)}/pedidos/${encodeURIComponent(orderId)}/localizacao`;const load=async()=>{try{const response=await fetch(endpoint,{credentials:token?'omit':'include',headers:token?{'X-Acompanhamento':token}:{},cache:'no-store'});if(!response.ok)throw new Error('Localização temporariamente indisponível.');const data=await response.json();if(active){setLocation(data.localizacao);setError('')}}catch{if(active)setError('Localização temporariamente indisponível.')}};void load();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void load()},10000);return()=>{active=false;window.clearInterval(timer)}},[companyId,orderId,token])
  if(error)return <p role="status">{error}</p>;if(!location)return <p role="status">Aguardando a localização do entregador. O mapa aparecerá quando ele permitir o acesso ao GPS e compartilhar sua posição.</p>
  const lat=Number(location.latitude),lon=Number(location.longitude);if(!Number.isFinite(lat)||!Number.isFinite(lon))return null
  const bbox=[lon-.005,lat-.005,lon+.005,lat+.005].join(','),src=`https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat}%2C${lon}`
  return <div className="delivery-tracking-map"><strong>Localização do entregador</strong><iframe title="Mapa da localização do entregador" src={src} loading="lazy" referrerPolicy="no-referrer"/><small>Última atualização: {new Date(location.atualizado_em).toLocaleString('pt-BR')}. A posição pode estar desatualizada.</small></div>
}

function StoreItemIcon({type}:{type:Item['tipo']}) {
  return <svg className="store-item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type==='produto'
      ? <><path d="m3 7 9-4 9 4v10l-9 4-9-4V7Z"/><path d="m3 7 9 4 9-4M12 11v10M7.5 5l9 4"/></>
      : <><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.1 8.1 20 20M8.1 15.9 20 4"/></>}
  </svg>
}

function StorePromotionDialog({promotions,onClose,onView}:{promotions:Promocao[];onClose:()=>void;onView:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  },[])
  return <dialog ref={dialog} className="store-info-dialog store-promotion-dialog"
    aria-labelledby="store-promotion-title" onClose={onClose}>
    <header>
      <h2 id="store-promotion-title">{promotions.length===1?'Promoção da loja':'Promoções da loja'}</h2>
      <button type="button" aria-label="Fechar promoções" onClick={()=>dialog.current?.close()}>×</button>
    </header>
    <div className="store-info-body">
      <ul>
        {promotions.map(promotion=><li key={promotion.id}>
          <div>
            <strong>{promotion.nome}</strong>
            <small>{promotion.codigo?<>Cupom <b>{promotion.codigo}</b></>:'Desconto automático'}</small>
          </div>
          <b className="store-promotion-offer">{Number(promotion.percentual).toLocaleString('pt-BR')}% de desconto</b>
        </li>)}
      </ul>
      <button type="button" className="web-primary" onClick={()=>{
        dialog.current?.close()
        onView()
      }}>Ver promoções</button>
    </div>
  </dialog>
}

function StoreContactDialog({config,onClose}:{config:Pick<Config,'titulo'|'horarios_semanais'|'horario'|'endereco'|'whatsapp'|'instagram'|'facebook'|'formas_pagamento'>;onClose:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal()},[])
  const hasHours=config.horarios_semanais?.length===7||Boolean(config.horario)
  const hasContact=hasHours||config.endereco||config.whatsapp||safeSocialLink(config.instagram)||safeSocialLink(config.facebook)
  return <dialog ref={dialog} className="store-info-dialog" aria-labelledby="store-info-title" onClose={onClose}>
    <header><div><h2 id="store-info-title">Informações da loja</h2><p>{config.titulo}</p></div><button type="button" aria-label="Fechar informações" onClick={()=>dialog.current?.close()}>×</button></header>
    <div className="store-info-body">
      <section className="store-accepted-payments">
        <h3>Formas de pagamento aceitas</h3>
        {(config.formas_pagamento??defaultStorePayments).length
          ? <ul>{acceptedPayments.filter(([value])=>(config.formas_pagamento??defaultStorePayments).includes(value))
            .map(([value,label])=><li key={value}>{label}</li>)}</ul>
          : <p>Nenhuma forma de pagamento disponível no momento.</p>}
      </section>
      {!hasContact&&<p className="store-info-empty">A loja ainda não cadastrou informações de contato.</p>}
      {hasHours&&<section><h3>Horários de atendimento</h3>{config.horarios_semanais?.length===7?<dl>{config.horarios_semanais.map(horario=><div key={horario.dia}><dt>{diasSemana.find(dia=>dia.id===horario.dia)?.nome}</dt><dd>{horario.aberto?`${horario.inicio} às ${horario.fim}`:'Fechado'}</dd></div>)}</dl>:<p>{config.horario}</p>}</section>}
      {config.endereco&&<section><h3>Endereço</h3><p>{config.endereco}</p></section>}
      {config.whatsapp&&<section><h3>WhatsApp</h3><a href={'https://wa.me/'+(config.whatsapp.length<=11?'55':'')+config.whatsapp} target="_blank" rel="noopener noreferrer">{config.whatsapp}</a></section>}
      {(safeSocialLink(config.instagram)||safeSocialLink(config.facebook))&&<section><h3>Redes sociais</h3><div className="store-info-social">{safeSocialLink(config.instagram)&&<a href={safeSocialLink(config.instagram)} target="_blank" rel="noopener noreferrer">Instagram ↗</a>}{safeSocialLink(config.facebook)&&<a href={safeSocialLink(config.facebook)} target="_blank" rel="noopener noreferrer">Facebook ↗</a>}</div></section>}
    </div>
  </dialog>
}

function StoreCustomerDialog({companyId,orders,phone,name,onSaveProfile,onClose,onViewOrders}:{companyId:string;orders:TrackedOrder[];phone:string;name:string;onSaveProfile:(nome:string,telefone:string)=>boolean;onClose:()=>void;onViewOrders:(telefone:string)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null)
  const [cliente,setCliente]=useState<ClienteVitrine|null>(null),[loading,setLoading]=useState(orders.length>0),[error,setError]=useState(''),[editing,setEditing]=useState(!name&&(!phone||!orders.length)),[phoneInput,setPhoneInput]=useState(phone),[nameInput,setNameInput]=useState(name)
  useEffect(()=>{const element=dialog.current;if(element&&!element.open)element.showModal()},[])
  useEffect(()=>{let active=true
    const load=async()=>{if(!orders.length){setCliente(null);setLoading(false);return}setLoading(true);setError('');let indisponivel=false
      for(const pedido of orders){try{const response=await fetch(`${api}/app-web/publico/${encodeURIComponent(companyId)}/pedidos/${encodeURIComponent(pedido.id)}`,{headers:{'X-Acompanhamento':pedido.token},cache:'no-store',credentials:'omit'});if(response.status===404)continue;if(!response.ok){indisponivel=true;continue}const data=await response.json();if(data.pedido&&typeof data.pedido.cliente_nome==='string'&&typeof data.pedido.telefone==='string'&&data.pedido.total_pedidos_cliente!=null){if(phone&&normalizarTelefone(data.pedido.telefone)!==normalizarTelefone(phone))continue;if(active)setCliente(data.pedido);if(active)setLoading(false);return}indisponivel=true}catch{indisponivel=true}}
      if(active){setCliente(null);setError(indisponivel?'Não foi possível consultar seus pedidos agora. Tente novamente.':'');setLoading(false)}}
    void load();return()=>{active=false}
  },[companyId,orders,phone])
  const total=Number(cliente?.total_pedidos_cliente)||0,activePhone=phone||cliente?.telefone||''
  const enter=(event:React.FormEvent<HTMLFormElement>)=>{event.preventDefault();const value=phoneInput.trim(),nome=nameInput.trim(),digits=normalizarTelefone(value);if(!nome){setError('Informe seu nome.');return}if(digits.length<8||digits.length>15){setError('Informe um telefone válido com DDD.');return}if(!onSaveProfile(nome,value)){setError('Não foi possível salvar seus dados neste navegador.');return}setCliente(null);setError('');setEditing(false)}
  return <dialog ref={dialog} className="store-info-dialog store-customer-dialog" aria-labelledby="store-customer-title" onClose={onClose}><header><div><h2 id="store-customer-title">{editing?'Acessar com telefone':'Meus dados'}</h2><p>Pedidos disponíveis neste navegador.</p></div><button type="button" aria-label="Fechar dados do cliente" onClick={()=>dialog.current?.close()}>×</button></header><div className="store-info-body">{editing?<form className="store-customer-login" onSubmit={enter}><label>Nome<input autoFocus type="text" autoComplete="name" required maxLength={120} value={nameInput} onChange={event=>setNameInput(event.target.value)} placeholder="Seu nome"/></label><label>Telefone com DDD<input type="tel" inputMode="tel" autoComplete="tel" required maxLength={30} value={phoneInput} onChange={event=>setPhoneInput(event.target.value)} placeholder="(00) 00000-0000"/></label>{error&&<p className="store-customer-error" role="alert">{error}</p>}<small>O acesso e os pedidos ficam disponíveis apenas neste navegador.</small><button type="submit" className="store-customer-orders">Acessar</button></form>:loading?<p className="store-info-empty" role="status">Carregando seus dados...</p>:<>{(cliente||name)&&<section><h3>Nome</h3><p>{cliente?.cliente_nome||name}</p></section>}{activePhone&&<section><h3>Telefone</h3><p>{activePhone}</p></section>}{cliente&&<section><h3>Pedidos nesta loja</h3><p>{total} {total===1?'pedido':'pedidos'}</p></section>}{!cliente&&<p className="store-info-empty">{error||'Não há pedidos desse telefone salvos neste navegador.'}</p>}<small className="store-customer-note">A consulta de pedidos depende das chaves salvas neste navegador.</small>{activePhone&&<button type="button" className="store-customer-orders" onClick={()=>onViewOrders(activePhone)}>Ver meus pedidos</button>}<button type="button" className="store-customer-change" onClick={()=>{setPhoneInput(activePhone);setNameInput(cliente?.cliente_nome||name);setError('');setEditing(true)}}>Usar outro telefone</button></>}</div></dialog>
}

const defaultReceipt = {
  paper:80, top:4, bottom:4, left:4, right:4,
  font:100, width:100, spacing:130, blankLines:0, bold:false,
}
type ReceiptSettings = typeof defaultReceipt
const receiptFields = [
  ['top','Margem superior (mm)',0,20],['bottom','Margem inferior (mm)',0,20],
  ['left','Margem esquerda (mm)',0,20],['right','Margem direita (mm)',0,20],
  ['font','Tamanho da letra (%)',70,160],['width','Largura do conteúdo (%)',50,100],
  ['spacing','Espaço entre linhas (%)',100,200],['blankLines','Linhas em branco no fim',0,15],
] as const
const receiptKey = (companyId:string) => `nexelo-impressao-pedido-${companyId}`
function readReceiptSettings(companyId:string):ReceiptSettings {
  try {
    const saved=JSON.parse(localStorage.getItem(receiptKey(companyId))||'{}')
    if(!saved||typeof saved!=='object')return defaultReceipt
    const result={...defaultReceipt,paper:saved.paper===58?58:80,bold:saved.bold===true}
    for(const [key,,min,max] of receiptFields){
      const value=saved[key]
      if(Number.isInteger(value)&&value>=min&&value<=max)result[key]=value
    }
    return result
  } catch { return defaultReceipt }
}

function OrderPrinterSettings({companyId}:{companyId:string}) {
  const [settings,setSettings]=useState(()=>readReceiptSettings(companyId))
  const [message,setMessage]=useState('')
  const form=useRef<HTMLFormElement>(null)
  const save=(event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault()
    try {
      localStorage.setItem(receiptKey(companyId),JSON.stringify(settings))
      setMessage('Configuração de impressão salva neste navegador.')
    } catch { setMessage('Não foi possível salvar a configuração neste navegador.') }
  }
  const testPrint=()=>{
    if(!form.current?.reportValidity())return
    const sample:Order={
      id:'TESTE',cliente_nome:'Cliente de exemplo',telefone:'',observacao:'Impressão de teste.',
      itens:[{nome:'Item de exemplo',quantidade:2,valor:7.5,preco_original:8}],
      total:15,status:'PENDENTE',criado_em:new Date().toISOString(),tipo_entrega:'RETIRADA',forma_pagamento:'DINHEIRO',
    }
    if(!printOrderReceipt(sample,companyId,settings))setMessage('Permita janelas pop-up para abrir o teste de impressão.')
  }
  return <details className="web-printer-settings">
    <summary>Configurar impressora</summary>
    <form ref={form} onSubmit={save}>
      <p>Os ajustes ficam neste navegador. Escolha a impressora e o tamanho correspondente do papel na janela de impressão.</p>
      <div className="web-printer-fields">
        <label>Papel térmico<select value={settings.paper} onChange={event=>setSettings({...settings,paper:Number(event.target.value)})}>
          <option value={58}>58 mm</option><option value={80}>80 mm</option>
        </select></label>
        {receiptFields.map(([key,label,min,max])=><label key={key}>{label}
          <input required type="number" inputMode="numeric" min={min} max={max} step={1}
            value={Number.isFinite(settings[key])?settings[key]:''}
            onChange={event=>setSettings({...settings,[key]:event.target.valueAsNumber})}/>
        </label>)}
      </div>
      <label className="web-printer-bold"><input type="checkbox" checked={settings.bold} onChange={event=>setSettings({...settings,bold:event.target.checked})}/> Texto em negrito</label>
      <div className="web-printer-actions">
        <button type="submit" className="web-primary">Salvar ajustes</button>
        <button type="button" className="web-order-save" onClick={testPrint}>Testar impressão</button>
        <button type="button" className="web-order-save" onClick={()=>{setSettings({...defaultReceipt});setMessage('Ajustes padrão restaurados no formulário.')}}>Restaurar padrão</button>
      </div>
      {message&&<p className="web-message" role="status">{message}</p>}
    </form>
  </details>
}

function printOrderReceipt(order:Order,companyId:string,settings=readReceiptSettings(companyId)):boolean {
  const popup=window.open('','_blank','width=420,height=700')
  if(!popup)return false
  const doc=popup.document
  doc.title=`Pedido #${order.id}`
  doc.documentElement.lang='pt-BR'
  const style=doc.createElement('style')
  style.textContent=`
    @page{margin:${settings.top}mm ${settings.right}mm ${settings.bottom}mm ${settings.left}mm}
    body{font:${settings.bold?700:400} ${12*settings.font/100}px/${settings.spacing/100} Arial,sans-serif;
      color:#111;margin:0 auto;width:${(settings.paper-settings.left-settings.right)*settings.width/100}mm;max-width:100%;overflow-wrap:anywhere}
    h1,h2,p{margin:0}
    .receipt-header{text-align:center;border-bottom:2px solid #111;padding:0 0 8px}
    .receipt-header h1{font-size:1.45em;line-height:1.15}
    .receipt-kind,.section-title{font-size:.84em;text-transform:uppercase;letter-spacing:.05em;font-weight:700}
    .receipt-kind{margin-top:4px}
    .order-number{font-size:1.4em;line-height:1.2;font-weight:700;margin:5px 0 2px}
    .receipt-section{padding:8px 0;border-bottom:1px solid #111}
    .section-title{margin-bottom:4px}
    .receipt-row,.item-heading{display:flex;justify-content:space-between;align-items:baseline;gap:7px;padding:2px 0}
    .receipt-row span:first-child{flex:0 0 auto}
    .receipt-row strong{text-align:right;min-width:0}
    .item-heading strong:last-child{flex:none;white-space:nowrap}
    .item{padding:5px 0;break-inside:avoid}
    .item+.item{border-top:1px dashed #777}
    .item-meta,.subtle{font-size:.9em}
    .note{white-space:pre-wrap;margin-top:2px}
    .total{margin-top:5px;padding-top:5px;border-top:2px solid #111;font-size:1.22em;font-weight:700}
`
  doc.head.append(style)
  const add=(parent:HTMLElement,tag:string,text='',className='')=>{
    const element=doc.createElement(tag)
    element.textContent=text
    if(className)element.className=className
    parent.append(element)
    return element
  }
  const section=(title:string)=>{
    const block=add(doc.body,'section','','receipt-section')
    add(block,'h2',title,'section-title')
    return block
  }
  const row=(parent:HTMLElement,label:string,value:string,extraClass='')=>{
    const detail=add(parent,'div','',`receipt-row ${extraClass}`)
    add(detail,'span',label)
    add(detail,'strong',value)
  }

  const header=add(doc.body,'header','','receipt-header')
  add(header,'h1','Nexelo')
  add(header,'p','Comprovante de pedido','receipt-kind')
  add(header,'p',`Pedido #${order.id}`,'order-number')
  add(header,'p',formatOrderDate(order.criado_em),'subtle')

  const delivery=section('Cliente e recebimento')
  row(delivery,'Cliente',order.cliente_nome)
  if(order.telefone)row(delivery,'Telefone',order.telefone)
  row(delivery,'Situação',orderStatusLabel(order.status,order.tipo_entrega))
  row(delivery,'Recebimento',order.tipo_entrega==='ENTREGA'?'Entrega':'Retirada na loja')
  if(order.tipo_entrega==='ENTREGA'){
    if(order.endereco_entrega)row(delivery,'Endereço',order.endereco_entrega)
    if(order.bairro_entrega)row(delivery,'Bairro',order.bairro_entrega)
    if(order.entregador_nome)row(delivery,'Entregador',order.entregador_nome)
  }
  if(order.agendado_para)row(delivery,'Agendado',formatOrderDate(order.agendado_para))

  const quantity=order.itens.reduce((sum,item)=>sum+Number(item.quantidade),0)
  const items=section(`Itens do pedido · ${quantity}`)
  for(const item of order.itens){
    const block=add(items,'div','','item')
    const title=add(block,'div','','item-heading')
    add(title,'strong',`${item.quantidade} × ${item.nome}`)
    add(title,'strong',money(item.valor*item.quantidade))
    const details=[`${money(item.valor)} por unidade`]
    const discount=lineDiscount(item)
    if(discount)details.push(`Desconto de ${money(discount)} no item`)
    add(block,'p',details.join(' · '),'item-meta')
    if(item.observacao)add(block,'p',`Observação do item · ${item.observacao}`,'note item-meta')
  }

  const totals=section('Resumo')
  const discount=orderDiscount(order)
  const itemSubtotal=order.itens.reduce((sum,item)=>sum+Math.round(Number(item.valor)*100)*item.quantidade,0)/100
  row(totals,'Subtotal dos itens',money(itemSubtotal+(discount??0)))
  if(discount)row(totals,'Desconto',`− ${money(discount)}`)
  if(order.tipo_entrega==='ENTREGA')row(totals,'Taxa de entrega',money(order.taxa_entrega||0))
  row(totals,'Total a pagar',money(order.total),'total')

  const payment=section('Pagamento')
  row(payment,'Forma',paymentLabel(order.forma_pagamento))
  if(order.forma_pagamento==='PIX'&&order.pix_informado_pago)row(payment,'Pix','Pagamento informado pelo cliente')
  if(order.forma_pagamento==='DINHEIRO'&&order.troco_para!=null){
    row(payment,'Troco para',money(order.troco_para))
    row(payment,'Troco a devolver',money(Math.max(0,Math.round((Number(order.troco_para)-Number(order.total))*100)/100)))
  }
  if(order.observacao?.trim())add(section('Observações'),'p',order.observacao,'note')
  for(let index=0;index<settings.blankLines;index++)add(doc.body,'p','\u00a0')
  popup.focus()
  popup.print()
  return true
}

export function AppWebAdmin({companyId,companyName}:{companyId:string;companyName:string}){
  const [config,setConfig]=useState<Config>(()=>initial(companyName)),[message,setMessage]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false)
  const [section,setSection]=useState<'vitrine'|'contato'|'pedidos'>('vitrine')
  const [savedStore,setSavedStore]=useState<Pick<Config,'ativo'|'horarios_semanais'>|null>(null)
  const [storeClock,setStoreClock]=useState(()=>new Date())
  const savedActive=savedStore?.ativo??null
  const storeOpen=savedActive&&horarioAceito(savedStore?.horarios_semanais,dataHoraLoja(storeClock))
  useEffect(()=>{
    const refresh=()=>setStoreClock(new Date())
    const timer=window.setInterval(refresh,15000)
    window.addEventListener('focus',refresh)
    return()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[])
  const [image,setImage]=useState<string|null>(null),[originalImage,setOriginalImage]=useState<string|null>(null),[imageLoading,setImageLoading]=useState(true),[imageSaving,setImageSaving]=useState(false),[imageError,setImageError]=useState('')
  const [imageX,setImageX]=useState(50),[imageY,setImageY]=useState(50),[savedX,setSavedX]=useState(50),[savedY,setSavedY]=useState(50),[imageZoom,setImageZoom]=useState(100),[savedZoom,setSavedZoom]=useState(100)
  const [imageEditor,setImageEditor]=useState<{image:string|null;x:number;y:number;zoom:number}|null>(null)
  const [autoReceive,setAutoReceive]=useState(false),[autoStarting,setAutoStarting]=useState(false),[autoMessage,setAutoMessage]=useState(''),[recentOrders,setRecentOrders]=useState<Order[]>([])
  const seenOrders=useRef(new Map<string,string>()),autoGeneration=useRef(0)
  const player=useRef<HTMLAudioElement|null>(null)
  const sounds=useRef<string[]>([])
  const playNext=()=>{
    const src=sounds.current.shift()
    if(!src)return
    const audio=player.current??new Audio()
    player.current=audio
    audio.src=src
    audio.onended=playNext
    void audio.play().catch(()=>{sounds.current=[];setAutoMessage('Não foi possível reproduzir o aviso. Verifique o som e as permissões do navegador.')})
  }
  const soundOrder=(kind:'novo'|'cancelado')=>{
    sounds.current.push(import.meta.env.BASE_URL+'pedido-'+kind+'.wav')
    if(!player.current||player.current.paused)playNext()
  }
  useEffect(()=>()=>{sounds.current=[];player.current?.pause()},[companyId])
  const activateAutomatic=async()=>{if(autoStarting)return;setAutoStarting(true);setAutoMessage('');const generation=++autoGeneration.current
    soundOrder('novo')
    try{
      const data=await json(`${api}/app-web/admin/${encodeURIComponent(companyId)}/pedidos`)
      if(generation!==autoGeneration.current)return
      if(!Array.isArray(data.pedidos))throw new Error('Não foi possível consultar os pedidos.')
      seenOrders.current=new Map(data.pedidos.map((order:Order)=>[String(order.id),order.status]))
      setRecentOrders([]);setAutoReceive(true)
      setAutoMessage('Recebimento automático ativado.')
    }catch(error){if(generation===autoGeneration.current)setAutoMessage(error instanceof Error?error.message:'Não foi possível ativar o recebimento.')}
    finally{if(generation===autoGeneration.current)setAutoStarting(false)}
  }
  const deactivateAutomatic=()=>{autoGeneration.current++;setAutoReceive(false);setAutoStarting(false);setAutoMessage('Recebimento automático desativado.')}
  useEffect(()=>{if(!autoReceive)return;let active=true,requesting=false
    const poll=async()=>{if(requesting)return;requesting=true;try{const data=await json(`${api}/app-web/admin/${encodeURIComponent(companyId)}/pedidos`);if(!active)return;if(!Array.isArray(data.pedidos))throw new Error('Resposta de pedidos inválida.')
      const orders=data.pedidos as Order[]
      const fresh=orders.filter(order=>order.status!=='CANCELADO'&&!seenOrders.current.has(String(order.id))).reverse()
      const cancelled=orders.some(order=>order.status==='CANCELADO'&&seenOrders.current.get(String(order.id))!=='CANCELADO')
      for(const order of orders)seenOrders.current.set(String(order.id),order.status)
      if(cancelled){soundOrder('cancelado');setAutoMessage('Pedido cancelado.')}

      if(fresh.length){setRecentOrders(current=>[...fresh.slice().reverse(),...current].slice(0,20));soundOrder('novo');let blocked=false;fresh.forEach(order=>{if(!printOrderReceipt(order,companyId))blocked=true});setAutoMessage(blocked?'Novo pedido recebido. A impressão automática foi bloqueada; use “Imprimir” abaixo.':'Novo pedido recebido. Impressão solicitada ao navegador.')}
    }catch{if(active)setAutoMessage('Falha ao consultar pedidos. A tentativa será repetida automaticamente.')}finally{requesting=false}}
    const timer=window.setInterval(()=>void poll(),5000);return()=>{active=false;window.clearInterval(timer)}
  },[autoReceive,companyId])
  useEffect(()=>()=>{autoGeneration.current++},[])
  useEffect(()=>{autoGeneration.current++;setAutoReceive(false);setAutoStarting(false);setAutoMessage('');setRecentOrders([])},[companyId])
  useEffect(()=>{let active=true;setLoading(true);setSavedStore(null);json(`${api}/app-web/admin/${encodeURIComponent(companyId)}`).then(data=>{if(active){setConfig({...initial(companyName),...(data.config||{})});setSavedStore(data.config??{ativo:false,horarios_semanais:[]});setMessage('')}}).catch(error=>{if(active)setMessage(error.message)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[companyId,companyName])
  useEffect(()=>{let active=true;setImageLoading(true);setImage(null);setOriginalImage(null);setImageX(50);setImageY(50);setSavedX(50);setSavedY(50);setImageZoom(100);setSavedZoom(100);setImageError('');json(`${api}/app-web/admin/${encodeURIComponent(companyId)}/imagem`).then(data=>{if(active){setImage(data.imagem||null);setOriginalImage(data.imagem||null);setImageX(data.posicao_x??50);setImageY(data.posicao_y??50);setSavedX(data.posicao_x??50);setSavedY(data.posicao_y??50);setImageZoom(data.zoom??100);setSavedZoom(data.zoom??100)}}).catch(error=>{if(active)setImageError(error instanceof Error?error.message:'Não foi possível carregar a imagem.')}).finally(()=>{if(active)setImageLoading(false)});return()=>{active=false}},[companyId])
  const chooseImage=(event:React.ChangeEvent<HTMLInputElement>)=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)||file.size>5*1024*1024){setImageError('Selecione uma imagem PNG, JPEG, WEBP ou GIF de até 5 MB.');return}setImageError('');const previous={image,x:imageX,y:imageY,zoom:imageZoom};const reader=new FileReader();reader.onload=()=>{setImageEditor(previous);setImage(String(reader.result));setImageX(50);setImageY(50);setImageZoom(100)};reader.onerror=()=>setImageError('Não foi possível ler a imagem.');reader.readAsDataURL(file)}
  const cancelImageEditor=()=>{if(!imageEditor)return;setImage(imageEditor.image);setImageX(imageEditor.x);setImageY(imageEditor.y);setImageZoom(imageEditor.zoom);setImageEditor(null)}
  const saveImage=async(remove=false)=>{if(!remove&&!image)return;setImageSaving(true);setImageError('');try{const data=await json(`${api}/app-web/admin/${encodeURIComponent(companyId)}/imagem`,remove?{method:'DELETE'}:{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({imagem:image,posicao_x:imageX,posicao_y:imageY,zoom:imageZoom})});const saved=remove?null:data.imagem;setImage(saved);setOriginalImage(saved);setSavedX(remove?50:imageX);setSavedY(remove?50:imageY);setSavedZoom(remove?100:imageZoom);if(remove){setImageX(50);setImageY(50);setImageZoom(100)}setMessage(remove?'Imagem da vitrine removida.':'Imagem da vitrine atualizada.')}catch(error){setImageError(error instanceof Error?error.message:'Não foi possível salvar a imagem.')}finally{setImageSaving(false)}}
  const save=async()=>{setSaving(true);try{const data=await json(`${api}/app-web/admin/${encodeURIComponent(companyId)}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(config)});setConfig(data.config);setSavedStore(data.config);setMessage('Vitrine salva com sucesso.')}catch(error){setMessage(error instanceof Error?error.message:'Erro ao salvar.')}finally{setSaving(false)}}
  const saveAutoApproval=async()=>{setSaving(true);try{const data=await json(`${api}/app-web/admin/${encodeURIComponent(companyId)}/aprovacao-automatica`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({ativo:config.aprovar_pedidos_automaticamente})});setConfig(current=>({...current,aprovar_pedidos_automaticamente:data.ativo}));setMessage(data.ativo?'Aprovação automática ativada.':'Aprovação automática desativada.')}catch(error){setMessage(error instanceof Error?error.message:'Não foi possível salvar a opção.')}finally{setSaving(false)}}
  const saveDailyOrders=async()=>{
    setSaving(true)
    try{
      const data=await json(`${api}/app-web/admin/${encodeURIComponent(companyId)}/pedidos-do-dia`,{
        method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({ativo:config.pedidos_somente_hoje}),
      })
      setConfig(current=>({...current,pedidos_somente_hoje:data.ativo}))
      setMessage(data.ativo?'A tela Pedidos passará a mostrar apenas os pedidos do dia.':'A tela Pedidos voltará a mostrar todos os pedidos.')
    }catch(error){setMessage(error instanceof Error?error.message:'Não foi possível salvar a opção.')}
    finally{setSaving(false)}
  }
  const link=`${window.location.origin}/app-web/${companyId}`
  return <>
    <PageHeading title="App Web" description="Configure a vitrine que seus clientes acessam pela internet."
      actions={<a className="heading-button heading-primary" href={link} target="_blank" rel="noreferrer">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M19 13v6H5V5h6"/></svg>
        Abrir vitrine
      </a>}/>
    <div className="web-admin">
    <section className="web-admin-hero" aria-label="Status da vitrine">
      <div className="web-overview">
        <div className="web-overview-main">
          <div className="web-overview-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 10v10h16V10M3 10l2-6h14l2 6M3 10h18M9 20v-6h6v6"/></svg>
          </div>
          <div><small>Nome da vitrine</small><strong>{loading||savedActive===null?companyName:config.titulo.trim()||companyName}</strong></div>
        </div>
        {!loading&&<div className="web-overview-badges"><span className={'web-overview-status '+(savedActive?'online':'offline')}>
          <i aria-hidden="true"/>{savedActive===null?'Status indisponível':savedActive?'Vitrine ativa':'Vitrine desativada'}
        </span>{savedStore&&<span className={'web-overview-status '+(storeOpen?'online':'offline')}><i aria-hidden="true"/>{storeOpen?'Loja aberta':'Loja fechada'}</span>}</div>}
      </div>
    </section>
    {!loading&&<><nav className="web-settings-nav" aria-label="Seções do App Web">
      {([
        ['vitrine','Vitrine','Identidade e imagem','M4 10h16v10H4zM3 10l2-6h14l2 6M9 20v-6h6v6'],
        ['contato','Contato','Redes e atendimento','M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8l-5 3v-3H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 10h10m-10 3h7'],
        ['pedidos','Pedidos','Som e impressão','M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6m-6 4h4'],
      ] as const).map(([id,title,description,icon])=><button type="button" key={id}
        className={section===id?'active':''} aria-current={section===id?'page':undefined} onClick={()=>setSection(id)}>
        <span className="web-settings-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon}/></svg></span>
        <span className="web-settings-text"><strong>{title}</strong><small>{description}</small></span>
      </button>)}
    </nav></>}{message&&<p className="web-message" role="status">{message}</p>}{loading?<p>Carregando App Web...</p>:<div className="web-admin-grid"><section className="web-panel web-identity-panel" hidden={section!=='vitrine'}>
      <div className="web-vitrine-card-head">
        <span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10h16v10H4zM3 10l2-6h14l2 6M9 20v-6h6v6"/></svg></span>
        <div><h2>Identidade da vitrine</h2><p>Nome, apresentação e cor exibidos na loja.</p></div>
      </div>
      <label>Nome da loja<input value={config.titulo} maxLength={120} onChange={event=>setConfig({...config,titulo:event.target.value})}/></label>
      <label>Mensagem de apresentação<textarea maxLength={1000} value={config.descricao} onChange={event=>setConfig({...config,descricao:event.target.value})}/></label>
      <div className="web-vitrine-controls">
        <label className="web-vitrine-color">Cor de destaque
          <span><input type="color" value={config.cor} onChange={event=>setConfig({...config,cor:event.target.value})}/><code>{config.cor.toUpperCase()}</code></span>
        </label>
        <label className="web-vitrine-availability">
          <span>Vitrine disponível para clientes</span>
          <input type="checkbox" role="switch" checked={config.ativo} onChange={event=>setConfig({...config,ativo:event.target.checked})}/>
        </label>
      </div>
      <label>Link da vitrine<input value={link} readOnly onFocus={event=>event.currentTarget.select()}/></label>
      <div className="web-vitrine-footer"><button type="button" className="web-primary" onClick={()=>void save()} disabled={saving}>{saving?'Salvando...':'Salvar alterações'}</button></div>
    </section>
    <section className="web-panel web-image-panel" hidden={section!=='vitrine'}>
      <div className="web-vitrine-card-head">
        <span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.4"/><path d="m4 17 4-4 3 3 4-5 5 6"/></svg></span>
        <div><h2>Imagem da vitrine</h2><p>Imagem exibida ao lado do nome da loja.</p></div>
      </div>
      <div className="web-image-editor">
        <div className="web-image-preview">{image?<img src={image} alt="Prévia da imagem da vitrine"
          style={{objectPosition:`${imageX}% ${imageY}%`,transform:`scale(${imageZoom/100})`,transformOrigin:`${imageX}% ${imageY}%`}}/>:<span>Sem imagem própria</span>}</div>
        <div className="web-image-controls">
          <label className="web-image-upload">Escolher imagem<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={chooseImage} disabled={imageLoading||imageSaving}/></label>
          {image&&<button type="button" className="web-image-adjust" onClick={()=>setImageEditor({image,x:imageX,y:imageY,zoom:imageZoom})}>Ajustar enquadramento</button>}
          <small>PNG, JPEG, WEBP ou GIF de até 5 MB. Formato quadrado recomendado.</small>
        </div>
      </div>
      {imageError&&<p className="web-image-error" role="alert">{imageError}</p>}
      <small className="web-image-hint">Sem uma imagem própria, será usada a logo da empresa.</small>
      <div className="web-image-actions web-vitrine-footer">
        <button type="button" className="web-primary" onClick={()=>void saveImage()} disabled={imageLoading||imageSaving||!image||(image===originalImage&&imageX===savedX&&imageY===savedY&&imageZoom===savedZoom)}>{imageSaving?'Salvando...':'Salvar imagem'}</button>
        {originalImage&&<button type="button" onClick={()=>void saveImage(true)} disabled={imageSaving}>Remover imagem</button>}
      </div>
    </section><section className="web-panel web-contact-panel" hidden={section!=='contato'}><h2>Contato e atendimento</h2><p>Informações exibidas na vitrine para os clientes.</p><fieldset className="web-accepted-payments">
  <legend>Formas de pagamento aceitas</legend>
  <div>
    {acceptedPayments.map(([value,label])=>{
      const enabled=(config.formas_pagamento??defaultStorePayments).includes(value)
      return <button type="button" role="switch" aria-label={label} aria-checked={enabled} disabled={saving} key={value}
        onClick={()=>setConfig(current=>{
          const active=current.formas_pagamento??defaultStorePayments
          return {...current,formas_pagamento:active.includes(value)?active.filter(method=>method!==value):[...active,value]}
        })}>
        <span><strong>{label}</strong><small>{enabled?'Ativado':'Desativado'}</small></span>
        <i className="web-payment-switch" aria-hidden="true"/>
      </button>
    })}
  </div>
  <small>Use “Salvar informações” para aplicar as alterações na vitrine e no checkout.</small>
</fieldset><label>Instagram (link)<input type="url" maxLength={500} placeholder="https://instagram.com/sualoja" value={config.instagram} onChange={event=>setConfig({...config,instagram:event.target.value})}/></label><label>Facebook (link)<input type="url" maxLength={500} placeholder="https://facebook.com/sualoja" value={config.facebook} onChange={event=>setConfig({...config,facebook:event.target.value})}/></label><label>WhatsApp com DDD<input type="tel" maxLength={30} placeholder="(85) 99999-9999" value={config.whatsapp} onChange={event=>setConfig({...config,whatsapp:event.target.value})}/></label><fieldset className="weekly-hours"><legend>Horários de atendimento</legend><p>Defina os dias e horários de funcionamento da loja.</p>{!config.horarios_semanais?.length&&config.horario&&<p className="weekly-legacy">Horário atual: {config.horario}. Configure os dias abaixo para substituí-lo.</p>}<div className="weekly-hours-list">{(config.horarios_semanais?.length===7?config.horarios_semanais:horariosPadrao()).map((horario,index)=><div className="weekly-hours-row" key={horario.dia}><span className="weekly-day">{diasSemana.find(dia=>dia.id===horario.dia)?.nome}</span><label className="weekly-toggle"><input type="checkbox" checked={horario.aberto} onChange={event=>{const dias=config.horarios_semanais?.length===7?[...config.horarios_semanais]:horariosPadrao();dias[index]={...dias[index],aberto:event.target.checked};setConfig({...config,horarios_semanais:dias})}}/> {horario.aberto?'Aberto':'Fechado'}</label><label>Abre às<input type="time" aria-label={'Abertura: '+diasSemana[index].nome} disabled={!horario.aberto} value={horario.inicio} onChange={event=>{const dias=[...config.horarios_semanais];dias[index]={...dias[index],inicio:event.target.value};setConfig({...config,horarios_semanais:dias})}}/></label><label>Fecha às<input type="time" aria-label={'Fechamento: '+diasSemana[index].nome} disabled={!horario.aberto} value={horario.fim} onChange={event=>{const dias=[...config.horarios_semanais];dias[index]={...dias[index],fim:event.target.value};setConfig({...config,horarios_semanais:dias})}}/></label></div>)}</div><small>O fechamento deve ser no mesmo dia e após a abertura.</small></fieldset><label>Endereço<textarea maxLength={1000} placeholder="Rua, número, bairro e cidade" value={config.endereco} onChange={event=>setConfig({...config,endereco:event.target.value})}/></label><button type="button" className="web-primary" onClick={()=>void save()} disabled={saving}>{saving?'Salvando...':'Salvar informações'}</button></section><section className="web-panel auto-orders" hidden={section!=='pedidos'}>
  <h2>Recebimento de pedidos</h2>
  <div className="web-order-settings">
    {([
      ['pedidos_somente_hoje','Zerar lista diariamente','Mostra os pedidos do dia no horário de Fortaleza. Os anteriores ficam no Histórico.','Salvar lista diária',saveDailyOrders],
      ['aprovar_pedidos_automaticamente','Aprovação automática','Aprova novos pedidos assim que chegam, inclusive os agendados.','Salvar aprovação',saveAutoApproval],
      ['aceita_entregas','Pedidos para entrega','Use Taxas de entrega para cadastrar os bairros e seus valores.','Salvar entregas',save],
      ['aceita_agendamento','Pedidos agendados','Permite escolher data e horário dentro do expediente da loja.','Salvar agendamento',save],
      ['aceita_troco','Solicitações de troco','Permite informar para quanto precisa de troco em pagamentos em dinheiro.','Salvar troco',save],
    ] as const).map(([id,title,description,action,onSave])=><section className="web-order-setting" key={id}>
      <label className="web-order-setting-toggle">
        <span>{title}</span>
        <input type="checkbox" role="switch" checked={Boolean(config[id])}
          onChange={event=>setConfig(current=>({...current,[id]:event.target.checked}))}/>
      </label>
      <p>{description}</p><div className="web-panel"><label>Tempo médio de preparo (minutos)<input type="number" min="1" max="1440" step="1" placeholder="Ex.: 30" value={config.preparo_minutos??''} onChange={event=>setConfig({...config,preparo_minutos:event.target.value===''?null:Number(event.target.value)})}/></label><button type="button" className="web-primary" disabled={saving} onClick={()=>void save()}>Salvar tempo de preparo</button></div>
      <button type="button" className="web-order-save" disabled={saving} onClick={()=>void onSave()}>{action}</button>
    </section>)}
  </div>
  <section className="web-order-voice">
    <div>
      <h3>Voz e impressão</h3>
      <p>Mantenha esta tela aberta para receber avisos e solicitar a impressão dos novos pedidos. O navegador pode pedir confirmação.</p>
    </div>
    {autoReceive
      ?<button type="button" className="auto-stop" onClick={deactivateAutomatic}>Desativar recebimento</button>
      :<button type="button" className="web-primary" disabled={autoStarting} onClick={()=>void activateAutomatic()}>{autoStarting?'Ativando...':'Ativar voz e impressão'}</button>}
  </section>
  <OrderPrinterSettings key={companyId} companyId={companyId}/>
  {autoMessage&&<p className="web-message" role="status">{autoMessage}</p>}
{recentOrders.length>0&&<div className="auto-recent"><strong>Pedidos recebidos nesta sessão</strong>{recentOrders.map(order=><div key={String(order.id)}><span>#{order.id} · {order.cliente_nome}{Boolean(orderDiscount(order))&&<> · Desconto {money(orderDiscount(order)??0)}</>}</span><button type="button" onClick={()=>{if(!printOrderReceipt(order,companyId))setAutoMessage('Permita pop-ups para imprimir o pedido.')}}>Imprimir</button></div>)}</div>}</section><section className="web-panel web-items-help" hidden={section!=='vitrine'}><h2>Itens da vitrine</h2><p>Cadastre os produtos da vitrine em App Web → Catálogo. Para publicar serviços, marque “Exibir no App Web” na edição do serviço.</p></section></div>}{imageEditor&&image&&<div className="modal-bg"><div className="modal web-image-modal" role="dialog" aria-modal="true" aria-labelledby="web-image-modal-title"><header><span><h2 id="web-image-modal-title">Ajustar imagem</h2><p>Posicione a imagem que será exibida na vitrine.</p></span><button type="button" aria-label="Fechar" onClick={cancelImageEditor}>×</button></header><div className="web-image-modal-body"><div className="web-image-modal-preview"><img src={image} alt="Prévia da imagem da vitrine" style={{objectPosition:`${imageX}% ${imageY}%`,transform:`scale(${imageZoom/100})`,transformOrigin:`${imageX}% ${imageY}%`}}/></div><div className="web-image-position"><label>Horizontal<input type="range" min="0" max="100" value={imageX} onChange={event=>setImageX(Number(event.target.value))}/></label><label>Vertical<input type="range" min="0" max="100" value={imageY} onChange={event=>setImageY(Number(event.target.value))}/></label><label>Zoom<input type="range" min="100" max="200" value={imageZoom} onChange={event=>setImageZoom(Number(event.target.value))}/></label><small>Amplie a imagem para ajustar o enquadramento.</small></div></div><footer><button type="button" onClick={cancelImageEditor}>Cancelar</button><button type="button" className="primary" onClick={()=>setImageEditor(null)}>Confirmar ajuste</button></footer></div></div>}</div></>
}

const orderStages = [
  {id:'preparo',label:'Preparando',filters:[['PENDENTE','Pendentes'],['APROVADO','Aprovados'],['PREPARO','Em preparo'],['PRONTO','Prontos']]},
  {id:'entrega',label:'Entregando',filters:[['SAIU_ENTREGA','Em rota'],['CHEGOU','Entregador chegou']]},
  {id:'cancelamentos',label:'Cancelamentos',filters:[['CANCELADO','Cancelados'],['RECUSADO','Recusados']]},
  {id:'pos-venda',label:'Pós-venda',filters:[['ENTREGUE','Entregues'],['RETIRADO','Retirados']]},
] as const

function orderQueueStatus(order:Order) {
  if(order.status==='SAIU_ENTREGA'&&order.chegada_em)return 'CHEGOU'
  if(order.status==='ENTREGUE'&&order.tipo_entrega==='RETIRADA')return 'RETIRADO'
  return order.status
}

export function PedidosPage({companyId,companies,filterTarget,history=false,confirmCredential}:{companyId:string;filterTarget:HTMLElement|null;companies:{id_empresa:string|number;nome_fantasia?:string|null;razao_social:string;ativo?:boolean}[];history?:boolean;confirmCredential?:ConfirmCredential}){
  const [store,setStore]=useState(companyId),[orders,setOrders]=useState<Order[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[status,setStatus]=useState('TODOS'),[search,setSearch]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState(''),[selection,setSelected]=useState<Order|null>(null),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0)
  const [stage,setStage]=useState<typeof orderStages[number]['id']>('preparo')
  const [deliveryCode,setDeliveryCode]=useState(''),[actionError,setActionError]=useState(''),[editingOrder,setEditingOrder]=useState<Order|null>(null)
  const detailsPanel=useRef<HTMLDivElement>(null)
  const [networkOnline,setNetworkOnline]=useState(()=>navigator.onLine)
  const [orderConnection,setOrderConnection]=useState<{store:string;connected:boolean;receiving:boolean|null}|null>(null)
  const [clearingHistory,setClearingHistory]=useState(false)
  const [clearError,setClearError]=useState('')
  const clearHistory=async()=>{
    if(!confirmCredential||clearingHistory)return
    setClearingHistory(true)
    setClearError('')
    try{
      const message=await clearAppWebHistory(store,confirmCredential)
      if(message){setSelected(null);setOrders([]);setRevision(value=>value+1);setNotice(message)}
    }catch(error){setClearError(error instanceof Error?error.message:'Não foi possível limpar o histórico.')}
    finally{setClearingHistory(false)}
  }
  useEffect(()=>{setStore(companyId);setSelected(null)},[companyId])
  useEffect(()=>{setOrders([]);setOrderConnection(null)},[store])
  useEffect(()=>{
    let active=true,requesting=false
    setLoading(true)
    const load=async()=>{
      if(requesting)return
      if(!navigator.onLine){setLoading(false);return}
      requesting=true
      try{
        const data=await json(`${api}/app-web/admin/${encodeURIComponent(store)}/pedidos${history?'':'?fila=1'}`)
        if(!active)return
        setOrderConnection({store,connected:true,receiving:typeof data.recebendo_pedidos==='boolean'?data.recebendo_pedidos:null})
        setOrders(data.pedidos)
        setSelected(current=>current?data.pedidos.find((order:Order)=>String(order.id)===String(current.id))||null:null)
        setError('')
      }catch(error){
        if(active){
          setOrderConnection({store,connected:false,receiving:null})
          setError(error instanceof Error?error.message:'Não foi possível carregar os pedidos.')
        }
      }finally{
        requesting=false
        if(active)setLoading(false)
      }
    }
    const onOnline=()=>{setNetworkOnline(true);setOrderConnection(null);void load()}
    const onOffline=()=>{setNetworkOnline(false);setOrderConnection(null)}
    void load()
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void load()},5000)
    window.addEventListener('focus',load)
    window.addEventListener('online',onOnline)
    window.addEventListener('offline',onOffline)
    return()=>{
      active=false
      window.clearInterval(timer)
      window.removeEventListener('focus',load)
      window.removeEventListener('online',onOnline)
      window.removeEventListener('offline',onOffline)
    }
  },[store,revision,history])
  const connection=orderConnection?.store===store?orderConnection:null
  const receiving=networkOnline?connection?.receiving:null
  const connectionLabel=!networkOnline?'Sem internet':!connection?'Verificando conexão':connection.connected?'Conectado':'Sem conexão com o sistema'
  const decide=async(order:Order,next:NextOrderStatus,showDetails=true)=>{if(busy)return;if(next==='ENTREGUE'&&order.exige_codigo_entrega&&!/^\d{4}$/.test(deliveryCode)){setActionError('Informe o código de entrega de quatro dígitos.');return}setBusy(true);setActionError('');try{const data=await json(`${api}/app-web/admin/${encodeURIComponent(store)}/pedidos/${encodeURIComponent(order.id)}`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:next,...(next==='ENTREGUE'&&order.exige_codigo_entrega?{codigo_entrega:deliveryCode}:{})})});setOrders(current=>current.map(item=>String(item.id)===String(order.id)?{...item,...data.pedido}:item));if(showDetails)setSelected({...order,...data.pedido});setDeliveryCode('');setNotice(`Pedido atualizado: ${orderStatusLabel(next,order.tipo_entrega).toLocaleLowerCase('pt-BR')}.`);setError('')}catch(error){const message=error instanceof Error?error.message:'Não foi possível atualizar o pedido.';if(showDetails)setActionError(message);else setError(message)}finally{setBusy(false)}}
  const saveOrder=async(event:React.FormEvent<HTMLFormElement>)=>{event.preventDefault();if(!editingOrder||busy)return;const form=new FormData(event.currentTarget);setBusy(true);setActionError('');try{const data=await json(`${api}/app-web/admin/${encodeURIComponent(store)}/pedidos/${encodeURIComponent(editingOrder.id)}/dados`,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({nome:form.get('nome'),telefone:form.get('telefone'),observacao:form.get('observacao'),endereco:form.get('endereco')||'',itens:editingOrder.itens.map((item,index)=>({id:(item as {id?:string}).id,tipo:(item as {tipo?:string}).tipo,quantidade:Number(form.get('q'+index))}))})});setOrders(current=>current.map(item=>String(item.id)===String(editingOrder.id)?{...item,...data.pedido}:item));setSelected(current=>current&&String(current.id)===String(editingOrder.id)?{...current,...data.pedido}:current);setEditingOrder(null);setNotice('Pedido atualizado com sucesso.')}catch(error){setActionError(error instanceof Error?error.message:'Não foi possível editar o pedido.')}finally{setBusy(false)}}
  const advanceOrder=(order:Order)=>{const next=nextOrderStep(order);if(!next)return;if(next.status==='ENTREGUE'&&order.exige_codigo_entrega){setDeliveryCode('');setActionError('');setSelected(order);return}void decide(order,next.status,false)}
  const cancelOrder=(order:Order,showDetails:boolean)=>{if(!window.confirm(`Deseja cancelar o pedido #${order.id}?`))return;void decide(order,'CANCELADO',showDetails)}
  const activeStage=orderStages.find(group=>group.id===stage)??orderStages[0]
  const stageOrders=(group:typeof orderStages[number])=>orders.filter(order=>
    group.filters.some(([key])=>key===orderQueueStatus(order)))
  const normalized=search.trim().toLocaleLowerCase('pt-BR')
  const filtered=history
    ? orders.filter(order=>{
      const date=order.criado_em.slice(0,10)
      return (status==='TODOS'||order.status===status)&&(!start||date>=start)&&(!end||date<=end)&&
        (!normalized||[order.id,order.cliente_nome,order.telefone].some(value=>String(value).toLocaleLowerCase('pt-BR').includes(normalized)))
    })
    : stageOrders(activeStage).filter(order=>status==='TODOS'||orderQueueStatus(order)===status)
  const summaries=[['TODOS','Todos'],['PENDENTE','Pendentes'],['APROVADO','Aprovados'],['PREPARO','Em preparo'],['PRONTO','Pronto'],['SAIU_ENTREGA','Saiu para entrega'],['ENTREGUE','Entregues'],['RECUSADO','Recusados'],['CANCELADO','Cancelados']] as const
  const printOrder=(order:Order)=>{if(!printOrderReceipt(order,store))setError('Permita janelas pop-up para imprimir o pedido.')}
  const selected=history?selection:filtered.find(order=>String(order.id)===String(selection?.id))??filtered[0]??null
  const selectedId=selected?.id
  const OrderMain=history?'div':'button'
  const contactLink=orderWhatsAppLink(selected?.telefone,selectedId)
  const [itemImages,setItemImages]=useState<{store:string;order:string;images:Record<string,string>}|null>(null)
  useEffect(()=>{
    if(selectedId==null)return
    const controller=new AbortController()
    json(`${api}/app-web/admin/${encodeURIComponent(store)}/pedidos/${encodeURIComponent(selectedId)}/imagens`,{signal:controller.signal})
      .then(data=>{if(!controller.signal.aborted)setItemImages({store,order:String(selectedId),images:data.imagens||{}})})
      .catch(()=>{})
    return ()=>controller.abort()
  },[store,selectedId])
  const currentImages=itemImages?.store===store&&itemImages.order===String(selectedId)?itemImages.images:null
  const selectOrder=(order:Order)=>{
    setActionError('')
    setDeliveryCode('')
    setSelected(order)
    if(!history&&window.matchMedia('(max-width: 950px)').matches){
      requestAnimationFrame(()=>detailsPanel.current?.scrollIntoView({block:'start'}))
    }
  }
  const details=selected&&<div className={history?'modal orders-modal':'orders-inline-card'} role={history?'dialog':undefined} aria-modal={history||undefined} aria-labelledby="order-dialog-title"><header><span><h2 id="order-dialog-title">Pedido #{selected.id}</h2><p>Recebido em {formatOrderDate(selected.criado_em)}</p></span>{history&&<button type="button" aria-label="Fechar" onClick={()=>setSelected(null)}>×</button>}</header><div className="orders-modal-body">{customerOrdersLabel(selected)&&<div className="orders-customer-count-banner">{customerOrdersLabel(selected)}</div>}{selected.agendado_para&&<div className="orders-schedule-banner"><strong>Pedido agendado</strong><span>{formatOrderDate(selected.agendado_para)}</span></div>}<div className="orders-customer"><span>Cliente<strong>{selected.cliente_nome}</strong></span><span>Telefone<strong>{selected.telefone}</strong></span><span>Situação<strong>{orderQueueStatus(selected)==='CHEGOU'?'Entregador chegou':orderStatusLabel(selected.status,selected.tipo_entrega)}</strong></span></div><div className="orders-payment">{selected.entregador_nome&&<span>Entregador<strong>{selected.entregador_nome}</strong></span>}<span>Recebimento<strong>{selected.tipo_entrega==='ENTREGA'?'Entrega · '+money(selected.taxa_entrega||0):'Retirada'}</strong></span>{selected.tipo_entrega==='ENTREGA'&&<span>Endereço<strong>{selected.endereco_entrega}{selected.bairro_entrega?' · '+selected.bairro_entrega:''}</strong></span>}<span>Forma de pagamento<strong>{paymentLabel(selected.forma_pagamento)}</strong></span>{selected.forma_pagamento==='PIX'&&<span>Pagamento Pix<strong>{selected.pix_informado_pago?'Pago (informado pelo cliente)':'Não confirmado'}</strong></span>}{selected.forma_pagamento==='DINHEIRO'&&<span>Troco<strong>{selected.troco_para!=null?`Para ${money(selected.troco_para)} · Devolver ${money(Math.max(0,Math.round((Number(selected.troco_para)-Number(selected.total))*100)/100))}`:'Não solicitado'}</strong></span>}</div>{selected.status==='SAIU_ENTREGA'&&<MapaEntrega companyId={store} orderId={selected.id}/>}<h3>Itens do pedido</h3>{selected.itens.map((item,index)=><div className="orders-item" key={index}>
      {item.tipo==='produto'&&currentImages?.[String(item.id)]&&<img className="orders-item-photo"
        src={currentImages[String(item.id)]} alt={`Foto de ${item.nome}`} loading="lazy"/>}
      <span>{item.quantidade} × {item.nome}<small>{money(item.valor)} por unidade</small>{Boolean(lineDiscount(item))&&<small>Desconto do item {money(lineDiscount(item)??0)}</small>}{item.observacao&&<small className="orders-item-note">Obs.: {item.observacao}</small>}</span><strong>{money(item.valor*item.quantidade)}</strong></div>)}<div className="orders-cost-summary">
  {Boolean(orderDiscount(selected))&&<div><span>Desconto</span><strong>{money(orderDiscount(selected)??0)}</strong></div>}
  {selected.tipo_entrega==='ENTREGA'&&<div><span>Taxa de entrega</span><strong>{money(selected.taxa_entrega||0)}</strong></div>}
  <div className="orders-sum"><span>Total</span><strong>{money(selected.total)}</strong></div>
</div>{selected.observacao&&<div className="orders-notes"><b>Observação</b><p>{selected.observacao}</p></div>}{!history&&nextOrderStep(selected)?.status==='ENTREGUE'&&selected.exige_codigo_entrega&&<label className="orders-delivery-code">Código de entrega<input type="text" inputMode="numeric" autoComplete="off" pattern="[0-9]{4}" maxLength={4} value={deliveryCode} onChange={event=>setDeliveryCode(event.target.value.replace(/\D/g,'').slice(0,4))} placeholder="0000"/><small>Peça ao cliente o código de quatro dígitos para confirmar a entrega.</small></label>}<p className="orders-explanation">A situação acompanha o atendimento. O pedido não é lançado como venda e não altera o estoque.</p>{actionError&&<p className="orders-error" role="alert">{actionError}</p>}</div><footer className="orders-action-footer">
    <div className="orders-action-tools" role="group" aria-label="Gerenciar pedido">
      {contactLink&&<a className="orders-whatsapp" href={contactLink} target="_blank" rel="noopener noreferrer">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20.5 11.5a8.5 8.5 0 0 1-12.4 7.6L4 20l.9-4.1A8.5 8.5 0 1 1 20.5 11.5Z"/><path d="M9.2 8.1c-.9.4-1 1.7-.4 2.8a7 7 0 0 0 3.8 3.5c1.2.5 2.2.2 2.6-.6l.2-.6-2-1-.8.8a4.7 4.7 0 0 1-2.5-2.4l.7-.8-.8-1.8Z"/>
        </svg>
        WhatsApp do cliente
      </a>}
      <button type="button" onClick={()=>printOrder(selected)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8V3h12v5M6 17H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2M6 14h12v7H6zM7 11h1"/></svg>
        Imprimir pedido
      </button>
      {!history&&['PENDENTE','APROVADO','PREPARO','PRONTO'].includes(selected.status)&&
        <button type="button" onClick={()=>{setActionError('');setEditingOrder(selected)}}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z"/></svg>
          Editar pedido
        </button>}
      {!history&&nextOrderStep(selected)&&
        <button type="button" className="orders-cancel" disabled={busy} onClick={()=>cancelOrder(selected,true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/></svg>
          Cancelar pedido
        </button>}
    </div>
    <div className="orders-action-decision">
      {!history&&(selected.status==='PENDENTE'?<>
        <button type="button" className="orders-refuse" disabled={busy} onClick={()=>void decide(selected,'RECUSADO')}>Recusar</button>
        <button type="button" className="primary" disabled={busy} onClick={()=>void decide(selected,'APROVADO')}>
          {!busy&&<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>}
          {busy?'Salvando...':'Aprovar pedido'}
        </button>
      </>:selected.status==='APROVADO'?<button type="button" className="primary" disabled={busy} onClick={()=>void decide(selected,'PREPARO')}>{busy?'Salvando...':'Iniciar preparo'}</button>:selected.status==='PREPARO'?<button type="button" className="primary" disabled={busy} onClick={()=>void decide(selected,'PRONTO')}>{busy?'Salvando...':'Marcar como pronto'}</button>:nextOrderStep(selected)?<button type="button" className="primary" disabled={busy} onClick={()=>{
  const next=nextOrderStep(selected)
  if(next)void decide(selected,next.status)
}}>{busy?'Salvando...':nextOrderStep(selected)?.label}</button>:null)}
    </div>
  </footer></div>
  return <>
    <PageHeading title={history?'Histórico do App Web':'Pedidos'}
      description={history?'Consulte os pedidos realizados pela vitrine online.':'Acompanhe os pedidos recebidos pela vitrine online.'}
      actions={<>
      {!history&&<div className="orders-live-status" role="status">
        <span data-tone={receiving===true?'positive':receiving===false?'warning':'neutral'}>
          {receiving===true?'Recebendo pedidos online':receiving===false?'Pedidos online pausados':'Recebimento indisponível'}
        </span>
        <span data-tone={!networkOnline||connection?.connected===false?'warning':connection?.connected?'positive':'neutral'}>{connectionLabel}</span>
      </div>}
      <button type="button" className="heading-button heading-secondary heading-adaptive" onClick={()=>setRevision(value=>value+1)} disabled={loading||!networkOnline}
        title="Atualizar pedidos" aria-label={loading?'Atualizando pedidos':'Atualizar pedidos'} aria-busy={loading}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 4v5h-5M4 20v-5h5"/><path d="M19.7 9a8 8 0 0 0-13.2-3L4 9m16 6-2.5 3a8 8 0 0 1-13.2-3"/>
        </svg>
        {!history&&<span>{loading?'Atualizando':'Atualizar'}</span>}
      </button>
      {history&&confirmCredential&&<button type="button" className="heading-button heading-danger heading-adaptive"
        disabled={clearingHistory||loading||!networkOnline} aria-label="Limpar histórico" title="Limpar histórico" onClick={()=>void clearHistory()}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>
      </button>}
    </>}/>
    <div className={history?'orders-page orders-history-page':'orders-page'}>
    {clearError&&<p className="orders-error" role="alert">{clearError}</p>}
    {history?<div className="orders-summary" role="group" aria-label="Filtrar pedidos por situação">
      {summaries.map(([key,label])=><button type="button" key={key} data-status={key}
        className={status===key?'selected':''} aria-pressed={status===key} onClick={()=>setStatus(key)}>
        <span>{label}</span>
        <strong>{loading?'—':key==='TODOS'?orders.length:orders.filter(order=>order.status===key).length}</strong>
      </button>)}
    </div>
    :<div className="orders-stage-controls">
      <div className="orders-stage-tabs" role="group" aria-label="Etapas dos pedidos">
        {orderStages.map(group=><button key={group.id} type="button" aria-pressed={stage===group.id}
          onClick={()=>{setStage(group.id);setStatus('TODOS');setSelected(null);setActionError('');setDeliveryCode('')}}>
          {group.label}<span>{stageOrders(group).length}</span>
        </button>)}
      </div>
      <div className="orders-stage-filters" role="group" aria-label="Filtrar situação nesta etapa">
        {([['TODOS','Tudo'],...activeStage.filters] as const).map(([key,label])=><button key={key} type="button"
          aria-pressed={status===key} onClick={()=>{setStatus(key);setSelected(null);setActionError('');setDeliveryCode('')}}>
          {label}<span>{key==='TODOS'?stageOrders(activeStage).length:orders.filter(order=>orderQueueStatus(order)===key).length}</span>
        </button>)}
      </div>
    </div>}
    <TopStoreSelect target={filterTarget} value={store}
      onChange={value=>{setSelected(null);setActionError('');setDeliveryCode('');setStore(value)}}
      options={[
        ...(!companies.some(company=>String(company.id_empresa)===store)?[{id:store,name:`Loja #${store}`}]:[]),
        ...companies.map(company=>({id:String(company.id_empresa),name:company.nome_fantasia||company.razao_social,active:company.ativo})),
      ]}/>
    {history&&<section className="orders-filter"><label>Buscar pedido<input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Nome, telefone ou número"/></label><label>Situação<select value={status} onChange={event=>setStatus(event.target.value)}><option value="TODOS">Todos</option><option value="PENDENTE">Pendentes</option><option value="APROVADO">Aprovados</option><option value="PREPARO">Em preparo</option><option value="PRONTO">Pronto</option><option value="SAIU_ENTREGA">Saiu para entrega</option><option value="ENTREGUE">Entregues</option><option value="RECUSADO">Recusados</option><option value="CANCELADO">Cancelados</option></select></label><label>Data inicial<input type="date" value={start} onChange={event=>setStart(event.target.value)}/></label><label>Data final<input type="date" value={end} onChange={event=>setEnd(event.target.value)}/></label></section>}
    {notice&&<p className="web-message" role="status">{notice}</p>}{error&&<p className="orders-error" role="alert">{error}</p>}
    <div className={history?undefined:'orders-workspace'}><section className="orders-list"><div className="orders-list-head"><div><h2>{history?'Histórico de pedidos':'Pedidos recebidos'}</h2><p>{filtered.length} {filtered.length===1?'pedido encontrado':'pedidos encontrados'}</p></div></div>{loading?<p className="orders-empty">Carregando pedidos...</p>:filtered.length===0?<p className="orders-empty">Nenhum pedido encontrado para os filtros selecionados.</p>:filtered.map(order=><article className="orders-row" key={String(order.id)} data-current={!history&&String(order.id)===String(selected?.id)}><div className="orders-avatar">{order.cliente_nome.trim().slice(0,1).toUpperCase()}</div><OrderMain className="orders-main" type={history?undefined:'button'}
        aria-current={!history&&String(order.id)===String(selected?.id)?'true':undefined}
        onClick={history?undefined:()=>selectOrder(order)}><strong>{order.cliente_nome}</strong><small>Pedido #{order.id} · {formatOrderDate(order.criado_em)}</small><small>{order.telefone}</small><small>{order.tipo_entrega==='RETIRADA'?'Retirada na loja':'Entrega'}</small>{order.entregador_nome&&<small>Entregador: {order.entregador_nome}</small>}{customerOrdersLabel(order)&&<small className="orders-customer-count">{customerOrdersLabel(order)}</small>}{order.agendado_para&&<small className="orders-scheduled">Agendado para {formatOrderDate(order.agendado_para)}</small>}</OrderMain><span className={`orders-status status-${order.status.toLowerCase()}`}>{orderQueueStatus(order)==='CHEGOU'?'Entregador chegou':orderStatusLabel(order.status,order.tipo_entrega)}</span><div className="orders-total"><strong>{money(order.total)}</strong>{Boolean(orderDiscount(order))&&<small>Desconto {money(orderDiscount(order)??0)}</small>}</div><div className="orders-row-actions">{history&&<button type="button" className="orders-details" onClick={()=>selectOrder(order)}>Ver detalhes</button>}{!history&&nextOrderStep(order)&&<button type="button" className="orders-next-step" disabled={busy} onClick={()=>advanceOrder(order)}>{nextOrderStep(order)?.label}</button>}{!history&&nextOrderStep(order)&&<button type="button" className="orders-cancel" disabled={busy} onClick={()=>cancelOrder(order,false)}>Cancelar pedido</button>}</div></article>)}</section>
    {!history&&<div className="orders-inline-panel" ref={detailsPanel}>
      {details||<section className="orders-inline-placeholder"><h2>Detalhes do pedido</h2><p>{loading?'Carregando pedidos...':'Nenhum pedido para exibir.'}</p></section>}
    </div>}
    </div>
    {history&&!editingOrder&&details&&<div className="modal-bg">{details}</div>}
    {editingOrder&&<div className="modal-bg"><div className="modal orders-modal" role="dialog" aria-modal="true" aria-labelledby="edit-order-title"><header><span><h2 id="edit-order-title">Editar pedido #{editingOrder.id}</h2><p>Altere os dados e as quantidades antes da saída para entrega.</p></span><button type="button" aria-label="Fechar" onClick={()=>setEditingOrder(null)}>×</button></header><form onSubmit={event=>void saveOrder(event)}><div className="orders-modal-body order-edit-fields"><label>Cliente<input name="nome" required maxLength={120} defaultValue={editingOrder.cliente_nome}/></label><label>Telefone<input name="telefone" required minLength={8} maxLength={30} defaultValue={editingOrder.telefone}/></label>{editingOrder.tipo_entrega==='ENTREGA'&&<label>Endereço<input name="endereco" required maxLength={500} defaultValue={editingOrder.endereco_entrega||''}/></label>}<h3>Quantidades dos itens</h3><p>Informe zero para remover um item. Os preços existentes serão mantidos.</p>{editingOrder.itens.map((item,index)=><label key={index}>{item.nome} · {money(item.valor)}<input type="number" name={'q'+index} min="0" max="99" step="1" required defaultValue={item.quantidade}/></label>)}<label>Observações<textarea name="observacao" maxLength={1000} defaultValue={editingOrder.observacao}/></label>{actionError&&<p className="orders-error" role="alert">{actionError}</p>}</div><footer><button type="button" onClick={()=>setEditingOrder(null)}>Cancelar</button><button type="submit" className="primary" disabled={busy}>{busy?'Salvando...':'Salvar alterações'}</button></footer></form></div></div>}
  </div></>
}

export function AppWebPublic({companyId}:{companyId:string}){
  const [config,setConfig]=useState<(Pick<Config,'titulo'|'descricao'|'cor'|'instagram'|'facebook'|'whatsapp'|'horario'|'horarios_semanais'|'endereco'|'aceita_troco'|'aceita_agendamento'|'taxa_entrega'|'aceita_entregas'|'formas_pagamento'>&{logo?:string|null;posicao_x?:number;posicao_y?:number;zoom?:number})|null>(null),[items,setItems]=useState<Item[]>([]),[bairros,setBairros]=useState<BairroEntrega[]>([]),[promocoes,setPromocoes]=useState<Promocao[]>([]),[cart,setCart]=useState<Record<string,number>>({}),[itemNotes,setItemNotes]=useState<Record<string,string>>({}),[query,setQuery]=useState(''),[name,setName]=useState(''),[phone,setPhone]=useState(''),[note,setNote]=useState(''),[message,setMessage]=useState(''),[sending,setSending]=useState(false),[loading,setLoading]=useState(true)
  useEffect(()=>{let active=true,requesting=false,loaded=false
    const load=async()=>{if(requesting)return;requesting=true;try{const data=await json(`${api}/app-web/publico/${encodeURIComponent(companyId)}`,{cache:'no-store'});if(active){setConfig(data.config);setItems(data.itens);setBairros(Array.isArray(data.bairros)?data.bairros:[]);setPromocoes(Array.isArray(data.promocoes)?data.promocoes:[]);loaded=true}}catch(error){if(active&&!loaded)setMessage(error instanceof Error?error.message:'Não foi possível carregar a loja.')}finally{requesting=false;if(active)setLoading(false)}}
    void load();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void load()},30000);const refresh=()=>void load();window.addEventListener('focus',refresh);return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[companyId])
  const [promotionDismissed,setPromotionDismissed] = useState(false)
  const [darkTheme,setDarkTheme] = useState(()=>{
    try { return localStorage.getItem('nexelo-vitrine-tema') === 'escuro' } catch { return false }
  })
  const toggleTheme = () => {
    const next = !darkTheme
    setDarkTheme(next)
    try { localStorage.setItem('nexelo-vitrine-tema',next?'escuro':'claro') } catch { /* O tema continua ativo nesta visita. */ }
  }
  const [couponsOpen,setCouponsOpen]=useState(false)
  const couponField = useRef<HTMLInputElement>(null)
  const [couponInput,setCouponInput]=useState(''),[coupon,setCoupon]=useState(''),[couponPrices,setCouponPrices]=useState<Record<string,number>>({}),[couponMessage,setCouponMessage]=useState('')
  const [contactOpen,setContactOpen]=useState(false),[customerOpen,setCustomerOpen]=useState(false),[customerPhone,setCustomerPhone]=useState(''),[customerName,setCustomerName]=useState('')
  const [view,setView]=useState<'inicio'|'catalogo'|'promocoes'|'pedidos'|'carrinho'>('inicio'),[category,setCategory]=useState('Todos')
  const [scheduled,setScheduled]=useState(false),[scheduledFor,setScheduledFor]=useState(''),[clock,setClock]=useState(()=>new Date())
  useEffect(()=>{const timer=window.setInterval(()=>setClock(new Date()),15000);const refresh=()=>setClock(new Date());window.addEventListener('focus',refresh);return()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh)}},[])
  const agoraLoja=dataHoraLoja(clock),aberta=horarioAceito(config?.horarios_semanais,agoraLoja),agendamentoValido=!scheduled||(Boolean(scheduledFor)&&scheduledFor>agoraLoja&&horarioAceito(config?.horarios_semanais,scheduledFor))
  const [deliveryType,setDeliveryType]=useState<'RETIRADA'|'ENTREGA'>('RETIRADA'),[deliveryStreet,setDeliveryStreet]=useState(''),[deliveryNumber,setDeliveryNumber]=useState(''),[deliveryComplement,setDeliveryComplement]=useState(''),[bairroId,setBairroId]=useState('')
  useEffect(()=>{if(config&&!config.aceita_entregas&&deliveryType==='ENTREGA'){setDeliveryType('RETIRADA');setBairroId('');setMessage('A loja não está recebendo entregas no momento.')}},[config?.aceita_entregas,deliveryType])
  const [payment,setPayment]=useState(''),[needsChange,setNeedsChange]=useState(false),[changeFor,setChangeFor]=useState(''),[pixPaid,setPixPaid]=useState(false)
  const [wantsCode,setWantsCode]=useState(false),[deliveryCodes,setDeliveryCodes]=useState<Array<{id:string;codigo:string}>>([])
  const [trackedOrders,setTrackedOrders]=useState<TrackedOrder[]>([]),[trackingStatuses,setTrackingStatuses]=useState<Record<string,TrackingStatus>>({}),[trackingWarning,setTrackingWarning]=useState(''),[trackingRefresh,setTrackingRefresh]=useState(0),[trackingPhone,setTrackingPhone]=useState('')
  useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(`nexelo-pedidos-web-${companyId}`)||'[]');setTrackedOrders(Array.isArray(saved)?saved.filter(item=>typeof item?.id==='string'&&/^[1-9]\d{0,17}$/.test(item.id)&&typeof item?.token==='string'&&/^[a-f0-9]{64}$/.test(item.token)):[]);setTrackingWarning('')}catch{setTrackedOrders([]);setTrackingWarning('Não foi possível carregar os pedidos salvos neste navegador.')}setTrackingStatuses({})},[companyId])
  useEffect(()=>{try{const savedPhone=localStorage.getItem(`nexelo-cliente-telefone-${companyId}`)||'',savedName=localStorage.getItem(`nexelo-cliente-nome-${companyId}`)||'';setCustomerPhone(savedPhone);setCustomerName(savedName);setTrackingPhone(savedPhone);if(savedPhone)setPhone(savedPhone);if(savedName)setName(savedName)}catch{setCustomerPhone('');setCustomerName('');setTrackingPhone('')}},[companyId])
  const saveCustomerProfile=(nome:string,telefone:string)=>{try{localStorage.setItem(`nexelo-cliente-telefone-${companyId}`,telefone);localStorage.setItem(`nexelo-cliente-nome-${companyId}`,nome);setCustomerPhone(telefone);setCustomerName(nome);setTrackingPhone(telefone);setPhone(telefone);setName(nome);return true}catch{return false}}
  const [arrivalPermission,setArrivalPermission] = useState<NotificationPermission|null>(()=>
    typeof Notification==='undefined'?null:Notification.permission)
  const notifiedArrivals = useRef(new Set<string>())
  const enableArrivalNotifications = async () => {
    try { setArrivalPermission(await Notification.requestPermission()) }
    catch { setArrivalPermission(null) }
  }
  const [cancelingOrder,setCancelingOrder] = useState('')
  const [cancelError,setCancelError] = useState<{id:string;message:string}|null>(null)
  const cancelTrackedOrder = async (order:TrackedOrder) => {
    if (cancelingOrder || !window.confirm(`Cancelar o pedido #${order.id}?`)) return
    setCancelingOrder(order.id)
    setCancelError(null)
    try {
      const response = await fetch(`${api}/app-web/publico/${encodeURIComponent(companyId)}/pedidos/${encodeURIComponent(order.id)}/cancelar`,{
        method:'POST',headers:{'X-Acompanhamento':order.token},cache:'no-store',credentials:'omit',
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.mensagem || 'Não foi possível cancelar o pedido.')
      setTrackingStatuses(current=>({...current,[order.id]:{...current[order.id],...data.pedido}}))
    } catch (error) {
      setCancelError({id:order.id,message:error instanceof Error?error.message:'Não foi possível cancelar o pedido.'})
    } finally {
      setTrackingRefresh(value=>value+1)
      setCancelingOrder('')
    }
  }
  const trackingKey=JSON.stringify(trackedOrders)
  useEffect(()=>{if(!trackedOrders.length)return;let active=true,requesting=false
    const refresh=async()=>{if(requesting)return;requesting=true;try{const results=await Promise.all(trackedOrders.map(async order=>{try{const response=await fetch(`${api}/app-web/publico/${encodeURIComponent(companyId)}/pedidos/${encodeURIComponent(order.id)}`,{headers:{'X-Acompanhamento':order.token},cache:'no-store',credentials:'omit'});const data=await response.json() as {pedido?:{status:string;atualizado_em?:string;telefone?:string;cliente_nome?:string;chegada_em?:string|null;total?:string|number;taxa_entrega?:string|number;desconto?:number|null;tipo_entrega?:string}};return [order.id,response.ok&&data.pedido?{status:data.pedido.status,atualizado_em:data.pedido.atualizado_em,telefone:data.pedido.telefone,cliente_nome:data.pedido.cliente_nome,chegada_em:data.pedido.chegada_em,total:data.pedido.total,taxa_entrega:data.pedido.taxa_entrega,desconto:data.pedido.desconto,tipo_entrega:data.pedido.tipo_entrega}:{error:'Não foi possível consultar este pedido.'}] as const}catch{return [order.id,{error:'Não foi possível consultar este pedido.'}] as const}}));if(active)setTrackingStatuses(Object.fromEntries(results))}finally{requesting=false}}
    void refresh();const timer=window.setInterval(()=>{if(document.visibilityState==='visible'||arrivalPermission==='granted')void refresh()},10000);const onFocus=()=>void refresh();window.addEventListener('focus',onFocus);return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',onFocus)}
  },[companyId,trackingKey,trackingRefresh,arrivalPermission])
  useEffect(()=>{try{const saved=JSON.parse(sessionStorage.getItem(`nexelo-codigos-entrega-${companyId}`)||'[]');setDeliveryCodes(Array.isArray(saved)?saved.filter(item=>typeof item?.id==='string'&&typeof item?.codigo==='string'&&/^\d{4}$/.test(item.codigo)):[])}catch{setDeliveryCodes([])}},[companyId])
  useEffect(()=>{setDeliveryCodes(codes=>{const remaining=codes.filter(code=>!['ENTREGUE','CANCELADO','RECUSADO'].includes(trackingStatuses[code.id]?.status||''));if(remaining.length===codes.length)return codes;try{sessionStorage.setItem(`nexelo-codigos-entrega-${companyId}`,JSON.stringify(remaining))}catch{/* A remoção continua válida nesta tela. */}return remaining})},[trackingStatuses,companyId])
  const arrivedOrders = trackedOrders.filter(order=>{
    const status = trackingStatuses[order.id]
    return status?.status==='SAIU_ENTREGA'&&Boolean(status.chegada_em)
  })
  useEffect(()=>{
    if (arrivalPermission!=='granted') return
    for (const order of arrivedOrders) {
      const key = `nexelo-chegada-${companyId}-${order.id}`
      if (notifiedArrivals.current.has(key)) continue
      notifiedArrivals.current.add(key)
      try { if(localStorage.getItem(key))continue } catch { /* A aba ainda evita avisos duplicados. */ }
      try {
        const notification = new Notification('O entregador chegou', {body:`Seu pedido #${order.id} chegou ao endereço de entrega.`, tag:key})
        notification.onclick=()=>{window.focus();setView('pedidos');notification.close()}
        try { localStorage.setItem(key,'1') } catch { /* O aviso já foi exibido. */ }
      } catch { /* O aviso no App Web continua disponível. */ }
    }
  },[arrivalPermission,arrivedOrders,companyId])
  const telefoneBusca=normalizarTelefone(trackingPhone),trackingPending=trackedOrders.some(order=>!trackingStatuses[order.id]),trackingErrors=trackedOrders.some(order=>Boolean(trackingStatuses[order.id]?.error)),trackedFiltrados=telefoneBusca?trackedOrders.filter(order=>normalizarTelefone(trackingStatuses[order.id]?.telefone||'')===telefoneBusca):trackedOrders
  const key=(item:Item)=>`${item.tipo}:${item.id}`,selected=items.filter(item=>cart[key(item)]>0).map(item=>({...item,valor:couponPrices[key(item)]??item.valor})),subtotal=selected.reduce((sum,item)=>sum+Number(item.valor)*cart[key(item)],0),bairroSelecionado=bairros.find(bairro=>String(bairro.id)===bairroId),deliveryFee=deliveryType==='ENTREGA'?Number(bairroSelecionado?.taxa||0):0,total=Math.round((subtotal+deliveryFee)*100)/100
  const availableCoupons = new Map<string, Promocao>()
  const today = agoraLoja.slice(0, 10)
  for (const promotion of promocoes) {
    if (promotion.codigo && (!promotion.data_validade || promotion.data_validade >= today) &&
      selected.some(item => promocaoSeAplica(item, promotion))) {
      availableCoupons.set(promotion.codigo, promotion)
    }
  }
  const changeCoupon = (code: string) => {
    setCouponInput(code.toUpperCase())
    setCoupon('')
    setCouponPrices({})
    setCouponMessage('')
  }
  const originalSubtotal=selected.reduce((sum,item)=>sum+Math.round(Number(item.preco_original??item.valor)*100)*cart[key(item)],0)/100
  const checkoutDiscount=Math.max(0,Math.round((originalSubtotal-subtotal)*100)/100)
  const cartProducts=Object.keys(cart).filter(k=>cart[k]>0).sort().join('|')
  useEffect(()=>{setCoupon('');setCouponPrices({});setCouponMessage('')},[cartProducts])
  const applyCoupon=async()=>{try{const data=await json(`${api}/app-web/publico/${encodeURIComponent(companyId)}/cupom`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cupom:couponInput,itens:selected.map(item=>({id:String(item.id),tipo:item.tipo}))})});setCouponPrices(Object.fromEntries(data.itens.map((item:Item)=>[key(item),Number(item.valor)])));setCoupon(couponInput.trim().toUpperCase());setCouponMessage('Cupom aplicado.')}catch(error){setCoupon('');setCouponPrices({});setCouponMessage(error instanceof Error?error.message:'Não foi possível aplicar o cupom.')}}
  const paymentChoices=acceptedPayments.filter(([value])=>(config?.formas_pagamento??defaultStorePayments).includes(value))
  const paymentAvailable=paymentChoices.some(([value])=>value===payment)
  const submit=async(e:React.FormEvent)=>{e.preventDefault();if(!paymentAvailable){setMessage('Selecione uma forma de pagamento disponível.');return}if(deliveryType==='ENTREGA'&&(!deliveryStreet.trim()||!deliveryNumber.trim())){setMessage('Informe a rua e o número do endereço de entrega.');return}if(!selected.length||sending||(deliveryType==='ENTREGA'&&!bairroSelecionado)||!horarioAceito(config?.horarios_semanais,dataHoraLoja(new Date()))||!agendamentoValido)return;setSending(true);try{const data=await json(`${api}/app-web/publico/${encodeURIComponent(companyId)}/pedidos`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nome:name,telefone:phone,observacao:note,tipo_entrega:deliveryType,bairro_id:deliveryType==='ENTREGA'?bairroId:null,endereco_entrega:deliveryType==='ENTREGA'?[deliveryStreet.trim(),deliveryNumber.trim(),deliveryComplement.trim()].filter(Boolean).join(', '):null,forma_pagamento:payment,pix_informado_pago:payment==='PIX'&&pixPaid,precisa_troco:payment==='DINHEIRO'&&config?.aceita_troco&&needsChange,troco_para:changeFor,quer_codigo:wantsCode,cupom:coupon,total_esperado:total,agendado_para:scheduled?scheduledFor:null,itens:selected.map(item=>({id:String(item.id),tipo:item.tipo,quantidade:cart[key(item)],observacao:itemNotes[key(item)]||''}))})});if(typeof data.codigo_entrega==='string'&&/^\d{4}$/.test(data.codigo_entrega)){const codes=[...deliveryCodes,{id:String(data.id),codigo:data.codigo_entrega}];setDeliveryCodes(codes);try{sessionStorage.setItem(`nexelo-codigos-entrega-${companyId}`,JSON.stringify(codes))}catch{/* O código continua disponível nesta tela. */}}const hasTracking=typeof data.chave_acompanhamento==='string'&&/^[a-f0-9]{64}$/.test(data.chave_acompanhamento);if(hasTracking){const next=[{id:String(data.id),token:data.chave_acompanhamento},...trackedOrders.filter(order=>order.id!==String(data.id))];setTrackedOrders(next);try{localStorage.setItem(`nexelo-pedidos-web-${companyId}`,JSON.stringify(next));setTrackingWarning('')}catch{setTrackingWarning('O navegador não conseguiu guardar o acompanhamento. Ele ficará disponível somente enquanto esta página estiver aberta.')}setView('pedidos')}else setTrackingWarning('Pedido enviado, mas o acompanhamento não ficou disponível. Entre em contato com a loja.');setCart({});setItemNotes({});setName(customerName);setPhone(customerPhone);setNote('');setPayment('');setDeliveryType('RETIRADA');setDeliveryStreet('');setDeliveryNumber('');setDeliveryComplement('');setBairroId('');setNeedsChange(false);setChangeFor('');setPixPaid(false);setWantsCode(false);setScheduled(false);setScheduledFor('');setMessage(wantsCode&&!data.codigo_entrega?`Pedido #${data.id} enviado, mas o código não foi disponibilizado. Entre em contato com a loja.`:`Pedido #${data.id}: ${data.status==='APROVADO'?'aprovado automaticamente':'enviado para análise'}.`);if(data.preparo_minutos)setMessage(current=>current+' Tempo médio de preparo: '+data.preparo_minutos+' min.')}catch(error){setMessage(error instanceof Error?error.message:'Não foi possível enviar o pedido.')}finally{setSending(false)}}
  if(loading)return <main className="web-public-state">Carregando loja...</main>
  if(!config)return <main className="web-public-state">{message||'Loja indisponível.'}</main>
  const categories=['Todos',...Array.from(new Set(items.map(item=>item.categoria||(item.tipo==='produto'?'Produtos':'Serviços'))))]
  const visible=items.filter(item=>(category==='Todos'||(item.categoria||(item.tipo==='produto'?'Produtos':'Serviços'))===category)&&item.nome.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')))
  const promocoesAtivas=promocoes.filter(promocao=>(!promocao.geral||promocao.destaque_vitrine)&&(!promocao.data_validade||promocao.data_validade>=agoraLoja.slice(0,10))&&items.some(item=>promocaoSeAplica(item,promocao)))
  const featured=items.slice(0,8),count=Object.values(cart).reduce((sum,value)=>sum+value,0)
  const showCatalog=()=>{setView('catalogo');window.scrollTo({top:0,behavior:'smooth'})}
  const highlightedPromotions = new Map<string|number,Promocao>()
  for (const promotion of promocoesAtivas) {
    if (promotion.destaque_vitrine && promotion.id != null) highlightedPromotions.set(promotion.id,promotion)
  }
  const itemCard=(item:Item)=><article className="store-product" key={key(item)}><div className="store-product-image">{item.imagem?<img src={item.imagem} alt={item.nome} loading="lazy"/>:<StoreItemIcon type={item.tipo}/>}</div><div className="store-product-info"><small>{item.categoria|| (item.tipo==='produto'?'Produto':'Serviço')}</small><h3>{item.nome}</h3>{item.descricao&&<p>{item.descricao}</p>}<strong>{money(item.valor)}</strong><div className="store-product-controls"><button type="button" aria-label={'Diminuir '+item.nome} disabled={!cart[key(item)]} onClick={()=>setCart({...cart,[key(item)]:Math.max(0,(cart[key(item)]||0)-1)})}>−</button><span>{cart[key(item)]||0}</span><button type="button" aria-label={'Adicionar '+item.nome} disabled={!aberta||(item.tipo==='produto'&&(cart[key(item)]||0)>=Number(item.estoque||0))} onClick={()=>setCart({...cart,[key(item)]:(cart[key(item)]||0)+1})}>+</button></div></div></article>
  return <main className="web-public storefront" data-theme={darkTheme?'dark':'light'} style={{'--web-accent':config.cor} as React.CSSProperties}><header className="store-top"><div className="store-top-shell"><button type="button" className="store-top-inner" aria-haspopup="dialog" onClick={()=>setContactOpen(true)}><div className="store-logo">{config.logo?<img src={config.logo} alt={'Logo de '+config.titulo} style={{objectPosition:`${config.posicao_x??50}% ${config.posicao_y??50}%`,transform:`scale(${(config.zoom??100)/100})`,transformOrigin:`${config.posicao_x??50}% ${config.posicao_y??50}%`}}/>:<span>{config.titulo.trim().slice(0,2).toUpperCase()}</span>}</div><span className="store-top-text"><small>Vitrine online</small><strong>{config.titulo}</strong><span>Faça seu pedido online</span></span><span className="store-info-chevron" aria-hidden="true">›</span></button><button type="button" className="store-customer-trigger" aria-label="Tema escuro" aria-pressed={darkTheme}
    title={darkTheme?'Ativar tema claro':'Ativar tema escuro'} onClick={toggleTheme}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      {darkTheme ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>
        : <path d="M20.9 13.3A9 9 0 0 1 10.7 3.1 9 9 0 1 0 20.9 13.3Z"/>}
    </svg>
  </button><button type="button" className="store-customer-trigger" aria-label="Ver meus dados e pedidos" aria-haspopup="dialog" onClick={()=>setCustomerOpen(true)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20v-1a7.5 7.5 0 0 1 15 0v1"/></svg></button></div></header>{view==='inicio'&&!promotionDismissed&&!contactOpen&&!customerOpen&&highlightedPromotions.size>0&&
    <StorePromotionDialog promotions={[...highlightedPromotions.values()]}
      onClose={()=>setPromotionDismissed(true)} onView={()=>{setPromotionDismissed(true);setView('promocoes');window.scrollTo(0,0)}}/>}<div className="store-main">
  {arrivedOrders.length>0&&<aside className="store-arrival-alert" role="status">
    <div><strong>O entregador chegou</strong><span>{arrivedOrders.length===1
      ? `Pedido #${arrivedOrders[0].id} no endereço de entrega.`
      : `Pedidos ${arrivedOrders.map(order=>'#'+order.id).join(', ')} no endereço de entrega.`}</span></div>
    {view!=='pedidos'&&<button type="button" onClick={()=>{setView('pedidos');window.scrollTo(0,0)}}>Ver pedidos</button>}
  </aside>}{!aberta&&<div className="store-closed-notice" role="status"><strong>Loja fechada no momento</strong><span>Os pedidos ficam disponíveis somente durante o horário de funcionamento.</span><button type="button" onClick={()=>setContactOpen(true)}>Ver horários</button></div>}{contactOpen&&<StoreContactDialog config={config} onClose={()=>setContactOpen(false)}/>} {customerOpen&&<StoreCustomerDialog companyId={companyId} orders={trackedOrders} phone={customerPhone} name={customerName} onSaveProfile={saveCustomerProfile} onClose={()=>setCustomerOpen(false)} onViewOrders={telefone=>{setTrackingPhone(telefone);setCustomerOpen(false);setView('pedidos');window.scrollTo({top:0,behavior:'smooth'})}}/>}{view==='pedidos'?<section className="store-tracking"><div className="store-section-title"><div><h2>Meus pedidos</h2><p>Acompanhe o andamento dos pedidos feitos neste navegador.</p></div><button type="button" onClick={()=>setTrackingRefresh(value=>value+1)}>Atualizar</button></div>
  {trackedOrders.length>0&&arrivalPermission==='default'&&<button type="button" className="store-arrival-optin"
    onClick={()=>void enableArrivalNotifications()}>Ativar avisos de chegada no navegador</button>}{message&&<p className="web-message" role="status">{message}</p>}{trackingWarning&&<p className="store-tracking-warning" role="status">{trackingWarning}</p>}{telefoneBusca&&trackingErrors&&<p className="store-tracking-warning" role="status">Alguns pedidos não puderam ser consultados. Toque em Atualizar para tentar novamente.</p>}{!trackedOrders.length?<p className="store-empty">Você ainda não fez pedidos neste navegador.</p>:telefoneBusca&&telefoneBusca.length<8?<p className="store-empty">Informe o telefone completo para buscar.</p>:telefoneBusca&&trackingPending?<p className="store-empty">Consultando pedidos...</p>:!trackedFiltrados.length?<p className="store-empty">Nenhum pedido deste telefone foi encontrado neste navegador.</p>:<div className="store-tracking-list">{trackedFiltrados.map(order=>{const info=trackingStatuses[order.id],code=deliveryCodes.find(item=>item.id===order.id),retirada=info?.tipo_entrega==='RETIRADA',steps=([['PENDENTE','Recebido'],['APROVADO','Aprovado'],['PREPARO','Em preparo'],['PRONTO',retirada?'Pronto para retirada':'Pronto'],['SAIU_ENTREGA','Em entrega'],['ENTREGUE',retirada?'Retirado':'Entregue']] as const).filter(([step])=>!retirada||step!=='SAIU_ENTREGA'||info?.status==='SAIU_ENTREGA'),position=steps.findIndex(([key])=>key===info?.status);return <article className="store-tracking-card" key={order.id}><div className="store-tracking-head"><div><small>PEDIDO</small><h3>#{order.id}</h3>{info?.cliente_nome&&<small>{info.cliente_nome}</small>}</div><span className={`store-tracking-status status-${(info?.status||'loading').toLowerCase()}`}>{info?.error?'Indisponível':info?.status?orderStatusLabel(info.status,info.tipo_entrega):'Consultando...'}</span></div>{info?.error?<p>{info.error} Tente atualizar novamente.</p>:position>=0?<ol className="store-tracking-steps" data-steps={steps.length}>{steps.map(([key,label],index)=><li key={key} className={index<=position?'done':''} aria-current={index===position?'step':undefined}><i/>{label}</li>)}</ol>:info?.status&&<p>{info.status==='CANCELADO'?'Este pedido foi cancelado.':info.status==='RECUSADO'?'A loja recusou este pedido.':'A loja atualizou este pedido.'}</p>}{info?.total!=null&&<div className="store-tracking-cost">
  {Boolean(info.desconto)&&<span>Desconto <strong>{money(info.desconto??0)}</strong></span>}
  {Number(info.taxa_entrega)>0&&<span>Entrega <strong>{money(info.taxa_entrega??0)}</strong></span>}
  <span>Total <strong>{money(info.total)}</strong></span>
</div>}{info?.status==='SAIU_ENTREGA'&&info.chegada_em&&<p className="store-arrival-time">Chegada confirmada às {new Date(info.chegada_em).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</p>}{info?.status==='SAIU_ENTREGA'&&<MapaEntrega companyId={companyId} orderId={order.id} token={order.token}/>} {info?.atualizado_em&&<small className="store-tracking-updated">Atualizado em {formatOrderDate(info.atualizado_em)}</small>}{info?.status&&['PENDENTE','APROVADO'].includes(info.status)&&
  <button type="button" className="store-cancel-order" disabled={Boolean(cancelingOrder)} onClick={()=>void cancelTrackedOrder(order)}>
    {cancelingOrder===order.id?'Cancelando...':'Cancelar pedido'}
  </button>}
{cancelError?.id===order.id&&<p className="store-cancel-order-error" role="alert">{cancelError.message}</p>}{code&&info?.status&&!['ENTREGUE','CANCELADO','RECUSADO'].includes(info.status)&&<div className="store-delivery-codes"><b>Código para entrega</b><div><span>Informe apenas na entrega</span><strong>{code.codigo}</strong></div><small>Guarde o código. Ele fica disponível nesta aba enquanto estiver aberta.</small></div>}</article>})}</div>}</section>:view!=='carrinho'?<>{view!=='promocoes'&&<section className="store-banner"><div><span>BEM-VINDO À NOSSA LOJA</span><h2>{config.titulo}</h2><p>{config.descricao||'Escolha seus favoritos e faça seu pedido online.'}</p><button type="button" onClick={showCatalog}>Explorar catálogo <span aria-hidden="true">→</span></button></div>{featured.find(item=>item.imagem)?.imagem&&<img src={featured.find(item=>item.imagem)?.imagem||undefined} alt=""/>}</section>}{view==='inicio'&&promocoesAtivas.length>0&&<section className="store-section store-home-promotions"><div className="store-section-title"><div><h2>Promoções em destaque</h2><p>Aproveite os descontos disponíveis agora</p></div><button type="button" onClick={()=>{setView('promocoes');window.scrollTo({top:0,behavior:'smooth'})}}>Ver promoções →</button></div><div className="store-promotion-grid">{promocoesAtivas.map((promocao,index)=>{
  if(promocao.geral)return <article className="store-promotion-card store-general-promotion" key={promocao.id}>
    <strong>{promocao.nome}</strong>
    <div className="store-promotion-details">
      <span>{Number(promocao.percentual).toLocaleString('pt-BR')}% em produtos e serviços</span>
      <small>Use o código <b>{promocao.codigo}</b> no carrinho.</small>
    </div>
  </article>
  const item=items.find(item=>promocaoSeAplica(item,promocao));if(!item)return null;const preco=Math.round(Number(item.preco_original??item.valor)*100*(100-Number(promocao.percentual))/100)/100;return <div className="store-promotion-card" key={key(item)+'-'+String(promocao.codigo||'auto')+'-'+index}><div className="store-promotion-badge">{Number(promocao.percentual)}% OFF</div>{itemCard(item)}<div className="store-promotion-details"><strong>{promocao.nome}</strong>{promocao.codigo?<><span>{money(preco)} com cupom</span><small>Use o código <b>{promocao.codigo}</b> no carrinho</small></>:<small>Desconto aplicado automaticamente</small>}{promocao.data_validade&&<small>Válido até {promocao.data_validade.split('-').reverse().join('/')}</small>}</div></div>})}</div></section>}{view==='inicio'&&<section className="store-section"><div className="store-section-title"><div><h2>Destaques</h2><p>Conheça nossos produtos e serviços</p></div><button type="button" onClick={showCatalog}>Ver tudo →</button></div><div className="store-featured">{featured.map(itemCard)}</div>{!items.length&&<p>Nenhum item disponível no momento.</p>}</section>}{view==='promocoes'&&<section className="store-section store-promotions"><div className="store-section-title"><div><h2>Promoções</h2><p>Confira os descontos disponíveis agora</p></div></div>{promocoesAtivas.length?<div className="store-promotion-grid">{promocoesAtivas.map((promocao,index)=>{
  if(promocao.geral)return <article className="store-promotion-card store-general-promotion" key={promocao.id}>
    <strong>{promocao.nome}</strong>
    <div className="store-promotion-details">
      <span>{Number(promocao.percentual).toLocaleString('pt-BR')}% em produtos e serviços</span>
      <small>Use o código <b>{promocao.codigo}</b> no carrinho.</small>
    </div>
  </article>
  const item=items.find(item=>promocaoSeAplica(item,promocao));if(!item)return null;const preco=Math.round(Number(item.preco_original??item.valor)*100*(100-Number(promocao.percentual))/100)/100;return <div className="store-promotion-card" key={key(item)+'-'+String(promocao.codigo||'auto')+'-'+index}><div className="store-promotion-badge">{Number(promocao.percentual)}% OFF</div>{itemCard(item)}<div className="store-promotion-details"><strong>{promocao.nome}</strong>{promocao.codigo?<><span>{money(preco)} com cupom</span><small>Use o código <b>{promocao.codigo}</b> no carrinho</small></>:<small>Desconto aplicado automaticamente</small>}{promocao.data_validade&&<small>Válido até {promocao.data_validade.split('-').reverse().join('/')}</small>}</div></div>})}</div>:<p className="store-empty">Nenhuma promoção disponível no momento.</p>}</section>}{view!=='promocoes'&&<section className="store-section" id="catalogo"><div className="store-section-title"><div><h2>Catálogo</h2><p>Escolha seus favoritos</p></div><label className="store-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></svg><input type="search" aria-label="Buscar item" placeholder="Buscar produto ou serviço" value={query} onChange={e=>setQuery(e.target.value)}/></label></div><div className="store-categories" aria-label="Categorias">{categories.map(name=><button type="button" key={name} className={category===name?'active':''} onClick={()=>setCategory(name)}>{name}</button>)}</div><div className="store-product-grid">{visible.map(itemCard)}</div>{visible.length===0&&<p className="store-empty">Nenhum item encontrado.</p>}</section>}</>:<section className="store-cart"><div className="store-section-title"><div><h2>Seu carrinho</h2><p>Revise seus itens e envie seu pedido.</p></div><button type="button" onClick={showCatalog}>Continuar escolhendo</button></div><div className="store-cart-layout"><div className="store-cart-items">{selected.length?selected.map(item=><article className="store-cart-row" key={key(item)}><div className="store-cart-thumb">{item.imagem?<img src={item.imagem} alt=""/>:<StoreItemIcon type={item.tipo}/>}</div><div><strong>{item.nome}</strong><small>{money(item.valor)} por unidade</small></div><div className="store-product-controls"><button type="button" aria-label={'Diminuir '+item.nome} onClick={()=>setCart({...cart,[key(item)]:Math.max(0,cart[key(item)]-1)})}>−</button><span>{cart[key(item)]}</span><button type="button" aria-label={'Adicionar '+item.nome} disabled={!aberta||(item.tipo==='produto'&&cart[key(item)]>=Number(item.estoque||0))} onClick={()=>setCart({...cart,[key(item)]:cart[key(item)]+1})}>+</button></div><b>{money(Number(item.valor)*cart[key(item)])}</b><label className="store-cart-item-note">Observação para {item.nome}<textarea maxLength={300} rows={2} placeholder="Ex.: sem cebola ou detalhe do serviço" value={itemNotes[key(item)]||''} onChange={event=>setItemNotes({...itemNotes,[key(item)]:event.target.value})}/></label></article>):<p className="store-empty">Seu carrinho está vazio.</p>}</div><aside className="web-checkout"><h2>Finalizar pedido</h2><p>Informe seus dados para a loja entrar em contato.</p><form onSubmit={submit}><div className="web-coupon"
    onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setCouponsOpen(false)}}
    onKeyDown={event=>{if(event.key==='Escape')setCouponsOpen(false)}}>
    <label>Cupom de desconto<input ref={couponField} value={couponInput}
      onFocus={()=>setCouponsOpen(true)} onClick={()=>setCouponsOpen(true)}
      onChange={event=>changeCoupon(event.target.value)} placeholder="Digite o código" maxLength={50}/></label>
    <button type="button" onClick={()=>{setCouponsOpen(false);void applyCoupon()}} disabled={!couponInput.trim()||!selected.length}>Aplicar</button>
    {(couponsOpen||availableCoupons.size>0)&&<div className="store-coupon-options" role="group" aria-label="Cupons disponíveis">
      <div className="store-coupon-heading">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6Zm12 0v2m0 3v2m0 3v2"/>
        </svg>
        <strong>Cupons disponíveis</strong>
      </div>
      {availableCoupons.size ? Array.from(availableCoupons, ([code, promotion])=><button
        key={code} type="button" className="store-coupon-option" data-selected={couponInput.trim()===code} onMouseDown={event=>event.preventDefault()} onClick={()=>{
          couponField.current?.focus()
          changeCoupon(code)
          setCouponsOpen(false)
        }}>
        <span className="store-coupon-details"><strong>{promotion.nome}</strong><code>{code}</code></span>
        <span className="store-coupon-amount"><strong>{Number(promotion.percentual).toLocaleString('pt-BR')}%</strong> de desconto</span>
      </button>) : <p>Nenhum cupom disponível para os itens do carrinho.</p>}
    </div>}
    {couponMessage&&<small role="status">{couponMessage}</small>}
  </div><label>Seu nome<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><label>Telefone<input required minLength={8} maxLength={30} type="tel" value={phone} onChange={e=>setPhone(e.target.value)}/></label><label>Recebimento<select value={deliveryType} onChange={event=>{setDeliveryType(event.target.value as 'RETIRADA'|'ENTREGA');setBairroId('');setNeedsChange(false);setChangeFor('');setPixPaid(false)}}><option value="RETIRADA">Retirar na loja</option><option value="ENTREGA" disabled={!config.aceita_entregas||!bairros.length}>Receber por entrega{!config.aceita_entregas?' · Indisponível':!bairros.length?' · Sem bairros disponíveis':''}</option></select></label>{deliveryType==='ENTREGA'&&<div className="web-delivery-address"><label className="web-delivery-wide">Bairro<select required value={bairroId} onChange={event=>{setBairroId(event.target.value);setNeedsChange(false);setChangeFor('');setPixPaid(false)}}><option value="">Selecione o bairro</option>{bairros.map(bairro=><option key={String(bairro.id)} value={String(bairro.id)}>{bairro.nome} · {money(bairro.taxa)}</option>)}</select>{bairroSelecionado?<small>Taxa de entrega: {money(deliveryFee)}</small>:bairroId?<small role="status">Este bairro não está mais disponível. Escolha outro.</small>:null}</label><label className="web-delivery-wide">Rua ou avenida<input required maxLength={220} autoComplete="address-line1" placeholder="Nome da rua ou avenida" value={deliveryStreet} onChange={event=>setDeliveryStreet(event.target.value)}/></label><label>Número<input required maxLength={30} placeholder="Número ou S/N" value={deliveryNumber} onChange={event=>setDeliveryNumber(event.target.value)}/></label><label>Complemento (opcional)<input maxLength={220} autoComplete="address-line2" placeholder="Casa, apartamento..." value={deliveryComplement} onChange={event=>setDeliveryComplement(event.target.value)}/></label></div>}{config.aceita_agendamento&&config.horarios_semanais?.length===7&&<div className="web-schedule"><label className="store-request-code"><input type="checkbox" checked={scheduled} onChange={event=>{setScheduled(event.target.checked);setScheduledFor('')}}/><span><strong>Agendar pedido</strong><small>Escolha uma data e um horário de funcionamento da loja.</small></span></label>{scheduled&&<label>Data e horário desejados<input type="datetime-local" required min={agoraLoja} value={scheduledFor} onChange={event=>setScheduledFor(event.target.value)} aria-invalid={Boolean(scheduledFor&&!agendamentoValido)}/>{scheduledFor&&!agendamentoValido&&<small className="web-schedule-error" role="alert">Escolha uma data futura dentro dos horários de funcionamento da loja.</small>}</label>}</div>}<label>Forma de pagamento<select required disabled={!paymentChoices.length} value={paymentAvailable?payment:''} onChange={event=>{setPayment(event.target.value);setNeedsChange(false);setChangeFor('');setPixPaid(false)}}><option value="">{paymentChoices.length?'Selecione uma forma':'Nenhuma opção disponível'}</option>
  {paymentChoices.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><small className="web-payment-help">Informe como pretende pagar à loja.</small>{paymentAvailable&&payment==='PIX'&&<label className="store-request-code"><input type="checkbox" required checked={pixPaid} onChange={event=>setPixPaid(event.target.checked)}/><span><strong>Já realizei o pagamento Pix</strong><small>Confirme somente após pagar conforme as instruções da loja. O recebimento ainda será conferido pela loja.</small></span></label>}{paymentAvailable&&payment==='DINHEIRO'&&config.aceita_troco&&<div className="web-change-fields"><label>Precisa de troco?<select value={needsChange?'sim':'nao'} onChange={event=>{setNeedsChange(event.target.value==='sim');setChangeFor('')}}><option value="nao">Não</option><option value="sim">Sim</option></select></label>{needsChange&&<label>Troco para quanto? (R$)<input type="number" inputMode="decimal" required min={total.toFixed(2)} max="9999999999999.99" step="0.01" value={changeFor} onChange={event=>setChangeFor(event.target.value)} placeholder={total.toFixed(2)}/>{changeFor&&Number(changeFor)>=total&&<small>Troco estimado: {money(Math.max(0,Number(changeFor)-total))}</small>}</label>}</div>}<label>Observações<textarea maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label><label className="store-request-code"><input type="checkbox" checked={wantsCode} onChange={event=>setWantsCode(event.target.checked)}/><span><strong>Receber código de entrega</strong><small>Um código de quatro dígitos será solicitado para confirmar a entrega.</small></span></label><div className="store-order-summary" aria-label="Resumo do pagamento">
    <div className="web-checkout-line"><span>Subtotal dos itens</span><strong>{money(originalSubtotal)}</strong></div>
    {checkoutDiscount>0&&<div className="web-checkout-line"><span>Desconto</span><strong>{money(checkoutDiscount)}</strong></div>}
    {deliveryType==='ENTREGA'&&<div className="web-checkout-line">
      <span>Taxa de entrega</span><strong>{bairroSelecionado?money(deliveryFee):'Selecione o bairro'}</strong>
    </div>}
    <div className="web-checkout-total">
      <span>Total a pagar</span><strong>{deliveryType==='ENTREGA'&&!bairroSelecionado?'—':money(total)}</strong>
    </div>
  </div><button className="web-primary" disabled={!selected.length||sending||!aberta||!paymentAvailable||!agendamentoValido||(deliveryType==='ENTREGA'&&!bairroSelecionado)}>{sending?'Enviando...':!aberta?'Loja fechada':'Enviar pedido'}</button></form>{message&&<p className="web-message" role="status">{message}</p>}</aside></div></section>}</div><nav className="store-bottom-nav" aria-label="Navegação da loja"><button type="button" className={view==='inicio'?'active':''} onClick={()=>{setView('inicio');window.scrollTo({top:0,behavior:'smooth'})}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 10 12 3l9 7M5 9v11h14V9M9 20v-6h6v6"/></svg><span>Início</span></button><button type="button" className={view==='promocoes'?'active':''} onClick={()=>{setView('promocoes');window.scrollTo({top:0,behavior:'smooth'})}}><span className="store-promotion-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h9l7 7-9 9-7-7V4Z"/><circle cx="8" cy="8" r="1"/><path d="m11 15 5-5"/></svg>{promocoesAtivas.length>0&&<b aria-label={promocoesAtivas.length+' promoções disponíveis'}>{promocoesAtivas.length}</b>}</span><span>Promoções</span></button><button type="button" className={view==='pedidos'?'active':''} onClick={()=>{setView('pedidos');window.scrollTo({top:0,behavior:'smooth'})}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3ZM8 8h8M8 12h8M8 16h5"/></svg><span>Pedidos</span></button><button type="button" className={view==='carrinho'?'active':''} onClick={()=>{setView('carrinho');window.scrollTo({top:0,behavior:'smooth'})}}><span className="store-cart-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h2l2 11h10l3-8H6"/><circle cx="9" cy="19" r="1"/><circle cx="17" cy="19" r="1"/></svg>{count>0&&<b>{count}</b>}</span><span>Carrinho</span></button></nav></main>
}
