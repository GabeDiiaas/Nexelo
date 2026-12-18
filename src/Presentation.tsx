import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import './Presentation.css'

const icons = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  store: 'M4 10v10h16V10M3 10l2-6h14l2 6M3 10h18M9 20v-6h6v6',
  cart: 'M3 4h2l2.5 11h11L21 7H6m2 12h.01m9 0h.01',
  truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-7M6 18h.01M18 18h.01',
  box: 'm3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10',
  people: 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-4m-6-7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm4-3a3 3 0 0 1 0 6',
  chart: 'M4 19V5m0 14h16M8 15l4-4 3 2 5-6m-4 0h4v4',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  check: 'm5 12 4 4L19 6',
  clock: 'M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
} as const
type IconName = keyof typeof icons

function Icon({ name }: { name: IconName }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]}/></svg>
}

const workflows = [
  {label:'Vitrine online',icon:'store',title:'Do pedido ao preparo',copy:'Publique seu catálogo e compartilhe o link da loja. Veja os pedidos chegarem e atualize cada etapa do atendimento.',rows:[['Receber pedido','Vitrine online'],['Iniciar preparo','Fila de pedidos'],['Marcar como pronto','Entrega ou retirada']]},
  {label:'Vendas e gestão',icon:'chart',title:'Da venda ao fechamento',copy:'Registre produtos e serviços no PDV Web. Consulte vendas, comissões e movimentos de caixa na gestão.',rows:[['Registrar venda','PDV Web'],['Acompanhar comissões','Vendas confirmadas'],['Consultar o caixa','Financeiro']]},
  {label:'Entregas',icon:'truck',title:'Do balcão ao endereço do cliente',copy:'Configure bairros e taxas, organize a saída dos pedidos e acompanhe a confirmação de chegada do entregador.',rows:[['Selecionar o bairro','Taxa de entrega'],['Acompanhar a rota','Entregador'],['Confirmar chegada','Acompanhamento do cliente']]},
  {label:'Multilojas',icon:'grid',title:'Cada loja com sua operação',copy:'Alterne entre lojas no mesmo painel para consultar os dados de cada unidade e organizar o acesso da equipe.',rows:[['Selecionar uma loja','Seletor no topo'],['Consultar pedidos','Por unidade'],['Gerenciar acessos','Por usuário']]},
] as const

const features: { icon: IconName; title: string; copy: string }[] = [
  {icon:'store',title:'Catálogo e pedidos online',copy:'Monte o catálogo da vitrine com fotos e preços. Receba pedidos para retirada ou entrega.'},
  {icon:'cart',title:'PDV Web',copy:'Registre vendas de produtos e serviços, aplique cupons e acompanhe os pedidos.'},
  {icon:'truck',title:'Gestão de entregas',copy:'Defina taxas por bairro e acompanhe as etapas da entrega até a chegada.'},
  {icon:'box',title:'Produtos e estoque',copy:'Organize os produtos por categoria e consulte os preços e quantidades da loja.'},
  {icon:'people',title:'Equipe e permissões',copy:'Defina o que cada usuário pode acessar e acompanhe as comissões da equipe.'},
  {icon:'chart',title:'Financeiro e relatórios',copy:'Consulte vendas, pagamentos e movimentações para acompanhar os resultados.'},
]

const plans = [
  {name:'Essencial',price:'49,90',description:'Para quem está começando a organizar a rotina da loja.'},
  {name:'Profissional',price:'89,90',description:'Para operações com equipe e um fluxo maior de pedidos.'},
  {name:'Multilojas',price:'149,90',description:'Para quem acompanha mais de uma unidade.'},
] as const

function Brand() {
  return <a className="nexelo-site-brand" href="/#inicio" aria-label="Nexelo, início">
    <img src={`${import.meta.env.BASE_URL}favicon.png`} width="30" height="30" alt=""/>Nexelo
  </a>
}

