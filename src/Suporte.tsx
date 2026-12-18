import { useEffect, useRef, useState } from 'react'
import { PageHeading } from './PageHeading'
import { formatOrderDate } from './orderDate'
import './Suporte.css'

const priorities={normal:'Normal (não urgente)',alta:'Alta',urgente:'Urgente'} as const
type Ticket = { id:string; assunto:string; solicitante:string; funcao?:string|null; resolvido:boolean; atualizado_em:string; cod_emp:string; empresa?:string; prioridade:keyof typeof priorities; avaliacao?:number|null }
type Message = { id:string; autor:string; equipe:boolean; texto:string; criado_em:string; tem_imagem?:boolean }
type Company = { id:string; nome:string; ativo:boolean; abertos:number }
const base=String(import.meta.env.VITE_API_URL||'/api').replace(/\/$/,'')+'/suporte'

async function request<T>(path:string,options?:RequestInit):Promise<T> {
  const response=await fetch(base+path,{credentials:'include',...options})
  const data=await response.json().catch(()=>null)
  if(!response.ok||!data)throw new Error(data?.mensagem||'Não foi possível conectar ao suporte.')
  return data
}

function mutation(method:string,body:object):RequestInit {
  return {method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}
}

export function useOpenTickets(companyId:string|null,userId?:number) {
  const [revision,setRevision]=useState(0)
  useEffect(()=>{
    const refresh=()=>setRevision(value=>value+1)
    window.addEventListener('support-created',refresh)
    return ()=>window.removeEventListener('support-created',refresh)
  },[])
  const path=companyId&&userId?`/empresas/${encodeURIComponent(companyId)}/chamados?contagem=1&conta=${userId}`:''
  return useSupportData<{total:number}>(path,revision)?.data?.total??0
}
function useSupportData<T>(path:string,revision=0) {
  const [result,setResult]=useState<{path:string;data?:T;error?:string}>()
  useEffect(()=>{
    if(!path)return
    const controller=new AbortController()
    let pending=false
    const refresh=async()=>{
      if(pending)return
      pending=true
      try {
        const data=await request<T>(path,{signal:controller.signal})
        if(!controller.signal.aborted)setResult({path,data})
      }catch(reason){
        if(!controller.signal.aborted){
          const error=reason instanceof Error?reason.message:'Não foi possível carregar o suporte.'
          setResult({path,error})
        }
      }finally{pending=false}
    }
    void refresh()
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refresh()},8000)
    window.addEventListener('focus',refresh)
    return()=>{controller.abort();window.clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[path,revision])
  return result?.path===path?result:undefined
}

type PlanRequest={id:string;cod_emp:string;empresa:string;nome_plano:string;valor:string;tipo_plano:string}
type Oferta={nome:string;preco:string;desconto:string;ativo:boolean;valor:string}
const moedaPlano=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'})
function CatalogoPlanos(){
  const [revision,setRevision]=useState(0)
  const data=useSupportData<{ofertas:Oferta[]}>('/central/ofertas',revision)
  const [editing,setEditing]=useState<Oferta>()
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  async function save(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(!editing||busy)return
    setBusy(true)
    try{
      const saved=await request<Oferta>('/central/ofertas',mutation(editing.nome?'PUT':'POST',{
        ...editing,nome:new FormData(event.currentTarget).get('nome')
      }))
      setNotice(saved.nome+' salvo. Mensalidade de '+moedaPlano.format(Number(saved.valor))+'.')
      setEditing(undefined)
      setRevision(value=>value+1)
    }catch(error){setNotice(error instanceof Error?error.message:'Erro ao salvar plano.')}
    finally{setBusy(false)}
  }
  return <section className="support-plans">
    <header><h2>Catálogo de planos</h2>
      <button type="button" disabled={!!editing} onClick={()=>{setNotice('');setEditing({nome:'',preco:'',desconto:'0',ativo:true,valor:''})}}>+ Novo plano</button>
    </header>
    {notice&&<p role="status">{notice}</p>}
    {data?.error&&<p role="alert">{data.error}</p>}
    {editing&&<form className="offer-editor" onSubmit={save}>
      <label>Nome do plano<input name="nome" required maxLength={60} defaultValue={editing.nome} readOnly={!!editing.nome}/></label>
      <label>Mensalidade (R$)<input type="number" min="0" max="99999999.99" step="0.01" required value={editing.preco} onChange={e=>setEditing({...editing,preco:e.target.value})}/></label>
      <label>Desconto (%)<input type="number" min="0" max="100" step="0.01" required value={editing.desconto} onChange={e=>setEditing({...editing,desconto:e.target.value})}/></label>
      <label><input type="checkbox" checked={editing.ativo} onChange={e=>setEditing({...editing,ativo:e.target.checked})}/> Disponível para novas contratações</label>
      <strong>{moedaPlano.format(Math.round(Number(editing.preco)*100)*(100-Number(editing.desconto))/10000)} / mês</strong>
      <button type="button" disabled={busy} onClick={()=>{setEditing(undefined);setNotice('')}}>Cancelar</button>
      <button type="submit" disabled={busy}>Salvar plano</button>
    </form>}
    {data?.data?.ofertas.map(item=><article key={item.nome}>
      <div><strong>{item.nome}</strong><small>{item.ativo?'Disponível':'Inativo'}</small></div>
      <div><small>Mensalidade</small>{moedaPlano.format(Number(item.preco))}</div>
      <div><small>Desconto de {Number(item.desconto)}%</small><strong>{moedaPlano.format(Number(item.valor))}</strong></div>
      <button type="button" disabled={!!editing} onClick={()=>{setNotice('');setEditing(item)}}>Editar</button>
    </article>)}
  </section>
}

