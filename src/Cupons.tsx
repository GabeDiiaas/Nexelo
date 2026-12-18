import { useEffect, useState } from 'react'
import { TopStoreSelect } from './TopStoreSelect'
import './Cupons.css'
import { PageHeading } from './PageHeading'

type CouponStore={id:string;name:string;active?:boolean}
type CouponCatalog={store:string;products:ItemCupom[];services:ItemCupom[];error?:string}
type TipoCupom = 'produto' | 'servico' | 'geral'
type ItemCupom = { id?: string|number; nome: string; ativo: boolean }
type Cupom = {geral?:boolean; id:string|number; produto_id:string|number|null; produto_nome:string|null; servico_id?:string|number|null; servico_nome?:string|null; servico_ids?:Array<string|number>; produto_ids?:Array<string|number>; nome:string; codigo:string|null; percentual:string|number; data_validade?:string|null; app_web:boolean; vender:boolean; ativo:boolean; destaque_vitrine?:boolean}
const api=String(import.meta.env.VITE_API_URL||'/api').replace(/\/$/,'')
const vazio={id:'',tipo:'produto' as TipoCupom,nome:'',codigo:'',percentual:'',data_validade:'',app_web:true,vender:true,ativo:true,destaque_vitrine:false}
async function requestCoupons(url:string, options:RequestInit = {}) {
  let response: Response
  try {
    response = await fetch(url,{...options,credentials:'include'})
  } catch {
    throw new Error('Não foi possível conectar à API. Verifique a conexão e tente novamente.')
  }
  const result = await response.json().catch(()=>null)
  if (!response.ok || !result) {
    const reason = result?.mensagem || 'A API retornou uma resposta inesperada.'
    const diagnostic = result?.diagnostico
    throw new Error(diagnostic
      ? [reason,diagnostic.causa,`Código ${diagnostic.codigo} · Referência ${diagnostic.referencia}`].join('\n')
      : `${reason} (HTTP ${response.status})`)
  }
  return result
}