function DashboardPreview() {
  const orders = [
    { id:'#1048', client:'Mariana Lima',type:'Entrega',status:'Em preparo',tone:'blue',amount:'R$ 48,00' },
    { id:'#1047', client:'Rafael Souza',type:'Retirada',status:'Pronto',tone:'green',amount:'R$ 72,50' },
    { id:'#1046', client:'Ana Costa',type:'Entrega',status:'Em rota',tone:'violet',amount:'R$ 35,00' },
  ]
  return <figure className="nexelo-dashboard">
    <div className="nexelo-dashboard-top">
      <span><img src={`${import.meta.env.BASE_URL}favicon.png`} width="18" height="18" alt=""/> Nexelo</span>
      <figcaption>Dados ilustrativos</figcaption>
    </div>
    <div className="nexelo-dashboard-layout">
      <aside aria-hidden="true">{(['grid','store','cart','truck','chart'] as const).map(name=><span key={name} data-active={name==='store'}><Icon name={name}/></span>)}</aside>
      <div className="nexelo-dashboard-main">
        <div className="nexelo-dashboard-heading"><strong>Pedidos</strong><span><i/> Loja online</span></div>
        <div className="nexelo-dashboard-metrics">
          <div><span>Pedidos hoje</span><strong>24</strong></div>
          <div><span>Em preparo</span><strong>5</strong></div>
          <div><span>Vendas hoje</span><strong>R$ 862,50</strong></div>
        </div>
        <div className="nexelo-dashboard-orders">
          <div className="nexelo-dashboard-orders-title"><strong>Pedidos recentes</strong><Icon name="clock"/></div>
          {orders.map(order=><div key={order.id} className="nexelo-dashboard-order">
            <span><strong>{order.id}</strong> {order.client}<small>{order.type}</small></span>
            <span className="nexelo-dashboard-status" data-tone={order.tone}>{order.status}</span>
            <strong>{order.amount}</strong>
          </div>)}
        </div>
      </div>
    </div>
  </figure>
}

function AccessForm({plan,onPlanChange}:{plan:string;onPlanChange:(value:string)=>void}) {
  const [summary,setSummary]=useState('')
  const [copyStatus,setCopyStatus]=useState('')
  const output=useRef<HTMLTextAreaElement>(null)
  function prepare(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values=new FormData(event.currentTarget)
    const fields=[['Empresa','company'],['Responsável','contact'],['E-mail','email'],['WhatsApp','phone'],['Segmento','segment'],['Cidade e estado','location'],['Tamanho da equipe','size']]
    setSummary(['Solicitação de teste do Nexelo',...(plan?[`Plano de interesse: ${plan}`]:[]),...fields.map(([label,key])=>`${label}: ${String(values.get(key)||'').trim()}`)].join('\n'))
    setCopyStatus('')
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(summary)
      setCopyStatus('Dados copiados.')
    } catch {
      output.current?.select()
      setCopyStatus('Use a opção de copiar do seu dispositivo.')
    }
  }

  return <form className="nexelo-access-form" onSubmit={prepare}>
    <h3>Dados da empresa</h3>
    <div className="nexelo-access-fields">
      <label>Nome da empresa<input name="company" autoComplete="organization" placeholder="Ex.: Barbearia Central" maxLength={120} required/></label>
      <label>Nome do responsável<input name="contact" autoComplete="name" maxLength={120} required/></label>
      <label>E-mail profissional<input name="email" type="email" autoComplete="email" maxLength={160} required/></label>
      <label>WhatsApp<input name="phone" type="tel" autoComplete="tel" placeholder="(00) 00000-0000" maxLength={30} required/></label>
      <label>Segmento<select name="segment" defaultValue="" required><option value="" disabled>Selecione</option><option>Barbearia e beleza</option><option>Comércio</option><option>Serviços</option><option>Outro</option></select></label>
      <label>Cidade e estado<input name="location" placeholder="Ex.: Fortaleza, CE" maxLength={120} required/></label>
    </div>
    <div className="nexelo-access-fields">
      <label>Tamanho da equipe<select name="size" defaultValue="" required><option value="" disabled>Selecione</option><option>Somente eu</option><option>2 a 5 pessoas</option><option>6 a 15 pessoas</option><option>Mais de 15 pessoas</option></select></label>
      <label>Plano de interesse<select value={plan} onChange={event=>onPlanChange(event.target.value)}><option value="">Ainda estou avaliando</option>{plans.map(item=><option key={item.name}>{item.name}</option>)}</select></label>
    </div>
    <button type="submit" className="nexelo-site-button nexelo-site-primary">Preparar solicitação <Icon name="arrow"/></button>
    {summary&&<div className="nexelo-request-preview">
      <label>Solicitação pronta para copiar<textarea ref={output} value={summary} readOnly rows={5}/></label>
      <button type="button" className="nexelo-site-button nexelo-site-secondary" onClick={()=>void copy()}>Copiar solicitação</button>
      <span role="status">{copyStatus}</span>
    </div>}
  </form>
}