function PlanApprovals(){
  const [catalog,setCatalog]=useState(false)

  const [revision,setRevision]=useState(0)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const queue=useSupportData<{planos:PlanRequest[]}>('/central/planos',revision)
  const plans=queue?.data?.planos??[]
  async function approve(plan:PlanRequest){
    if(busy||!window.confirm('Ativar o plano '+plan.nome_plano+' para '+plan.empresa+'?'))return
    setBusy(true)
    try{
      await request('/central/planos/'+plan.id+'/aprovar',mutation('PATCH',{empresa:plan.cod_emp}))
      setNotice('Plano '+plan.nome_plano+' ativado para '+plan.empresa+'.')
    }catch(error){setNotice(error instanceof Error?error.message:'Erro ao aprovar plano.')}
    finally{setRevision(value=>value+1);setBusy(false)}
  }
  const [search,setSearch]=useState('')
  const term=search.trim().toLocaleLowerCase('pt-BR')
  const filtered=plans.filter(plan=>[plan.empresa,plan.nome_plano,'#'+plan.cod_emp].some(value=>value.toLocaleLowerCase('pt-BR').includes(term)))
  return <>
    <div className="offer-tabs">
      <button aria-pressed={!catalog} onClick={()=>setCatalog(false)}>Solicitações</button>
      <button aria-pressed={catalog} onClick={()=>setCatalog(true)}>Catálogo</button>
    </div>
    {catalog?<CatalogoPlanos/>:<section className="support-plans" aria-label="Solicitações de planos">
    <header>
      <h2>Empresas solicitantes <small>{new Set(filtered.map(plan=>plan.cod_emp)).size}</small></h2>
      <input type="search" aria-label="Pesquisar empresa ou plano" placeholder="Pesquisar empresa ou plano" value={search} onChange={event=>setSearch(event.target.value)}/>
    </header>
    {notice&&<p role="status">{notice}</p>}
    {queue?.error&&<p role="alert">{queue.error}</p>}
    {!queue&&<p>Consultando solicitações…</p>}
    {queue?.data&&!filtered.length&&<p>{term?'Nenhum resultado para esta busca.':'Nenhuma solicitação pendente.'}</p>}
    {filtered.map(plan=><article key={plan.id}>
      <div><small>Empresa #{plan.cod_emp}</small><strong>{plan.empresa}</strong></div>
      <div><small>Plano solicitado</small><strong>{plan.nome_plano}</strong></div>
      <div><small>{plan.tipo_plano}</small><strong>{Number(plan.valor).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</strong></div>
      <button type="button" disabled={busy} onClick={()=>void approve(plan)}>Aprovar plano</button>
    </article>)}
  </section>}
  </>
}

export function TomTicket() {
  const [showPlans,setShowPlans]=useState(location.hash==='#planos')
  useEffect(()=>{
    const navigate=()=>setShowPlans(location.hash==='#planos')
    window.addEventListener('hashchange',navigate)
    return ()=>window.removeEventListener('hashchange',navigate)
  },[])

  const [byKey,setByKey]=useState(false)
  const [showCredential,setShowCredential]=useState(false)
  const [login,setLogin]=useState('')
  const [checking,setChecking]=useState(true)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    request<{login:string}>('/central/sessao',{signal:controller.signal}).then(data=>{
      if(!controller.signal.aborted)setLogin(data.login)
    }).catch(()=>{}).finally(()=>{if(!controller.signal.aborted)setChecking(false)})
    return()=>controller.abort()
  },[])
  async function signIn(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if(busy)return
    const fields=new FormData(event.currentTarget)
    setBusy(true);setError('')
    try{
      const credentials=byKey
        ? {chave_acesso:fields.get('credencial')}
        : {login:fields.get('login'),senha:fields.get('credencial')}
      const session=await request<{login:string}>('/central/login',mutation('POST',credentials))
      setLogin(session.login)
    }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível entrar.')}
    finally{setBusy(false)}
  }
  async function signOut() {
    setError('')
    try{await request('/central/logout',{method:'POST'});setLogin('')}
    catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível sair.')}
  }
  const pending=useSupportData<{planos:PlanRequest[]}>(login&&!showPlans?'/central/planos':'')
  if(checking)return <main className="tomticket-login"><p role="status">Carregando Nexelo TomTicket…</p></main>
  if(login)return <main className="tomticket">
    {error&&<p role="alert" className="support-error">{error}</p>}
    <header className="ticket-bar">
      <h1><img src={import.meta.env.BASE_URL+'favicon.png'} alt=""/>Nexelo TomTicket</h1>
      <nav aria-label="Central de suporte">
        <a href="#chamados" aria-current={!showPlans?'page':undefined}>Chamados</a>
        <a href="#planos" aria-current={showPlans?'page':undefined}>Planos
          {!!pending?.data?.planos.length&&<b>{pending.data.planos.length}</b>}
        </a>
      </nav>
      <div className="ticket-user">
        <span aria-hidden="true">{login.slice(0,1).toUpperCase()}</span>
        <strong title={login}>{login}</strong>
        <button type="button" onClick={()=>void signOut()} aria-label="Sair do TomTicket">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m5-13 5 5-5 5m5-5H9"/></svg>
          Sair
        </button>
      </div>
    </header>
    {showPlans?<PlanApprovals/>:<SuportePage central companyId="" companyName=""/>}
  </main>
  return <main className="tomticket-login">
    <div className="tomticket-login-layout">
      <header className="tomticket-login-brand">
        <img src={`${import.meta.env.BASE_URL}favicon.png`} width="44" height="44" alt=""/>
        <h1>Nexelo<br/>{' '}TomTicket</h1>
        <p>Central de atendimento da equipe Nexelo.</p>
      </header>
      <form className="tomticket-login-form" onSubmit={signIn}>
        <h2>Acessar chamados</h2>
        <div className="tomticket-login-methods" role="group" aria-label="Forma de acesso">
          {[false,true].map(key=><button type="button" key={String(key)} aria-pressed={byKey===key} disabled={busy}
            onClick={()=>{setByKey(key);setShowCredential(false);setError('')}}>{key?'Chave de acesso':'Senha'}</button>)}
        </div>
        {!byKey&&<label>Usuário<input name="login" autoComplete="username" required maxLength={150} placeholder="Seu usuário do TomTicket"/></label>}
        <div className="tomticket-credential">
          <label>{byKey?'Chave de acesso':'Senha'}<input key={String(byKey)} name="credencial" type={showCredential?'text':'password'}
            autoComplete={byKey?'off':'current-password'} required maxLength={200}/></label>
          <button type="button" aria-label={`${showCredential?'Ocultar':'Mostrar'} ${byKey?'chave de acesso':'senha'}`}
            onClick={()=>setShowCredential(value=>!value)}>{showCredential?'Ocultar':'Mostrar'}</button>
        </div>
        {error&&<p role="alert" className="support-error">{error}</p>}
        <button type="submit" className="primary" disabled={busy}>{busy?'Acessando…':'Acessar'}</button>
      </form>
    </div>
  </main>
}