export function CuponsPage({companyId,products,services,stores,filterTarget}:{companyId:string;products:ItemCupom[];services:ItemCupom[];stores:CouponStore[];filterTarget:HTMLElement|null}){
  const [items,setItems]=useState<Cupom[]>([]),[form,setForm]=useState(vazio),[editing,setEditing]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[selectedIds,setSelectedIds]=useState<string[]>([])
  const [failure,setFailure] = useState(''), [listAvailable,setListAvailable] = useState(false)
  const [listStore,setListStore]=useState(companyId),[targetStore,setTargetStore]=useState(companyId)
  const [catalog,setCatalog]=useState<CouponCatalog|null>(null)
  const [revision,setRevision]=useState(0)
  const storeName=(id:string)=>stores.find(store=>store.id===id)?.name||'Loja atual'
  const storeOptions=stores.length?stores:[{id:companyId,name:storeName(companyId)}]
  const couponUrl=(id:string)=>`${api}/app-web/admin/${encodeURIComponent(id)}/cupons`
  const url=couponUrl(listStore)
  function refreshList(store=listStore){
    setLoading(true)
    setListAvailable(false)
    setItems([])
    setListStore(store)
    setRevision(current=>current+1)
  }

  useEffect(()=>{
    let active = true
    requestCoupons(url).then(result=>{
      if(active){setItems(result.cupons);setListAvailable(true)}
    }).catch(error=>{if(active)setFailure(error.message)})
      .finally(()=>{if(active)setLoading(false)})
    return ()=>{active=false}
  },[url,revision])

  useEffect(()=>{
    if(!editing||form.tipo==='geral'||targetStore===companyId)return
    const controller=new AbortController()
    const query=`?cod_emp=${encodeURIComponent(targetStore)}`
    const options={signal:controller.signal}
    Promise.all([
      requestCoupons(`${api}/produtos${query}`,options),
      requestCoupons(`${api}/servicos${query}`,options),
    ]).then(([productData,serviceData])=>{
      if(!controller.signal.aborted)setCatalog({store:targetStore,products:productData.produtos,services:serviceData.servicos})
    }).catch(error=>{
      if(!controller.signal.aborted)setCatalog({store:targetStore,products:[],services:[],error:error.message})
    })
    return ()=>controller.abort()
  },[companyId,editing,form.tipo==='geral',targetStore])

  async function save(event:React.FormEvent){
    event.preventDefault()
    if(busy||!storeOptions.some(store=>store.id===targetStore)||catalogPending||catalogError)return
    if (form.tipo==='geral' && !form.codigo.trim()) {setFailure('Informe um código para o cupom geral.');return}
    if (form.tipo!=='geral' && !selectedIds.length) {setFailure('Selecione pelo menos um item.');return}
    setBusy(true)
    setMessage('')
    setFailure('')
    try {
      await requestCoupons(couponUrl(targetStore),{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...form,id:form.id||undefined,...(form.tipo==='geral'?{}:form.tipo==='servico'?{servico_ids:selectedIds}:{produto_ids:selectedIds})})})
      setEditing(false)
      setForm(vazio)
      setSelectedIds([])
      setMessage(`Cupom salvo em ${storeName(targetStore)}.`)
      refreshList(targetStore)
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Não foi possível salvar o cupom.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(item:Cupom){
    if (busy||!window.confirm(`Excluir ${item.nome}?`)) return
    setBusy(true)
    setFailure('')
    setMessage('')
    try {
      await requestCoupons(`${url}/${item.id}`,{method:'DELETE'})
      setMessage('Cupom excluído.')
      refreshList()
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Não foi possível excluir o cupom.')
    } finally {
      setBusy(false)
    }
  }

  const hoje=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Fortaleza',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
  const ativo=(item:Cupom)=>item.ativo&&(!item.data_validade||item.data_validade>=hoje)
  const forService = form.tipo === 'servico'
  const forAll = form.tipo === 'geral'
  const targetCatalog=targetStore===companyId?{products,services}:catalog?.store===targetStore?catalog:null
  const catalogPending=!forAll&&!targetCatalog
  const catalogError=!forAll&&targetCatalog&&'error' in targetCatalog?targetCatalog.error:undefined
  const availableItems = ((forService ? targetCatalog?.services : targetCatalog?.products) || []).filter(item=>item.id && (item.ativo || selectedIds.includes(String(item.id))))
  const allSelected = availableItems.length > 0 && availableItems.every(item=>selectedIds.includes(String(item.id)))

  return <><TopStoreSelect target={filterTarget} options={storeOptions} value={listStore} onChange={store=>{if(busy||editing||store===listStore)return;setMessage('');setFailure('');refreshList(store)}}/><PageHeading className="title coupons-heading" title="Cupons e promoções" description="Configure descontos para produtos ou serviços e escolha onde eles serão aplicados."
    actions={<button type="button" className="heading-button heading-primary" disabled={busy} onClick={()=>{setTargetStore(listStore);setCatalog(null);setForm(vazio);setSelectedIds([]);setMessage('');setFailure('');setEditing(true)}}>+ Novo desconto</button>}/><div className="coupons-page">{!editing&&failure&&<p className="coupons-error" role="alert">{failure}</p>}{message&&<p className="coupons-message" role="status">{message}</p>}<div className="coupons-summary"><div><span>Descontos cadastrados</span><strong>{listAvailable?items.length:'—'}</strong><small>Cupons e promoções</small></div><div><span>Ativos</span><strong>{listAvailable?items.filter(ativo).length:'—'}</strong><small>Disponíveis nos canais escolhidos</small></div></div><section className="coupons-list"><div className="coupons-list-title"><div><h2>Seus descontos</h2><p>Loja: {storeName(listStore)}</p></div><span>{listAvailable?items.length:'—'} {items.length===1?'desconto':'descontos'}</span></div>{loading?<p className="coupons-empty">Carregando descontos...</p>:!listAvailable?<p className="coupons-empty">Lista de descontos indisponível.</p>:items.length===0?<div className="coupons-empty"><div className="coupons-empty-icon">%</div><strong>Nenhum desconto cadastrado</strong><p>Crie uma promoção automática ou um cupom para produtos ou serviços.</p></div>:items.map(item=><article key={String(item.id)}><div className="coupon-amount"><strong>{Number(item.percentual)}%</strong><small>OFF</small></div><div className="coupon-details"><div className="coupon-name"><strong>{item.nome}</strong><span className={ativo(item)?'coupon-status active':'coupon-status'}>{!item.ativo?'Inativo':ativo(item)?'Ativo':'Expirado'}</span></div><p>{item.geral ? 'Todos os produtos e serviços' : item.servico_id
  ? ((item.servico_ids?.length||1)>1?`${item.servico_ids?.length} serviços selecionados`:item.servico_nome)
  : ((item.produto_ids?.length||1)>1?`${item.produto_ids?.length} produtos selecionados`:item.produto_nome)}</p><div className="coupon-tags"><span>{item.codigo?'Código: '+item.codigo:'Aplicado automaticamente'}</span>{item.app_web&&<span>App Web</span>}{item.app_web&&item.destaque_vitrine&&<span>Diálogo na vitrine</span>}{item.vender&&<span>Vender</span>}{item.data_validade&&<span>Válido até {item.data_validade.split('-').reverse().join('/')}</span>}</div></div><div className="coupons-actions"><button type="button" disabled={busy} onClick={()=>{setTargetStore(listStore);setCatalog(null);setSelectedIds(item.geral?[]:(item.servico_id ? item.servico_ids||[item.servico_id] : item.produto_ids||[item.produto_id]).map(String));setMessage('');setFailure('');setForm({id:String(item.id),tipo:item.geral?'geral':item.servico_id?'servico':'produto',nome:item.nome,codigo:item.codigo||'',percentual:String(item.percentual),data_validade:item.data_validade||'',app_web:item.app_web,vender:item.vender,ativo:item.ativo,destaque_vitrine:item.destaque_vitrine??false});setEditing(true)}}>Editar</button><button type="button" disabled={busy} onClick={()=>void remove(item)}>Excluir</button></div></article>)}</section>{editing&&<div className="modal-bg"><div className="modal coupons-modal" role="dialog" aria-modal="true" aria-labelledby="cupom-title"><header><h2 id="cupom-title">{form.id?'Editar desconto':'Novo desconto'}</h2><button type="button" aria-label="Fechar" disabled={busy} onClick={()=>setEditing(false)}>×</button></header><form onSubmit={save}>{failure&&<p className="coupons-error" role="alert">{failure}</p>}<label>Loja<select required value={targetStore} disabled={busy||Boolean(form.id)} onChange={event=>{
  setTargetStore(event.target.value)
  setSelectedIds([])
  setCatalog(null)
  setFailure('')
}}>
  {storeOptions.map(store=><option key={store.id} value={store.id}>{store.name}</option>)}
</select><small>O desconto vale somente para esta loja.</small></label><label>Nome<input required maxLength={120} value={form.nome} onChange={e=>setForm({...form,nome:e.target.value})}/></label><label>Aplicar desconto em<select value={form.tipo} onChange={event=>{
  setForm({...form,tipo:event.target.value as TipoCupom})
  setSelectedIds([])
}}>
  <option value="produto">Produtos</option>
  <option value="servico">Serviços</option>
  <option value="geral">Geral (todos os produtos e serviços)</option>
</select></label>{!forAll&&<fieldset className="coupon-product-picker"><legend>{forService?'Serviços':'Produtos'}</legend>
  <div className="coupon-product-head"><span>{selectedIds.length} selecionado(s)</span>
    <button type="button" disabled={!availableItems.length}
      onClick={()=>setSelectedIds(allSelected?[]:availableItems.map(item=>String(item.id)))}>
      {allSelected?'Desmarcar todos':'Selecionar todos'}
    </button>
  </div>
  <div className="coupon-product-list">
    {availableItems.map(item=>{
      const id = String(item.id)
      return <label key={id}><input type="checkbox" checked={selectedIds.includes(id)}
        onChange={event=>setSelectedIds(event.target.checked?[...selectedIds,id]:selectedIds.filter(value=>value!==id))}/>
        <span>{item.nome}{!item.ativo?' (inativo)':''}</span>
      </label>
    })}
    {catalogPending&&<small role="status">Carregando catálogo da loja...</small>}
    {catalogError&&<small role="alert">{catalogError}</small>}
    {!catalogPending&&!catalogError&&!availableItems.length&&<small>{forService?'Nenhum serviço disponível nesta empresa.':'Nenhum produto disponível nesta empresa.'}</small>}
  </div>
</fieldset>}<label>Desconto (%)<input required type="number" min="0.01" max="100" step="0.01" value={form.percentual} onChange={e=>setForm({...form,percentual:e.target.value})}/></label><label>Válido até (opcional)<input type="date" value={form.data_validade} onChange={e=>setForm({...form,data_validade:e.target.value})}/><small>O desconto vale até o final do dia informado.</small></label><label>Código do cupom {forAll?'(obrigatório)':'(opcional)'}<input required={forAll} maxLength={50} pattern="[A-Za-z0-9_\-]*" value={form.codigo} onChange={e=>setForm({...form,codigo:e.target.value.toUpperCase()})}/><small>{forAll?'O cliente precisa informar esse código no carrinho.':'Sem código, o desconto é aplicado automaticamente.'}</small></label><fieldset className="coupon-channels">
  <legend>Onde aplicar</legend>
  <div className="coupon-channel-grid">
    <label className="coupon-channel">
      <span><strong>App Web</strong><small>Vitrine online</small></span>
      <input type="checkbox" checked={form.app_web} onChange={event=>setForm({
        ...form, app_web:event.target.checked, destaque_vitrine:event.target.checked&&form.destaque_vitrine,
      })}/>
    </label>
    <label className="coupon-channel">
      <span><strong>Vender</strong><small>Tela de vendas</small></span>
      <input type="checkbox" checked={form.vender} onChange={event=>setForm({...form,vender:event.target.checked})}/>
    </label>
  </div>
  {form.app_web&&<label className="coupon-channel coupon-channel-feature">
    <span><strong>Destacar na vitrine</strong><small>Abre um diálogo com a promoção quando o cliente entra.</small></span>
    <input type="checkbox" checked={form.destaque_vitrine} onChange={event=>setForm({...form,destaque_vitrine:event.target.checked})}/>
  </label>}
</fieldset>
<label className="coupon-activation">
  <span><strong>Desconto ativo</strong><small>Disponível nos canais selecionados.</small></span>
  <input type="checkbox" role="switch" checked={form.ativo} onChange={event=>setForm({...form,ativo:event.target.checked})}/>
</label><footer><button type="button" disabled={busy} onClick={()=>setEditing(false)}>Cancelar</button><button className="primary" disabled={busy||catalogPending||Boolean(catalogError)}>{busy?'Salvando...':'Salvar desconto'}</button></footer></form></div></div>}</div></>
}