const articles = [
  {
    slug: 'estoque', category: 'Estoque', icon: 'grid',
    title: 'Quando fazer o próximo pedido ao fornecedor?',
    intro: 'Use o ritmo de vendas e o prazo de entrega para definir um ponto de reposição.',
    steps: [
      ['Calcule a saída diária', 'Escolha um produto e some as unidades vendidas nos últimos 30 dias. Se foram 90 unidades, a média é de três por dia. Se a loja ficou sem o produto por alguns dias, use um período em que ele esteve disponível.'],
      ['Conte os dias até a entrega', 'Se o fornecedor leva cinco dias para entregar, você precisa de 15 unidades para cobrir a espera. Para suportar mais dois dias de atraso, reserve outras seis.'],
      ['Marque o ponto de reposição', 'Neste exemplo, faça o pedido quando o saldo chegar a 21 unidades. Esse é o sinal para comprar. A quantidade a comprar depende de quanto tempo você quer cobrir até a próxima reposição.'],
    ],
  },
  {
    slug: 'pedidos', category: 'Vendas online', icon: 'store',
    title: 'Como evitar trocas entre retirada e entrega',
    intro: 'Três conferências simples para a equipe fazer do recebimento à saída do pedido.',
    steps: [
      ['Confira o recebimento', 'Ao abrir o pedido, identifique se o cliente vai buscar ou receber em casa. Para entrega, confira bairro, número e complemento antes de iniciar o preparo.'],
      ['Identifique a embalagem', 'Anote o número do pedido e a modalidade em uma etiqueta visível. Separe as retiradas das entregas em espaços diferentes, mesmo que sejam duas prateleiras do mesmo balcão.'],
      ['Confirme a saída', 'Peça o número do pedido a quem veio buscar e compare com a etiqueta. Se houver mais de um volume, marque cada pacote com a sequência, como 1 de 2 e 2 de 2.'],
    ],
  },
  {
    slug: 'ticket-medio', category: 'Gestão', icon: 'chart',
    title: 'O que o ticket médio revela sobre suas vendas?',
    intro: 'Aprenda a comparar períodos e identificar se a receita mudou pelo volume ou pelo valor das compras.',
    steps: [
      ['Use vendas confirmadas', 'Divida a receita do período pela quantidade de vendas confirmadas. Com R$ 3.000 em 60 vendas, o ticket médio é de R$ 50. Conte cada venda uma vez, mesmo que tenha vários itens.'],
      ['Compare semanas semelhantes', 'Na semana seguinte, 50 vendas de R$ 60 em média também geram R$ 3.000. O ticket cresceu 20%, mas a loja fez dez vendas a menos e a receita ficou igual.'],
      ['Investigue o que mudou', 'Confira quais produtos apareceram juntos e se houve promoções ou mudanças de preço. Antes de repetir uma oferta, compare também os custos e as comissões das vendas.'],
    ],
  },
] as const

function Blog() {
  const slug = new URLSearchParams(window.location.search).get('artigo')
  const article = articles.find(item => item.slug === slug)
  if (article) return <article className="nexelo-blog nexelo-site-shell">
    <a href="/blog">← Voltar ao blog</a>
    <h1>{article.title}</h1>
    <p>{article.intro}</p>
    {article.steps.map(([heading, text]) => <section key={heading}><h2>{heading}</h2><p>{text}</p></section>)}
  </article>
  return <section className="nexelo-blog nexelo-site-shell">
    <h1>Blog Nexelo</h1>
    <p>Guias práticos para o dia a dia da sua loja.</p>
    <div className="nexelo-feature-grid">
      {articles.map(item => <article key={item.slug}>
        <span><Icon name={item.icon}/> {item.category}</span>
        <h2><a href={'/blog?artigo=' + item.slug}>{item.title}</a></h2>
        <p>{item.intro}</p>
        <strong>Ler artigo →</strong>
      </article>)}
    </div>
  </section>
}