export function SuportePage({companyId,companyName,central=false}:{companyId:string;companyName:string;central?:boolean}) {
  const [revision,setRevision]=useState(0)
  const [selectedCompany,setSelectedCompany]=useState('')
  const [selectedTicket,setSelectedTicket]=useState('')
  const [creating,setCreating]=useState(false)
  const [filter,setFilter]=useState<'abertos'|'resolvidos'|'todos'>('abertos')
  const [search,setSearch]=useState('')
  const companies=useSupportData<{empresas:Company[]}>(central?'/central/empresas':'',revision)
  const companyList=companies?.data?.empresas||[]
  const listPath=central
    ? '/central/chamados'+(selectedCompany?`?empresa=${encodeURIComponent(selectedCompany)}`:'')
    : companyId?`/empresas/${encodeURIComponent(companyId)}/chamados`:''
  const listing=useSupportData<{chamados:Ticket[]}>(listPath,revision)
  const tickets=listing?.data?.chamados||[]
  const term=search.trim().toLocaleLowerCase('pt-BR')
  const visible=tickets.filter(ticket=>!central||(
    (filter==='todos'||ticket.resolvido===(filter==='resolvidos'))&&
    (!term||[ticket.assunto,ticket.solicitante,ticket.empresa,`#${ticket.id}`].some(value=>value?.toLocaleLowerCase('pt-BR').includes(term)))
  ))
  const selected=visible.find(item=>item.id===selectedTicket)||visible[0]
  const refresh=()=>setRevision(value=>value+1)
  return <>
    {!central&&<PageHeading title="Suporte" description={'Fale com a equipe Nexelo sobre '+companyName+'.'}
      actions={companyId&&!creating&&<button type="button" className="heading-button heading-primary" onClick={()=>setCreating(true)}>+ Novo chamado</button>}/>}
    {central&&<div className="support-company">
      <label>Empresa<select value={selectedCompany} onChange={event=>{setSelectedCompany(event.target.value);setSelectedTicket('')}}>
        <option value="">Todas as empresas</option>
        {companyList.map(item=><option key={item.id} value={item.id}>{item.nome} · {item.abertos} em aberto{item.ativo?'':' · Inativa'}</option>)}
      </select></label>
      <label>Situação<select value={filter} onChange={event=>setFilter(event.target.value as typeof filter)}>
        <option value="abertos">Em aberto</option><option value="resolvidos">Resolvidos</option><option value="todos">Todos</option>
      </select></label>
      <label>Buscar chamado<input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Assunto, empresa ou número"/></label>
    </div>}
    {companies?.error&&<p className="support-error" role="alert">{companies.error}</p>}
    {listing?.error&&<p className="support-error" role="alert">{listing.error}</p>}
    <div className="support-workspace" data-composing={!central && creating}>
      <section className="support-panel support-list" aria-label="Lista de chamados">
        <header><h2>Chamados</h2>{central&&listing?.data&&<span className="tomticket-count" aria-label={`${visible.length} chamados encontrados`}>{visible.length}</span>}</header>
        {!listing&&listPath?<p>Carregando chamados…</p>:!visible.length?<p>{listing?.error?'Chamados indisponíveis.':'Nenhum chamado nesta visualização.'}</p>:
          visible.map(ticket=><button type="button" key={ticket.id} aria-current={ticket.id===selected?.id?'true':undefined} onClick={()=>{setCreating(false);setSelectedTicket(ticket.id)}}>
            <strong>{ticket.assunto}</strong>
            <small>#{ticket.id} · {central?ticket.empresa:formatOrderDate(ticket.atualizado_em)}</small>
            <div className="support-ticket-tags"><span data-resolved={ticket.resolvido}>{ticket.resolvido?'Resolvido':'Em aberto'}</span>
              <span data-priority={ticket.prioridade}>{priorities[ticket.prioridade]}</span></div>
          </button>)}
      </section>
      {creating?<NewTicket path={listPath} onCancel={()=>setCreating(false)} onCreated={id=>{setCreating(false);setSelectedTicket(id);refresh();window.dispatchEvent(new Event('support-created'))}}/>:
        selected?<Thread key={selected.id} ticket={selected} central={central} revision={revision} onChange={refresh}/>:
          <section className="support-panel support-empty">{central?<div className="tomticket-empty">
            <span><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11h-9l-5 4v-4H4zM8 9h8m-8 3h5"/></svg></span>
            <h2>Conversa do chamado</h2>
            <p>{listing?.data&&!visible.length?'Nenhum chamado corresponde aos filtros selecionados.':'Selecione um chamado na fila para ler e responder.'}</p>
          </div>:'Abra um chamado para relatar um problema ou tirar uma dúvida.'}</section>}
    </div>
  </>
}

