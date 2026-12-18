import {useEffect,useState} from 'react'
import {PageHeading} from './PageHeading'
import './Gerenciador.css'

type User={id:string;nome:string;email:string;cupom:boolean;desconto:boolean}
const options=[['cupom','Aplicar cupom'],['desconto','Desconto manual']] as const
const api=String(import.meta.env.VITE_API_URL||'/api').replace(/\/$/,'')
export function Gerenciador({companyId,store}:{companyId:string;store:string}){
  const url=api+'/app-web/admin/'+encodeURIComponent(companyId)+'/gerenciador'
  const [users,setUsers]=useState<User[]>([])
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState('')
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [query,setQuery]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    fetch(url,{credentials:'include',signal:controller.signal}).then(async response=>{
      const data=await response.json()
      if(!response.ok)throw Error(data.mensagem)
      if(!controller.signal.aborted)setUsers(data.usuarios)
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message)})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return ()=>controller.abort()
  },[url])
  async function save(user:User,key:'cupom'|'desconto'){
    if(busy)return
    const permissions={cupom:user.cupom,desconto:user.desconto,[key]:!user[key]}
    setBusy(user.id);setNotice('');setError('')
    try{
      const response=await fetch(url+'/'+user.id,{method:'PUT',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(permissions)})
      const data=await response.json()
      if(!response.ok)throw Error(data.mensagem)
      setUsers(list=>list.map(item=>item.id===user.id?{...item,...data}:item))
      setNotice('Permissões de '+user.nome+' salvas.')
    }catch(e){setError(e instanceof Error?e.message:'Erro ao salvar permissões.')}
    finally{setBusy('')}
  }
  const filtered=users.filter(user=>(user.nome+' '+user.email).toLowerCase().includes(query.toLowerCase().trim()))
  return <>
    <PageHeading title="Gerenciador" description={'Permissões de venda • '+store}/>
    <section className="panel sales-permissions">
      <header><div><h2>Vender</h2><p>O desconto manual vale para itens e para o total da venda. Promoções automáticas continuam válidas.</p></div>
        <input type="search" aria-label="Buscar usuário" placeholder="Buscar nome ou e-mail" value={query} onChange={e=>setQuery(e.target.value)}/>
      </header>
      <p role="status">{loading?'Carregando usuários…':notice||'Cada alteração é salva automaticamente nesta loja.'}</p>
      {error&&<p role="alert">{error}</p>}
      {!loading&&!error&&!filtered.length&&<p>Nenhum usuário encontrado.</p>}
      {filtered.map(user=><article key={user.id}>
        <div><strong>{user.nome}</strong><small>{user.email}</small></div>
        {options.map(([key,label])=><button type="button" key={key} role="switch" aria-checked={user[key]} aria-label={label+' para '+user.nome} disabled={!!busy} onClick={()=>void save(user,key)}>
          {label}<i aria-hidden="true"/>
        </button>)}
      </article>)}
    </section>
  </>
}