export function Presentation({ enter }: { enter: () => void }) {
  const blog = /^\/blog\/?$/.test(window.location.pathname)
  const [workflow,setWorkflow]=useState(0)
  const [plan,setPlan]=useState('')
  const active=workflows[workflow]
  return <main className="nexelo-site" id="inicio">
    <header className="nexelo-site-header">
      <div className="nexelo-site-shell">
        <Brand/>
        <nav aria-label="Navegação da apresentação">
          <a href="/#recursos">Recursos</a>
          <a href="/#como-funciona">Como funciona</a>
          <a href="/#planos">Planos</a>
          <a href="/blog" aria-current={blog ? 'page' : undefined}>Blog</a>
        </nav>
        <div className="nexelo-site-actions">
          <a className="nexelo-site-button nexelo-site-primary" href="/#comece">Teste grátis</a>
          <button type="button" className="nexelo-site-button nexelo-site-secondary" onClick={enter}>Acessar <Icon name="arrow"/></button>
        </div>
      </div>
    </header>

    {blog ? <Blog/> : <>
    <section className="nexelo-hero nexelo-site-shell" aria-labelledby="nexelo-hero-title">
      <div>
        <h1 id="nexelo-hero-title">Sua loja, <em>do pedido ao caixa.</em></h1>
        <p>Receba pedidos pela internet e acompanhe vendas, estoque e equipe no mesmo painel.</p>
        <div className="nexelo-site-actions">
          <a className="nexelo-site-button nexelo-site-primary" href="#comece">Solicitar teste <Icon name="arrow"/></a>
          <a className="nexelo-site-button nexelo-site-secondary" href="#recursos">Ver recursos</a>
        </div>
      </div>
      <DashboardPreview/>
    </section>

    <section className="nexelo-resources nexelo-site-shell" id="recursos">
      <h2>As ferramentas da sua operação</h2>
      <div className="nexelo-feature-grid">{features.map(feature=><article key={feature.title}>
        <span className="nexelo-feature-icon"><Icon name={feature.icon}/></span>
        <h3>{feature.title}</h3><p>{feature.copy}</p>
      </article>)}</div>
    </section>

    <section className="nexelo-workflows" id="como-funciona">
      <div className="nexelo-site-shell">
        <h2>Veja como funciona</h2>
        <div className="nexelo-workflow-tabs" role="group" aria-label="Fluxos do sistema">
          {workflows.map(({label,icon},index)=><button type="button" key={label} aria-pressed={index===workflow}
            onClick={()=>setWorkflow(index)}><Icon name={icon}/>{label}</button>)}
        </div>
        <div className="nexelo-workflow-content" aria-live="polite">
          <div><h3>{active.title}</h3><p>{active.copy}</p></div>
          <ol>{active.rows.map(([title,description],index)=><li key={title}><span aria-hidden="true">{index+1}</span><div><strong>{title}</strong><small>{description}</small></div></li>)}</ol>
        </div>
      </div>
    </section>

    <section className="nexelo-plans nexelo-site-shell" id="planos">
      <h2>Planos para sua operação</h2>
      <div className="nexelo-plan-grid">{plans.map(item=><article key={item.name} data-featured={item.name==='Profissional'}>
        <h3>{item.name}</h3>
        <p>{item.description}</p>
        <div className="nexelo-plan-price"><span>R$</span> <strong>{item.price}</strong><span>/mês</span></div>
        <a className={`nexelo-site-button ${item.name==='Profissional'?'nexelo-site-primary':'nexelo-site-secondary'}`}
          href="#comece" onClick={()=>setPlan(item.name)} aria-label={`Selecionar plano ${item.name}`}>Selecionar plano <Icon name="arrow"/></a>
      </article>)}</div>
    </section>

    <section className="nexelo-start" id="comece">
      <div className="nexelo-site-shell">
        <div><h2>Prepare seu pedido de teste</h2><p>Organize os dados da empresa para compartilhar com a equipe do Nexelo. O formulário gera um resumo para você copiar.</p></div>
        <AccessForm plan={plan} onPlanChange={setPlan}/>
      </div>
    </section>

    </>}
    <footer className="nexelo-site-footer">
      <div className="nexelo-site-shell">
        <div className="nexelo-footer-about">
          <Brand/>
          <p>Software de gestão por assinatura para controlar vendas, estoque, pedidos online e finanças da sua empresa.</p>
          <small>CNPJ 55.895.777/0001-53</small>
        </div>
        <address>
          <strong>Fale com o Nexelo</strong>
          <a href="https://wa.me/5585996139377" target="_blank" rel="noopener noreferrer">WhatsApp (85) 99613-9377</a>
          <a href="mailto:nexelo.oficial@gmail.com">nexelo.oficial@gmail.com</a>
        </address>
      </div>
      <div className="nexelo-site-shell"><small>© 2026 Nexelo</small></div>
    </footer>
  </main>
}