function readAttachment(file:File) {
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result))
    reader.onerror=()=>reject(new Error('Não foi possível ler a imagem.'))
    reader.readAsDataURL(file)
  })
}

function NewTicket({path,onCreated,onCancel}:{path:string;onCreated:(id:string)=>void;onCancel:()=>void}) {
  const [attachment,setAttachment]=useState<File>()
  function attach(file?:File){
    if(!file||saving)return
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>4*1024*1024){
      setError('Envie uma imagem PNG, JPEG ou WebP de até 4 MB.');return
    }
    setError('');setAttachment(file)
  }
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const [priority,setPriority]=useState<keyof typeof priorities>('normal')
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if(!path||saving)return
    const form=new FormData(event.currentTarget)
    setSaving(true);setError('')
    try {
      const imagem=attachment&&await readAttachment(attachment)
      const {id}=await request<{id:string}>(path,mutation('POST',{assunto:form.get('assunto'),texto:form.get('texto'),prioridade:priority,imagem}))
      onCreated(id)
    }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível abrir o chamado.')}
    finally{setSaving(false)}
  }
  return <form className="support-panel support-compose" onSubmit={submit}>
    <header>
      <h2>Novo chamado</h2>
      <label className="support-priority-picker">Prioridade
        <select name="prioridade" value={priority} data-priority={priority} disabled={saving}
          onChange={event=>setPriority(event.target.value as keyof typeof priorities)}>
          {Object.entries(priorities).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>
      </label>
    </header>
    <label>Assunto<input name="assunto" maxLength={140} required placeholder="Ex.: Erro ao salvar um pedido"/></label>
    <label>Descreva o problema<textarea name="texto" rows={5} maxLength={3000} required={!attachment} placeholder="Descreva o problema ou cole uma imagem aqui (Ctrl+V)." onPaste={event=>{
      const file=Array.from(event.clipboardData.files).find(item=>item.type.startsWith('image/'))
      if(file){event.preventDefault();attach(file)}
    }}/></label>
    <div className="support-attachment"><label className="support-file">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 18 5-5 4 4 5-6 4 5"/></svg>
      Anexar foto<input type="file" accept="image/png,image/jpeg,image/webp" disabled={saving} onChange={event=>{attach(event.currentTarget.files?.[0]);event.currentTarget.value=''}}/></label>
      {attachment&&<><span role="status">{attachment.name}</span><button type="button" disabled={saving} onClick={()=>setAttachment(undefined)}>Remover</button></>}
    </div>
    {error&&<p className="support-error" role="alert">{error}</p>}
    <footer><button type="button" onClick={onCancel} disabled={saving}>Cancelar</button><button className="primary" disabled={saving||!path}>{saving?'Enviando…':'Abrir chamado'}</button></footer>
  </form>
}

