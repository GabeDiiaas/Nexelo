import { useEffect, useRef, useState } from 'react'
import { TopStoreSelect } from './TopStoreSelect'
import { PageHeading } from './PageHeading'
import './AppWebCatalog.css'

type Store = { id: string; name: string; active?: boolean }
type Product = {
  id: string
  nome: string
  descricao: string
  categoria: string
  valor: string
  estoque: number
  ativo: boolean
  imagem: string | null
}
type ProductForm = Omit<Product,'estoque'> & { estoque: string }
const emptyForm: ProductForm = {id:'',nome:'',descricao:'',categoria:'',valor:'',estoque:'0',ativo:true,imagem:null}
const api = String(import.meta.env.VITE_API_URL || '/api').replace(/\/$/,'')
const currency = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'})

async function request<T>(url:string,options?:RequestInit):Promise<T> {
  const response=await fetch(url,{credentials:'include',...options})
  const data=await response.json().catch(()=>null)
  if(!response.ok||!data)throw new Error(data?.mensagem||'Não foi possível acessar o catálogo.')
  return data
}

export function AppWebCatalogPage({companyId,stores,filterTarget}:{companyId:string;stores:Store[];filterTarget:HTMLElement|null}) {
  const [selected,setSelected]=useState(companyId)
  const store=stores.find(item=>item.id===selected)
  return <>
    <TopStoreSelect target={filterTarget} options={stores} value={selected} onChange={setSelected}/>
    <StoreCatalog key={selected} companyId={selected} storeName={store?.name||'Loja atual'}/>
  </>
}

