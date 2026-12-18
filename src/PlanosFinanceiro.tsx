import { useEffect, useState } from 'react'

type Plano = {id:string;nome_plano:string;valor:string;tipo_plano:string;status:string}
type Dados = {planos:Plano[];ofertas:{nome:string;valor:string;preco:string;desconto:string}[];podeContratar:boolean}
const dinheiro = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'})

export function PlanosFinanceiro({empresa}:{empresa:string}) {
  const [dados,setDados]=useState<Dados>()
  const [escolha,setEscolha]=useState('')
  const [mensagem,setMensagem]=useState('')
  const [salvando,setSalvando]=useState(false)
  const url=String(import.meta.env.VITE_API_URL||'/api').replace(/\/$/,'')+'/financeiro/planos/'+encodeURIComponent(empresa)
  useEffect(()=>{
    const controller=new AbortController()
    let pending=false
    const refresh=async()=>{
      if(pending||document.hidden)return
      pending=true
      try{
      const response=await fetch(url,{credentials:'include',signal:controller.signal,cache:'no-store'})
      const result=await response.json()
      if(!response.ok)throw new Error(result.mensagem)
      if(!controller.signal.aborted)setDados(result)
      }catch(error){if(!controller.signal.aborted)setMensagem(error instanceof Error?error.message:'Erro ao consultar planos.')}
      finally{pending=false}
    }
    if(salvando)return
    void refresh()
    const timer=window.setInterval(refresh,8000)
    window.addEventListener('focus',refresh)
    return ()=>{controller.abort();window.clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[url,salvando])
  async function contratar(){
    if(!escolha||salvando)return
    setSalvando(true);setMensagem('')
    try{
      const response=await fetch(url,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({nome:escolha,valor:selecionada?.valor})})
      const plano=await response.json()
      if(!response.ok)throw new Error(plano.mensagem)
      setDados(current=>current&&({...current,planos:[plano,...current.planos]}))
      setEscolha('');setMensagem('Solicitação enviada à equipe Nexelo.')
    }catch(error){setMensagem(error instanceof Error?error.message:'Falha ao contratar plano.')}
    finally{setSalvando(false)}
  }
  async function cancelar(plano:Plano){
    const alvo=plano.status.toUpperCase()==='ATIVO'?'assinatura':'solicitação'
    if(salvando||!window.confirm('Cancelar agora a '+alvo+' do plano '+plano.nome_plano+' desta loja?'))return
    setSalvando(true)
    setMensagem('')
    try{
      const response=await fetch(url+'/'+plano.id+'/cancelar',{method:'PATCH',credentials:'include'})
      const result=await response.json()
      if(!response.ok)throw new Error(result.mensagem)
      setDados(current=>current&&({...current,planos:current.planos.map(item=>item.id===plano.id?result:item)}))
      setMensagem('Cancelamento registrado para o plano '+plano.nome_plano+'.')
    }catch(error){setMensagem(error instanceof Error?error.message:'Falha ao cancelar plano.')}
    finally{setSalvando(false)}
  }
  const ativos=dados?.planos.filter(plano=>plano.status.toUpperCase()==='ATIVO')??[]
  const disponiveis=dados?.ofertas.filter(oferta=>!dados.planos.some(plano=>
    plano.nome_plano.toLowerCase()===oferta.nome.toLowerCase()&&['ATIVO','PENDENTE'].includes(plano.status.toUpperCase())
  ))??[]
  const selecionada=disponiveis.find(oferta=>oferta.nome===escolha)
  const historico=dados?.planos.filter(plano=>plano.status.toUpperCase()!=='ATIVO')??[]
  function linha(plano:Plano){
    return <article key={plano.id} className="plan-row">
        <span className="plan-symbol" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
            <path d="m3 7 9-4 9 4-9 4zm0 5 9 4 9-4M3 17l9 4 9-4"/>
          </svg>
        </span>
        <div><strong>{plano.nome_plano}</strong><small>{plano.tipo_plano.toLowerCase()}</small></div>
        <b>{dinheiro.format(Number(plano.valor))}</b>
        <span className="plan-status" data-status={plano.status.toUpperCase()}>{plano.status.toLowerCase()}</span>
        {dados?.podeContratar&&['ATIVO','PENDENTE'].includes(plano.status.toUpperCase())&&
          <button className="plan-cancel" type="button" disabled={salvando} onClick={()=>void cancelar(plano)}>
            {plano.status.toUpperCase()==='ATIVO'?'Cancelar assinatura':'Cancelar solicitação'}
          </button>}
      </article>
  }
  return <div className="finance-plans">
    {dados&&<section className="panel plan-register plan-current">
      <h2>Plano atual</h2>
      {ativos.length?ativos.map(linha):<p>Nenhuma assinatura ativa nesta loja.</p>}
    </section>}
    {mensagem&&<p className="panel" role="status">{mensagem}</p>}
    {!dados&&!mensagem&&<p role="status">Consultando planos…</p>}
    {dados?.podeContratar&&disponiveis.length>0&&<form className="panel plan-offers" onSubmit={event=>{event.preventDefault();void contratar()}}>
      <h2>Planos disponíveis</h2>
      <div className="plan-options">{disponiveis.map(oferta=>
        <label key={oferta.nome}>
          <input type="radio" name="plano" checked={escolha===oferta.nome} disabled={salvando}
            onChange={()=>{setEscolha(oferta.nome);setMensagem('')}}/>
          <strong>{oferta.nome}</strong>
          {Number(oferta.desconto)>0&&<small><s>{dinheiro.format(Number(oferta.preco))}</s> · {Number(oferta.desconto)}% de desconto</small>}
          <span><b>{dinheiro.format(Number(oferta.valor))}</b> / mês</span>
        </label>
      )}</div>
      <footer>
        <span>{selecionada?'Plano '+selecionada.nome+' · '+dinheiro.format(Number(selecionada.valor))+' por mês':'Selecione um plano para continuar.'}</span>
        <button type="submit" className="primary" disabled={!selecionada||salvando}>{salvando?'Registrando…':'Confirmar contratação'}</button>
      </footer>
    </form>}
    {historico.length>0&&<section className="panel plan-register">
      <h2>Solicitações e histórico ({historico.length})</h2>
      {historico.map(linha)}
    </section>}
  </div>
}