function Thread({ticket,central,revision,onChange}:{ticket:Ticket;central:boolean;revision:number;onChange:()=>void}) {
  const url=`${central?'/central':''}/chamados/${encodeURIComponent(ticket.id)}`
  const thread=useSupportData<{chamado:Ticket;mensagens:Message[]}>(url,revision)
  const [message,setMessage]=useState('')
  const [attachment,setAttachment]=useState<File>()
  const [rating,setRating]=useState(0)
  const [savedRating,setSavedRating]=useState<number>()
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const scroller=useRef<HTMLDivElement>(null)
  const messages=thread?.data?.mensagens||[]
  const lastId=messages.at(-1)?.id
  const resolved=thread?.data?.chamado.resolvido??ticket.resolvido
  const evaluation=savedRating??thread?.data?.chamado.avaliacao
  useEffect(()=>{
    if(scroller.current)scroller.current.scrollTop=scroller.current.scrollHeight
  },[lastId])
  async function update(closing:boolean) {
    if(saving||(!closing&&!message.trim()&&!attachment))return
    setSaving(true);setError('')
    try{
      if(closing)await request(url+'/situacao',mutation('PATCH',{resolvido:!resolved}))
      else {
        const imagem=attachment&&await readAttachment(attachment)
        await request(url+'/mensagens',mutation('POST',{texto:message.trim(),imagem}))
        setMessage('')
        setAttachment(undefined)
      }
      onChange()
    }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível atualizar o chamado.')}
    finally{setSaving(false)}
  }
  async function submitRating(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if(!rating||saving)return
    setSaving(true);setError('')
    try{
      const result=await request<{avaliacao:number}>(url+'/avaliacao',mutation('POST',{nota:rating}))
      setSavedRating(result.avaliacao)
      onChange()
    }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível enviar a avaliação.')}
    finally{setSaving(false)}
  }
  return <section className="support-panel support-thread">
    <header><div><small>Chamado #{ticket.id}{central&&` · ${[ticket.empresa,ticket.solicitante,ticket.funcao||'Função não informada'].filter(Boolean).join(' · ')}`}</small><h2>{ticket.assunto}</h2>
      <span className="support-priority" data-priority={ticket.prioridade}>{priorities[ticket.prioridade]}</span></div>
      {central&&<button type="button" disabled={saving||!thread?.data} onClick={()=>void update(true)}>{resolved?'Reabrir chamado':'Marcar como resolvido'}</button>}
    </header>
    <div className="support-messages" ref={scroller} role="log" aria-label="Mensagens do chamado">
      {!thread&&<p>Carregando conversa…</p>}
      {thread?.error&&<p className="support-error">{thread.error}</p>}
      {messages.map(item=><article key={item.id} data-own={central===item.equipe}>
        <strong>{item.autor}</strong>{item.texto&&<p>{item.texto}</p>}
        {item.tem_imagem&&<a className="support-image" href={`${base}${url}/mensagens/${item.id}/imagem`} target="_blank" rel="noreferrer" aria-label="Abrir imagem em outra aba">
          <img src={`${base}${url}/mensagens/${item.id}/imagem`} alt="Imagem anexada ao chamado" onLoad={()=>{if(item.id===lastId&&scroller.current)scroller.current.scrollTop=scroller.current.scrollHeight}}/>
        </a>}
        <small>{formatOrderDate(item.criado_em)}</small>
      </article>)}
    </div>
    {error&&<p className="support-error" role="alert">{error}</p>}
    {evaluation&&<p className="support-resolved" role="status">{central?'Avaliação do cliente':'Avaliação enviada'} · {evaluation} de 5 estrelas</p>}
    {resolved?(!central&&thread?.data&&!evaluation?<form className="support-rating" onSubmit={submitRating}>
      <fieldset disabled={saving}>
        <legend>Como foi o atendimento?</legend>
        <div className="support-stars">
          {[1,2,3,4,5].map(value=><label key={value} data-filled={value<=rating}>
            <input type="radio" name={`avaliacao-${ticket.id}`} checked={rating===value} onChange={()=>setRating(value)} aria-label={`${value} ${value===1?'estrela':'estrelas'}`}/>
            <span aria-hidden="true">{value<=rating?'★':'☆'}</span>
          </label>)}
        </div>
      </fieldset>
      <button type="submit" className="primary" disabled={!rating||saving}>{saving?'Enviando…':'Enviar avaliação'}</button>
    </form>:!evaluation&&<p className="support-resolved">Chamado resolvido.</p>):<form className="support-reply" onSubmit={event=>{event.preventDefault();void update(false)}}>
      <div className="support-reply-fields"><label>Mensagem<textarea rows={2} maxLength={3000} value={message} onChange={event=>setMessage(event.target.value)}
        placeholder={central?'Escreva uma resposta':'Escreva para o suporte'}
        onKeyDown={event=>{
          if(event.key!=='Enter'||event.shiftKey||event.nativeEvent.isComposing)return
          event.preventDefault()
          if(!event.repeat&&!saving&&thread?.data&&(message.trim()||attachment))event.currentTarget.form?.requestSubmit()
        }}/></label>
        <div className="support-attachment">
          <label className="support-file">Anexar imagem<input type="file" accept="image/png,image/jpeg,image/webp" disabled={saving} onChange={event=>{
            const file=event.currentTarget.files?.[0]
            event.currentTarget.value=''
            if(!file)return
            if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>4*1024*1024){
              setError('Envie uma imagem PNG, JPEG ou WebP de até 4 MB.');return
            }
            setError('');setAttachment(file)
          }}/></label>
          {attachment&&<><span title={attachment.name}>{attachment.name}</span><button type="button" disabled={saving} onClick={()=>setAttachment(undefined)}>Remover</button></>}
        </div>
      </div>
      <button className="primary" disabled={saving||(!message.trim()&&!attachment)||!thread?.data}>{saving?'Enviando…':'Enviar'}</button>
    </form>}
  </section>
}