function StoreCatalog({companyId,storeName}:{companyId:string;storeName:string}) {
  const [products,setProducts]=useState<Product[]>([])
  const [exclusive,setExclusive]=useState(false)
  const [loading,setLoading]=useState(true)
  const [ready,setReady]=useState(false)
  const [savingSource,setSavingSource]=useState(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [search,setSearch]=useState('')
  const [form,setForm]=useState<ProductForm>(emptyForm)
  const [formError,setFormError]=useState('')
  const [saving,setSaving]=useState(false)
  const [readingPhoto,setReadingPhoto]=useState(false)
  const editor=useRef<HTMLDialogElement>(null)
  const url=`${api}/app-web/admin/${encodeURIComponent(companyId)}/catalogo`

  useEffect(()=>{
    const controller=new AbortController()
    request<{produtos:Product[];somente_catalogo_proprio:boolean}>(url,{signal:controller.signal}).then(data=>{
      if(controller.signal.aborted)return
      setProducts(data.produtos)
      setExclusive(data.somente_catalogo_proprio)
      setReady(true)
    }).catch(reason=>{if(!controller.signal.aborted)setError(reason.message)})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return()=>controller.abort()
  },[url])

  async function saveSource(checked:boolean) {
    setSavingSource(true)
    setError('')
    setMessage('')
    try{
      const data=await request<{somente_catalogo_proprio:boolean}>(url+'/fonte',{
        method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({somente_catalogo_proprio:checked}),
      })
      setExclusive(data.somente_catalogo_proprio)
      setMessage('Exibição na vitrine atualizada.')
    }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível salvar a configuração.')}
    finally{setSavingSource(false)}
  }

  function openEditor(product?:Product) {
    setForm(product?{...product,estoque:String(product.estoque)}:emptyForm)
    setFormError('')
    editor.current?.showModal()
  }

  function readPhoto(event:React.ChangeEvent<HTMLInputElement>) {
    const file=event.target.files?.[0]
    event.target.value=''
    if(!file)return
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024){
      setFormError('Use uma imagem JPG, PNG ou WebP de até 2 MB.')
      return
    }
    setFormError('')
    setReadingPhoto(true)
    const reader=new FileReader()
    reader.onload=()=>setForm(current=>({...current,imagem:String(reader.result)}))
    reader.onerror=()=>setFormError('Não foi possível abrir a imagem.')
    reader.onloadend=()=>setReadingPhoto(false)
    reader.readAsDataURL(file)
  }

  async function saveProduct(event:React.FormEvent) {
    event.preventDefault()
    if(saving||readingPhoto)return
    setSaving(true)
    setFormError('')
    try {
      const result=await request<{produto:Product}>(form.id?`${url}/${encodeURIComponent(form.id)}`:url,{
        method:form.id?'PUT':'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...form,valor:form.valor.replace(',','.'),estoque:Number(form.estoque)}),
      })
      setProducts(current=>[...current.filter(product=>product.id!==result.produto.id),result.produto])
      setMessage('Produto salvo no catálogo.')
      editor.current?.close()
    }catch(reason){setFormError(reason instanceof Error?reason.message:'Não foi possível salvar o produto.')}
    finally{setSaving(false)}
  }

  const term=search.trim().toLocaleLowerCase('pt-BR')
  const visible=products.filter(product=>[product.nome,product.categoria].some(value=>value.toLocaleLowerCase('pt-BR').includes(term)))
    .sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'))

  return <>
    <PageHeading title="Catálogo" description={`${storeName} · Produtos do App Web`}
      actions={<button type="button" className="heading-button heading-primary" disabled={!ready} onClick={()=>openEditor()}>+ Novo produto</button>}/>
    <section className="web-catalog-admin">
    {message&&<p role="status" className="web-catalog-message">{message}</p>}
    {error&&<p role="alert" className="web-catalog-error">{error}</p>}
    {ready&&<label className="web-catalog-source">
      <span><strong>Somente produtos do Catálogo na vitrine</strong><small>Oculta os produtos publicados pela tela Produtos e estoque.</small></span>
      <input type="checkbox" role="switch" checked={exclusive} disabled={savingSource} onChange={event=>void saveSource(event.target.checked)}/>
    </label>}
    {loading?<p role="status">Carregando catálogo…</p>:ready&&<>
      {products.length>0&&<label className="web-catalog-search">Buscar produto<input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Nome ou categoria"/></label>}
      {visible.length===0?<p className="web-catalog-empty">{term?'Nenhum produto encontrado.':'Nenhum produto cadastrado neste catálogo.'}</p>:
        <ul className="web-catalog-grid">{visible.map(product=><li key={product.id}>
          {product.imagem?<img src={product.imagem} alt="" loading="lazy"/>:<div className="web-catalog-placeholder" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10"/></svg>
          </div>}
          <div className="web-catalog-product-info">
            <strong>{product.nome}</strong>
            {product.categoria&&<small>{product.categoria}</small>}
            <small>{product.ativo?(product.estoque?product.estoque+' disponível(is)':'Sem estoque'):'Oculto na vitrine'}</small>
          </div>
          <footer><strong>{currency.format(Number(product.valor))}</strong><button type="button" onClick={()=>openEditor(product)} aria-label={`Editar ${product.nome}`}>Editar</button></footer>
        </li>)}</ul>}
    </>}
    <dialog ref={editor} className="web-catalog-dialog" aria-labelledby="web-catalog-dialog-title"
      onCancel={event=>{if(saving||readingPhoto)event.preventDefault()}}>
      <header><h2 id="web-catalog-dialog-title">{form.id?'Editar produto':'Novo produto'}</h2>
        <button type="button" aria-label="Fechar" disabled={saving||readingPhoto} onClick={()=>editor.current?.close()}>×</button>
      </header>
      <form onSubmit={saveProduct}>
        {formError&&<p role="alert" className="web-catalog-error">{formError}</p>}
        <fieldset disabled={saving}>
          <label>Nome<input required maxLength={120} value={form.nome} onChange={event=>setForm({...form,nome:event.target.value})}/></label>
          <label>Categoria<input maxLength={80} value={form.categoria} onChange={event=>setForm({...form,categoria:event.target.value})}/></label>
          <label>Descrição<textarea maxLength={1000} value={form.descricao} onChange={event=>setForm({...form,descricao:event.target.value})}/></label>
          <div className="web-catalog-fields">
            <label>Preço (R$)<input required inputMode="decimal" pattern="[0-9]{1,8}([.,][0-9]{1,2})?" value={form.valor} onChange={event=>setForm({...form,valor:event.target.value})}/></label>
            <label>Quantidade disponível<input required type="number" min={0} max={999999} step={1} value={form.estoque} onChange={event=>setForm({...form,estoque:event.target.value})}/></label>
          </div>
          <label className="catalog-photo-picker">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m3 18 5-5 4 4 5-6 4 5"/></svg>
            <span>{readingPhoto?'Carregando foto…':form.imagem?'Trocar foto':'Adicionar foto (opcional)'}<small>JPG, PNG ou WebP de até 2 MB</small></span>
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={readingPhoto} onChange={readPhoto}/>
          </label>
          {form.imagem&&<div className="web-catalog-preview"><img src={form.imagem} alt="Prévia da foto"/><button type="button" onClick={()=>setForm({...form,imagem:null})}>Remover foto</button></div>}
          <label className="web-catalog-toggle"><input type="checkbox" role="switch" checked={form.ativo} onChange={event=>setForm({...form,ativo:event.target.checked})}/> Exibir na vitrine</label>
        </fieldset>
        <footer><button type="submit" className="primary" disabled={saving||readingPhoto}>{saving?'Salvando…':'Salvar produto'}</button></footer>
      </form>
    </dialog>
    </section>
  </>
}
