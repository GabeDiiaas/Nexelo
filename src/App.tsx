import { PlanosFinanceiro } from './PlanosFinanceiro'
import { useState } from 'react'
import './App.css'
import { useEffect, useMemo, useRef } from 'react'
import QRCode from 'qrcode'
import { Gerenciador } from './Gerenciador'
import { AppWebAdmin, AppWebPublic, PedidosPage, clearAppWebHistory } from './AppWeb'
import { AppWebCatalogPage } from './AppWebCatalog'
import { PageHeading } from './PageHeading'
import { ReportChart } from './ReportChart'
import { SuportePage, useOpenTickets } from './Suporte'
import { Presentation } from './Presentation'
import { CuponsPage } from './Cupons'
import { EntregadorPage } from './Entregador'
import { TaxasEntregaPage } from './TaxasEntrega'
import { TopStoreSelect } from './TopStoreSelect'
import { OperatorIdentity, type Operator } from './OperatorIdentity'
import { pixPayload, validatePixKey, validatePixPayload } from './pix'
type Page='Perfil'|'Gerenciador'|'Visão geral'|'Empresas'|'Funcionários'|'Cargos'|'Funções'|'Usuários'|'Clientes'|'Serviços'|'Produtos e estoque'|'Vendas'|'Minhas vendas'|'Solicitações'|'Extrato'|'Verificação de vendas'|'Planos'|'Caixa e financeiro'|'Pagamentos'|'Relatórios'|'Histórico'|'App Web'|'Catálogo'|'Pedidos'|'Cupons'|'Entregador'|'Taxas de entrega'|'Histórico App Web'|'PDV'|'Suporte'
type Item={id:number;contact?:{email:string;employee:string};name:string;detail:string;value:string;status:string;commission?:string;valueLabel?:string;image?:string|null;clientPhone?:string;clientActivity?:{sales?:number;orders?:number;spent?:number}}
type ScreenPermission={visualizar:boolean;inserir:boolean;editar:boolean;excluir:boolean}
type UserPermissions=Record<Page,ScreenPermission>
type UserAccount={id:number;name:string;email:string;password:string;linkedTo:string;access:string;status:string;permissions:UserPermissions;companyId?:string;companyIds:string[];profileId?:string;profileCode?:string;employeeId?:string;code?:string;userCode?:string}
type Company={id_empresa:string;cod_emp:string;razao_social:string;nome_fantasia:string;cnpj:string;inscricao_estadual:string;inscricao_municipal:string;email:string;telefone:string;celular:string;site:string;cep:string;logradouro:string;numero:string;complemento:string;bairro:string;cidade:string;estado:string;codigo_ibge:string;logo_url:string;regime_tributario:string;observacoes:string;chave_pix:string;imagem:string|null;ativo:boolean}
type ApiClient={total_vendas?:string|number;gasto_vendas?:string|number;id?:string|number;id_cliente?:string|number;nome:string;tipo_pessoa?:string|null;cpf_cnpj?:string|null;email?:string|null;telefone?:string|null;cep?:string|null;endereco?:string|null;numero?:string|null;bairro?:string|null;cidade?:string|null;uf?:string|null;observacoes?:string|null;ativo:boolean}
type ApiProduct={id?:string|number;cod_emp?:string|number|null;cod_prod?:string|null;codigo_barras?:string|null;nome:string;descricao?:string|null;unidade?:string|null;preco_custo:string|number;preco_venda:string|number;estoque?:string|number|null;comissao?:string|number|null;ativo:boolean;imagem?:string|null;cod_categoria?:string|number|null;categoria_nome?:string|null;categoria_descricao?:string|null;empresa_ids?:Array<string|number>;empresa_estoques?:Record<string,string|number>}
type ApiCategory={cod_categoria:string|number;nome:string;descricao?:string|null;cod_emp?:string|number|null;criado_em?:string|null;total_produtos?:string|number}
type SaleCoupon = {geral?: boolean; produto_id: string|number|null; servico_id?: string|number|null; codigo: string|null; percentual: string|number}
const saleCouponMatches = (coupon: SaleCoupon, item: SaleLine) => {
  if (coupon.geral) return Boolean(coupon.codigo)
  const id = item.kind === 'Serviço' ? coupon.servico_id : coupon.produto_id
  return id != null && String(id) === item.sourceId
}
type ApiService={id?:string|number;codigo?:string|null;nome:string;descricao?:string|null;valor:string|number;duracao_minutos?:string|number|null;comissao?:string|number|null;ativo:boolean;cod_categoria?:string|number|null;categoria_nome?:string|null;categoria_descricao?:string|null;empresa_ids?:Array<string|number>}
type ApiAdditional={id?:string|number;cod_adicional:string;nome:string;preco:string|number;ativo:boolean;criado_em?:string|null;atualizado_em?:string|null}
type ApiEmployee={id?:string|number;cargo_id?:string|number|null;nome:string;cpf?:string|null;email?:string|null;telefone?:string|null;data_nascimento?:string|null;data_admissao?:string|null;salario?:string|number|null;endereco?:string|null;ativo:boolean;cod_perfil?:string|number|null;cod_usu?:string|number|null;cargo_nome?:string|null;perfil_nome?:string|null;perfil_codigo?:string|null}
type ApiProfile={id:string|number;cod_fun?:string|null;nome:string;descricao?:string|null;ativo?:boolean}
type ApiPermission={cod_usu:string|number;cod_tela:string|number;codigo_tela?:string|number;visualizar:boolean;inserir:boolean;editar:boolean;excluir:boolean}
type ApiScreen={id:string|number;cod_tela:string|number;cod_usu?:string|null;cod_emp?:string|number|null}
type ApiCompanyAccess={id_empresa:string|number;cod_emp?:string|number|null;nome_fantasia?:string|null;razao_social:string;ativo?:boolean;imagem?:string|null;logo_url?:string|null}
type ApiUser={acesso_ativo?:boolean;id:string|number;nome:string;email:string;cod_emp:string|number;cod_usu?:string|number|null;codigo?:string|null;empresas?:ApiCompanyAccess[];funcionario?:{id:string|number;nome:string;ativo?:boolean}|null;perfil?:{id:string|number;cod_fun?:string|null;nome:string;ativo?:boolean}|null;permissoes?:ApiPermission[]}
type ApiRole={id?:string|number;nome:string;descricao?:string|null;salario_base?:string|number|null;ativo:boolean;cod_cargo?:string|null;criado_em?:string|null}
type ApiPayment={id:string|number;venda_id?:string|number|null;recebido_por:string|number;forma_pagamento:string;valor:string|number;status:string;pago_em?:string|null;criado_em:string;nome?:string|null;nome_funcionario?:string|null;funcionario_id?:string|number|null;cod_perfil?:string|null;nome_perfil?:string|null}
type PaymentEmployee={usuario_id:string|number;cod_usu:string|number;funcionario_id?:string|number|null;nome:string;email:string;perfil_codigo?:string|null;nome_perfil?:string|null;ativo:boolean;saldo_disponivel?:string|number;total_comissoes?:string|number;total_aprovado?:string|number}
type ApiCashbox={id:string|number;nome:string;cod_usu?:string|number;status:'ABERTO'|'FECHADO';saldo_inicial:string|number;saldo_inicial_pix?:string|number|null;saldo_final_informado?:string|number|null;saldo_dinheiro?:string|number;saldo_esperado?:string|number;diferenca_fechamento?:string|number|null;total_entradas?:string|number;total_saidas?:string|number;total_vendas_dinheiro?:string|number;total_trocos?:string|number;aberto_em:string;fechado_em?:string|null;usuario_abertura_nome?:string|null;usuario_fechamento_nome?:string|null;observacoes?:string|null}
type ApiFinancialMovement={id:string|number;caixa_id?:string|number|null;venda_id?:string|number|null;cliente_id?:string|number|null;usuario_id:string|number;tipo:'ENTRADA'|'SAIDA';categoria?:string|null;descricao:string;valor:string|number;forma_pagamento?:string|null;status:'PENDENTE'|'PAGO'|'CANCELADO';vencimento?:string|null;pago_em?:string|null;cancelado_em?:string|null;comprovante_url?:string|null;observacoes?:string|null;criado_em:string;caixa_nome?:string|null;usuario_nome?:string|null;cod_venda?:string|number|null}
type ApiEmployeeSalesReport={cod_usu:string|number;funcionario_id?:string|number|null;funcionario_nome:string;quantidade_vendas:string|number;vendas_confirmadas:string|number;vendas_pendentes:string|number;vendas_recusadas:string|number;valor_registrado:string|number;valor_confirmado:string|number;comissao_confirmada:string|number;caixas_utilizados:string|number;caixas:string}
type SaleDecision='Pendente'|'Confirmada'|'Recusada'
type SaleAdditional={id:string;name:string;price:number;quantity?:number}
type SaleLine={key:string;apiId?:string;sourceId:string;name:string;kind:'Produto'|'Serviço';price:number;quantity:number;commissionValue:number;discount?:number;verificationStatus:SaleDecision;image?:string|null;stock?:number;additionals?:SaleAdditional[]}
export type SaleRecord={id:string;databaseId?:string;companyId:string;clientId:string|null;cashboxId:string|null;total:number;deliveryFee?:number;commission:number;discount:number;change:number;payment:string;client:string;itemCount:number;items:SaleLine[];sellerId:number;sellerName:string;productStatus:SaleDecision|null;serviceStatus:SaleDecision|null;status:string;notes:string|null;createdAt:Date}
type NewSale={clientId:string|null;payment:string;items:SaleLine[];discount:number;change:number;observation:string|null;coupon?:string;channel?:'pdv';pixConfirmed?:boolean;delivery?:{bairro_id:string;endereco:string;taxa_centavos:number}}
function clearSaleDraft(key:string){localStorage.removeItem(key);window.dispatchEvent(new Event('sale-draft-change'))}
type SaleDraft={status:'NAO_ENVIADA';codigo?:string;savedAt:string;cart:SaleLine[];selectedClientId:string;clientSearch:string;payment:string;discountInput:string;cashReceived:string}
type ApiSaleItem={id:string|number;tipo_item:'PRODUTO'|'SERVICO';produto_id?:string|number|null;servico_id?:string|number|null;descricao:string;quantidade:string|number;valor_unitario:string|number;desconto?:string|number;comissao_percentual?:string|number;comissao_valor?:string|number;status_verificacao:string}
type ApiSale={vendedor_nome?:string|null;cliente_nome?:string|null;id:string|number;cod_venda:string|number;cod_emp:string|number;cod_perfil:string|number;cod_usu:string|number;cliente_id?:string|number|null;caixa_id?:string|number|null;valor_venda:string|number;taxa_entrega?:string|number;comissao:string|number;desconto:string|number;troco?:string|number;status:string;forma_pagamento?:string|null;observacoes?:string|null;criado_em:string;itens:ApiSaleItem[]}
type CommissionBalance={total_comissoes:string|number;total_aprovado:string|number;saldo_disponivel:string|number;quantidade_saques_semana?:string|number}
type CommissionRequest={empresa_nome?:string|null;id:string|number;cod_emp:string|number;cod_usu:string|number;valor:string|number;status:'PENDENTE'|'APROVADA'|'RECUSADA';forma_pagamento?:string|null;criado_em:string;atualizado_em?:string|null;funcionario_nome?:string|null;total_comissoes?:string|number;total_aprovado?:string|number;saldo_disponivel?:string|number;quantidade_saques_semana?:string|number}
type EditTarget={page:Page;item?:Item;user?:UserAccount}
const configurablePages:Page[]=['Visão geral','Empresas','Funcionários','Cargos','Usuários','Clientes','Serviços','Produtos e estoque','Vendas','Minhas vendas','Solicitações','Extrato','Verificação de vendas','Caixa e financeiro','Pagamentos','Relatórios','Histórico','Entregador']
const allPages:Page[]=[...configurablePages,'Perfil','Gerenciador','Funções','App Web','Catálogo','Pedidos','Cupons','Taxas de entrega','Histórico App Web','Suporte']
const emptyPermission:ScreenPermission={visualizar:false,inserir:false,editar:false,excluir:false}
const fullPermission:ScreenPermission={visualizar:true,inserir:true,editar:true,excluir:true}
const makePermissions=(entries:Partial<Record<Page,Partial<ScreenPermission>>>={}):UserPermissions=>Object.fromEntries(allPages.map(page=>[page,{...emptyPermission,...entries[page]}])) as UserPermissions
const adminPermissions=makePermissions(Object.fromEntries(allPages.map(page=>[page,fullPermission])) as Partial<Record<Page,ScreenPermission>>)
const pageByCode:Record<string,Page>={'1':'Visão geral','2':'Funcionários','3':'Cargos','4':'Usuários','5':'Clientes','6':'Serviços','7':'Produtos e estoque','8':'Vendas','9':'Caixa e financeiro','10':'Pagamentos','11':'Relatórios','12':'Histórico','13':'Empresas','14':'Minhas vendas','15':'Verificação de vendas','16':'Solicitações','19':'Extrato','20':'Entregador'}
const codeByPage=Object.fromEntries(Object.entries(pageByCode).map(([code,page])=>[page,code])) as Partial<Record<Page,string>>
const permissionsFromApi=(permissions:ApiPermission[]|undefined):UserPermissions=>makePermissions(Object.fromEntries((permissions||[]).flatMap(permission=>{const page=pageByCode[String(permission.codigo_tela??permission.cod_tela)];return page?[[page,{visualizar:Boolean(permission.visualizar),inserir:Boolean(permission.inserir),editar:Boolean(permission.editar),excluir:Boolean(permission.excluir)}]]:[]})) as Partial<Record<Page,ScreenPermission>>)
const apiBaseUrl=String(import.meta.env.VITE_API_URL||'/api').replace(/\/$/,'')
const menu:[string,[Page,string,string?][]][]=[['GERAL',[['Visão geral','▦'],['Perfil','♙']]],['GESTÃO',[['Usuários','♙'],['Gerenciador','⚙'],['Funções','⚙'],['Funcionários','♙'],['Cargos','▤'],['Clientes','♧'],['Serviços','✂'],['Produtos e estoque','◇','Produtos'],['Cupons','%']]],['APP WEB',[['App Web','◎'],['Catálogo','◇'],['PDV','▧','PDV Web'],['Pedidos','▤'],['Entregador','▱'],['Taxas de entrega','◇'],['Histórico App Web','◷','Histórico']]],['FINANCEIRO',[['Vendas','▧','Vender'],['Minhas vendas','◫'],['Solicitações','↗','Saques'],['Extrato','▭'],['Verificação de vendas','✓','Verificações'],['Caixa e financeiro','▱'],['Planos','▭'],['Pagamentos','▭'],['Relatórios','⌁'],['Histórico','◷']]],['SUPORTE',[['Suporte','◇']]]]
const menuIconPaths:Partial<Record<Page,React.ReactNode>>={
  'PDV':<><rect x="3" y="4" width="18" height="15" rx="2"/><path d="M7 8h10M7 12h4M7 16h.01M11 16h.01M15 12v4m-2-2h4"/></>,
  'Histórico App Web':<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  'Taxas de entrega':<><path d="M12 21s7-5.3 7-11a7 7 0 1 0-14 0c0 5.7 7 11 7 11Z"/><circle cx="12" cy="10" r="2"/></>,
  'Entregador':<><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></>,
  'Cupons':<><path d="M4 4h9l7 7-9 9-7-7V4Z"/><circle cx="8" cy="8" r="1"/><path d="m11 15 5-5M11 11h.01M16 15h.01"/></>,
  'Pedidos':<><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3ZM8 8h8M8 12h8M8 16h5"/></>,
  'Suporte':<><path d="M4 5h16v11h-9l-5 4v-4H4zM8 9h8m-8 3h5"/></>,

  'Catálogo':<><path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10"/></>,
  'App Web':<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01M9 13h6M9 16h6"/></>,
  'Visão geral':<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  'Perfil':<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/></>,
  'Gerenciador':<path d="M3 7h5m4 0h9M3 17h9m4 0h5M8 4h4v6H8zM12 14h4v6h-4z"/>,
  'Usuários':<><circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1"/></>,
  'Funções':<><path d="M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></>,
  'Funcionários':<><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-1a7 7 0 0 1 14 0v1M9 16l3 3 3-3"/></>,
  'Cargos':<><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/></>,
  'Clientes':<><circle cx="12" cy="8" r="3.5"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/></>,
  'Serviços':<><circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="m8 8 12 12M8 16 20 4"/></>,
  'Produtos e estoque':<><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9"/></>,
  'Vendas':<><path d="M3 4h2l2 11h10l3-8H6M9 19h.01M17 19h.01"/><circle cx="9" cy="19" r="1"/><circle cx="17" cy="19" r="1"/></>,
  'Minhas vendas':<><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3ZM8 8h8M8 12h8M8 16h4"/></>,
  'Solicitações':<><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M15 15h3M7 6V4h10v2"/></>,
  'Extrato':<><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3ZM8 8h8M8 12h8M8 16h5"/></>,
  'Verificação de vendas':<><rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 4V2h6v2M8 10l1.5 1.5L12 9M14 11h3M8 16h9"/></>,
  'Planos':<><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9h10M7 14h4"/></>,
  'Caixa e financeiro':<><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M7 15h4M16 15h1"/></>,
  'Pagamentos':<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/></>,
  'Relatórios':<><path d="M4 20V4M4 20h17M8 16v-4M12 16V8M16 16v-6M20 16V5"/></>,
  'Histórico':<><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/></>,
}
function MenuIcon({page}:{page:Page}){return <svg className="menu-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{menuIconPaths[page]}</svg>}
const data:Record<string,Item[]>={
'Funcionários':[],
'Cargos':[],
'Funções':[],
'Clientes':[],
'Serviços':[],
'Produtos e estoque':[],
'Caixa e financeiro':[{id:1,name:'Serviços do dia',detail:'Vendas · Cartão e Pix',value:'+ R$ 1.190,00',status:'Entrada'},{id:2,name:'Fornecedor Beauty Pro',detail:'Estoque · Boleto',value:'- R$ 860,00',status:'Saída'},{id:3,name:'Conta de energia',detail:'Despesa fixa · Débito',value:'- R$ 438,50',status:'Saída'}],
  'Pagamentos':[],
  'Extrato':[]}
const initialUsers:UserAccount[]=[]
const initialCompany:Company={id_empresa:'',cod_emp:'',razao_social:'',nome_fantasia:'Barbearia Studio',cnpj:'',inscricao_estadual:'',inscricao_municipal:'',email:'',telefone:'',celular:'',site:'',cep:'',logradouro:'',numero:'',complemento:'',bairro:'',cidade:'',estado:'',codigo_ibge:'',logo_url:'',regime_tributario:'',observacoes:'',chave_pix:'',imagem:null,ativo:true}
const initials=(s?:string|null)=>String(s||'?').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'?').join('')
const currency=(value:string|number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(value)||0)
const downloadCommissionReceipt=async(request:CommissionRequest)=>{
  const{jsPDF}=await import('jspdf')
  const companyName=document.querySelector('.company b')?.textContent?.trim()||'Empresa'
  const approvedAt=new Date(request.atualizado_em||request.criado_em)
  const employee=request.funcionario_nome||`Usuário #${request.cod_usu}`,payment=(request.forma_pagamento||'Não informada').replaceAll('_',' ')
  const pdf=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'})
  pdf.setFillColor(9,105,218);pdf.rect(0,0,210,43,'F')
  pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(11);pdf.text(`NEXELO · ${companyName}`,18,17)
  pdf.setFontSize(23);pdf.text('Comprovante de comissão',18,31)
  pdf.setTextColor(15,23,42);pdf.setFillColor(220,252,231);pdf.roundedRect(18,55,57,10,3,3,'F')
  pdf.setTextColor(21,128,61);pdf.setFontSize(9);pdf.text('SOLICITAÇÃO APROVADA',22,61.5)
  pdf.setTextColor(15,23,42);pdf.setFontSize(31);pdf.text(currency(request.valor),18,84)
  pdf.setDrawColor(219,228,240);pdf.line(18,95,192,95);pdf.line(18,148,192,148)
  const field=(label:string,value:string,x:number,y:number)=>{pdf.setTextColor(100,116,139);pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.text(label,x,y);pdf.setTextColor(15,23,42);pdf.setFont('helvetica','bold');pdf.setFontSize(12);pdf.text(value,x,y+7,{maxWidth:78})}
  field('Solicitação',`#${request.id}`,18,107);field('Funcionário',employee,108,107)
  field('Código do usuário',String(request.cod_usu),18,131);field('Forma de pagamento',payment,108,131)
  field('Empresa',companyName,18,161);field('Data da aprovação',approvedAt.toLocaleString('pt-BR'),108,161)
  pdf.setTextColor(100,116,139);pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.text('Este comprovante registra a aprovação administrativa da solicitação de comissão no sistema Nexelo.',18,190,{maxWidth:174})
  pdf.setDrawColor(219,228,240);pdf.line(18,267,192,267);pdf.setFontSize(8);pdf.text(`Documento gerado em ${new Date().toLocaleString('pt-BR')}`,18,274);pdf.text(`Solicitação #${request.id}`,192,274,{align:'right'})
  pdf.save(`comprovante-comissao-${request.id}.pdf`)
}
const downloadPaymentReceipt=async(payment:ApiPayment)=>{
  const{jsPDF}=await import('jspdf')
  const companyName=document.querySelector('.company b')?.textContent?.trim()||'Empresa'
  const date=new Date(payment.pago_em||payment.criado_em),recipient=payment.nome_funcionario||payment.nome||`Usuário #${payment.recebido_por}`
  const status=['PAGO','CONFIRMADO'].includes(payment.status.toUpperCase())?'PAGAMENTO CONFIRMADO':'PAGAMENTO REGISTRADO'
  const pdf=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'})
  pdf.setFillColor(9,105,218);pdf.rect(0,0,210,43,'F');pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(11);pdf.text(`NEXELO · ${companyName}`,18,17);pdf.setFontSize(22);pdf.text('Comprovante de pagamento',18,31)
  pdf.setTextColor(15,23,42);pdf.setFillColor(220,252,231);pdf.roundedRect(18,55,67,10,3,3,'F');pdf.setTextColor(21,128,61);pdf.setFontSize(9);pdf.text(status,22,61.5)
  pdf.setTextColor(15,23,42);pdf.setFontSize(31);pdf.text(currency(payment.valor),18,84);pdf.setDrawColor(219,228,240);pdf.line(18,95,192,95)
  const field=(label:string,value:string,x:number,y:number)=>{pdf.setTextColor(100,116,139);pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.text(label,x,y);pdf.setTextColor(15,23,42);pdf.setFont('helvetica','bold');pdf.setFontSize(12);pdf.text(value,x,y+7,{maxWidth:78})}
  field('Pagamento',`#${payment.id}`,18,108);field('Recebedor',recipient,108,108);field('Venda vinculada',payment.venda_id?`#${payment.venda_id}`:'Sem venda vinculada',18,133);field('Forma de pagamento',paymentLabel(payment.forma_pagamento),108,133);field('Empresa',companyName,18,158);field('Data do pagamento',Number.isNaN(date.getTime())?'Não informada':date.toLocaleString('pt-BR'),108,158)
  pdf.setDrawColor(219,228,240);pdf.line(18,267,192,267);pdf.setTextColor(100,116,139);pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.text(`Documento gerado em ${new Date().toLocaleString('pt-BR')}`,18,274);pdf.text(`Pagamento #${payment.id}`,192,274,{align:'right'});pdf.save(`comprovante-pagamento-${payment.id}.pdf`)
}
const shareSaleReceipt=async(sale:SaleRecord,company:string,share=true)=>{
  const {saleReceipt}=await import('./saleReceipt')
  const pdf=saleReceipt(sale,company)
  const blob=pdf.output('blob'),file=new File([blob],`comprovante-venda-${sale.id}.pdf`,{type:'application/pdf'});if(share){try{if(navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({title:`Comprovante da venda #${sale.id}`,files:[file]});return}}catch{}}pdf.save(`comprovante-venda-${sale.id}.pdf`)
}
const startOfWeek=(date:Date)=>{const result=new Date(date.getFullYear(),date.getMonth(),date.getDate()),offset=result.getDay()===0?6:result.getDay()-1;result.setDate(result.getDate()-offset);return result}
const saleLineUnitPrice=(line:SaleLine)=>line.price+(line.additionals||[]).reduce((sum,additional)=>sum+additional.price*(additional.quantity??1),0)
const saleLineDescription=(line:SaleLine)=>line.additionals?.length?`${line.name} + ${line.additionals.map(additional=>
  (additional.quantity??1)>1?`${additional.quantity}× ${additional.name}`:additional.name).join(' + ')}`:line.name
const clientId=(client:ApiClient)=>client.id_cliente??client.id
const clientItem=(client:ApiClient,index=0):Item=>{
  const city=[client.cidade,client.uf].filter(Boolean).join('/')
  const detail=[client.telefone,client.email,city].filter(Boolean).join(' · ')||'Sem dados de contato'
  const document=client.cpf_cnpj||((client.tipo_pessoa||'').trim()==='J'?'Pessoa jurídica':'Pessoa física')
  return {id:Number(clientId(client)??index+1),name:client.nome?.trim()||'Cliente sem nome',detail,value:document,status:client.ativo===false?'Inativo':'Ativo',clientPhone:client.telefone||'',clientActivity:{sales:client.total_vendas==null?undefined:Number(client.total_vendas),spent:client.gasto_vendas==null?undefined:Number(client.gasto_vendas)}}
}
const productItem=(product:ApiProduct,index=0):Item=>{
  const commission=Number(product.comissao??0)
  const stock=Number(product.estoque??0).toLocaleString('pt-BR',{maximumFractionDigits:2})
  return {id:Number(product.id??index+1),name:product.nome,detail:[product.categoria_nome||'Sem categoria',product.cod_prod,product.codigo_barras,product.unidade,`Estoque: ${stock}`].filter(Boolean).join(' · '),value:currency(product.preco_venda),status:product.ativo?'Ativo':'Inativo',commission:currency(commission),image:product.imagem}
}
const roleItem=(role:ApiRole,index=0):Item=>({id:Number(role.id??index+1),name:role.nome,detail:[role.cod_cargo,role.descricao].filter(Boolean).join(' · ')||'Sem descrição',value:currency(role.salario_base??0),valueLabel:'Salário base',status:role.ativo?'Ativo':'Inativo'})
const functionItem=(profile:ApiProfile,index=0):Item=>({id:Number(profile.id??index+1),name:profile.nome,detail:[profile.cod_fun,profile.descricao].filter(Boolean).join(' · ')||'Sem descrição',value:profile.cod_fun||'Sem código',valueLabel:'Código da função',status:profile.ativo===false?'Inativo':'Ativo'})
const imageFileToDataUrl=(file:File)=>new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Não foi possível ler a imagem'));reader.readAsDataURL(file)})
const serviceItem=(service:ApiService,index=0):Item=>{
  const commission=Number(service.comissao??0)
  return {id:Number(service.id??index+1),name:service.nome,detail:[service.categoria_nome?`Categoria: ${service.categoria_nome}`:null,service.codigo,service.duracao_minutos!=null?`${service.duracao_minutos} min`:null].filter(Boolean).join(' · ')||'Sem detalhes informados',value:currency(service.valor),status:service.ativo?'Ativo':'Inativo',commission:currency(commission)}
}
const additionalItem=(additional:ApiAdditional,index=0):Item=>({id:Number(additional.id??index+1),name:additional.nome,detail:additional.cod_adicional,value:currency(additional.preco),status:additional.ativo?'Ativo':'Inativo'})
const employeeItem=(employee:ApiEmployee,index=0):Item=>({id:Number(employee.id??index+1),name:employee.nome,detail:[employee.cargo_nome,employee.telefone,employee.email].filter(Boolean).join(' · ')||'Sem contato informado',value:employee.salario==null?'Salário não informado':currency(employee.salario),status:employee.ativo?'Ativo':'Inativo'})
const paymentItem=(payment:ApiPayment,index=0):Item=>{
  const date=payment.pago_em||payment.criado_em
  const formattedDate=date&&!Number.isNaN(Date.parse(date))?new Date(date).toLocaleDateString('pt-BR'):'Data não informada'
  const normalizedStatus=payment.status.toUpperCase(),status=['PAGO','CONFIRMADO'].includes(normalizedStatus)?'Pago':normalizedStatus==='CANCELADO'?'Cancelado':normalizedStatus==='ESTORNADO'?'Estornado':'Pendente'
  return {id:Number(payment.id??index+1),name:payment.nome_funcionario||payment.nome||`Usuário #${payment.recebido_por}`,detail:[payment.forma_pagamento,payment.venda_id?`Venda #${payment.venda_id}`:null,formattedDate,payment.nome_perfil].filter(Boolean).join(' · '),value:currency(payment.valor),status}
}
const userFromApi=(user:ApiUser):UserAccount=>{
  const access=user.perfil?.nome||'Sem perfil'
  const companyIds=(user.empresas||[]).map(company=>String(company.id_empresa))
  if(!companyIds.length&&user.cod_emp!=null)companyIds.push(String(user.cod_emp))
  return {id:Number(user.id),name:user.nome,email:user.email,password:'',linkedTo:user.funcionario?`Funcionário · ${user.funcionario.nome}`:'Sem vínculo',access,status:user.acesso_ativo===false?'Inativo':'Ativo',permissions:access==='Administrador'?adminPermissions:permissionsFromApi(user.permissoes),companyId:String(user.cod_emp),companyIds,profileId:user.perfil?String(user.perfil.id):undefined,profileCode:user.perfil?.cod_fun||undefined,employeeId:user.funcionario?String(user.funcionario.id):undefined,code:user.codigo||undefined,userCode:user.cod_usu==null?undefined:String(user.cod_usu)}
}
const saleScope=(companyId:string,userCode:string|number)=>`cod_emp=${encodeURIComponent(companyId)}&cod_usu=${encodeURIComponent(String(userCode))}`
const paymentCode=(payment:string)=>payment==='Dinheiro'?'DINHEIRO':payment==='Cartão de débito'?'CARTAO_DEBITO':payment==='Cartão de crédito'?'CARTAO_CREDITO':'PIX'
const paymentLabel=(payment?:string|null)=>payment==='DINHEIRO'?'Dinheiro':payment==='CARTAO_DEBITO'?'Cartão de débito':payment==='CARTAO_CREDITO'?'Cartão de crédito':payment==='PIX'?'Pix':payment||'Não informado'
const categoryDecision=(items:ApiSaleItem[],type:'PRODUTO'|'SERVICO'):SaleDecision|null=>{
  const statuses=items.filter(item=>item.tipo_item===type).map(item=>item.status_verificacao.toUpperCase())
  if(!statuses.length)return null
  if(statuses.some(status=>status==='PENDENTE'))return 'Pendente'
  if(statuses.every(status=>status==='RECUSADA'))return 'Recusada'
  return 'Confirmada'
}
const saleFromApi=(sale:ApiSale,knownUsers:UserAccount[],knownClients:ApiClient[]):SaleRecord=>{
  const sellerId=Number(sale.cod_usu),clientIdValue=sale.cliente_id==null?null:String(sale.cliente_id),rawNotes=sale.observacoes||null
  const payment=sale.forma_pagamento?paymentLabel(sale.forma_pagamento):rawNotes?.match(/Forma de pagamento:\s*([^;]+)/i)?.[1]?.trim()||'Não informado'
  const notes=sale.forma_pagamento?rawNotes:rawNotes?.replace(/^Forma de pagamento:\s*[^;]+(?:;\s*Pagamento Pix confirmado manualmente:\s*(?:Sim|Não))?\s*$/i,'').trim()||null
  const apiItems=Array.isArray(sale.itens)?sale.itens:[]
  const saleItems:SaleLine[]=apiItems.map(item=>{const quantity=Number(item.quantidade)||0,legacyPercent=Number(item.comissao_percentual)||0,fixedTotal=Number(item.comissao_valor)||0,itemDiscount=Number(item.desconto)||0;return {key:`${item.tipo_item.toLowerCase()}-${item.id}`,apiId:String(item.id),sourceId:String(item.tipo_item==='PRODUTO'?item.produto_id:item.servico_id),name:item.descricao+(itemDiscount>0?` · Desconto ${currency(itemDiscount)}`:''),kind:item.tipo_item==='PRODUTO'?'Produto':'Serviço',price:Number(item.valor_unitario)||0,quantity,discount:itemDiscount,commissionValue:quantity>0&&fixedTotal>0?fixedTotal/quantity:(Number(item.valor_unitario)||0)*legacyPercent/100,verificationStatus:item.status_verificacao.toUpperCase()==='CONFIRMADA'?'Confirmada':item.status_verificacao.toUpperCase()==='RECUSADA'?'Recusada':'Pendente'}})
  return {id:String(sale.cod_venda),databaseId:String(sale.id),companyId:String(sale.cod_emp),clientId:clientIdValue,cashboxId:sale.caixa_id==null?null:String(sale.caixa_id),total:Number(sale.valor_venda)||0,deliveryFee:Number(sale.taxa_entrega)||0,commission:Number(sale.comissao)||0,discount:Number(sale.desconto)||0,change:Number(sale.troco)||0,payment,client:knownClients.find(client=>String(clientId(client))===clientIdValue)?.nome||(clientIdValue?`Cliente #${clientIdValue}`:'Consumidor final'),itemCount:saleItems.reduce((sum,item)=>sum+item.quantity,0),items:saleItems,sellerId,sellerName:knownUsers.find(user=>String(user.userCode)===String(sellerId))?.name||`Usuário #${sellerId}`,productStatus:categoryDecision(apiItems,'PRODUTO'),serviceStatus:categoryDecision(apiItems,'SERVICO'),status:sale.status,notes,createdAt:new Date(sale.criado_em)}
}
export default function App(){
  const [credentialPrompt,setCredentialPrompt]=useState<{message:string;resolve:(value:string|null)=>void}|null>(null)
  const requestCredential=(message:string)=>new Promise<string|null>(resolve=>setCredentialPrompt({message,resolve}))
  const [entryLoading,setEntryLoading]=useState(false)
  useEffect(()=>{if(!entryLoading)return;const timer=window.setTimeout(()=>setEntryLoading(false),1000);return()=>window.clearTimeout(timer)},[entryLoading])
  const [userEditContext,setUserEditContext]=useState<{companyId:string;profiles:ApiProfile[];employees:ApiEmployee[];screens:ApiScreen[]}|null>(null)
  const [userListRevision,setUserListRevision]=useState(0)
  const [topStoreTarget,setTopStoreTarget]=useState<HTMLDivElement|null>(null)
  const [managerStore,setManagerStore]=useState('')
  const [catalogCompany,setCatalogCompany]=useState('')
  const [catalogRevision,setCatalogRevision]=useState(0)
  const [catalogView,setCatalogView]=useState<{key:string;products:ApiProduct[];categories:ApiCategory[];services:ApiService[];additionals:ApiAdditional[];clients:ApiClient[];employees:ApiEmployee[];error:string;loading:boolean}>({key:'',products:[],categories:[],services:[],additionals:[],clients:[],employees:[],error:'',loading:false})
  const [collapsedProfileOpen,setCollapsedProfileOpen]=useState(false)
  const [salesCompanyFilter,setSalesCompanyFilter]=useState('todas')
  const [financeRevision,setFinanceRevision]=useState(0)
  const[page,setPage]=useState<Page>('Visão geral'),[open,setOpen]=useState(false),[search,setSearch]=useState(''),[modal,setModal]=useState(false),[companyModal,setCompanyModal]=useState(false),[editingCompany,setEditingCompany]=useState<Company|null>(null),[productModal,setProductModal]=useState(false),[editingProduct,setEditingProduct]=useState<ApiProduct|null>(null),[products,setProducts]=useState<ApiProduct[]>([]),[productsLoading,setProductsLoading]=useState(true),[productsError,setProductsError]=useState(''),[company,setCompany]=useState<Company>(initialCompany),[toast,setToast]=useState(''),[items,setItems]=useState(data),[clientsLoading,setClientsLoading]=useState(true),[clientsError,setClientsError]=useState(''),[users,setUsers]=useState(initialUsers),[editing,setEditing]=useState<EditTarget|null>(null),[sessionUserId,setSessionUserId]=useState<number|null>(null),[sessionUserCode,setSessionUserCode]=useState<string|null>(null),[sessionCompanyId,setSessionCompanyId]=useState<string|null>(null),[loginError,setLoginError]=useState(''),[authChecking,setAuthChecking]=useState(true)
  const[publicView,setPublicView]=useState<'presentation'|'login'>(()=>/^\/(login|entrar)\/?$/i.test(window.location.pathname)?'login':'presentation')
  const[imagePreview,setImagePreview]=useState<{src:string;alt:string}|null>(null)
  const[categories,setCategories]=useState<ApiCategory[]>([]),[categoriesLoading,setCategoriesLoading]=useState(true),[categoriesError,setCategoriesError]=useState(''),[categoryManagerOpen,setCategoryManagerOpen]=useState(false),[editingCategory,setEditingCategory]=useState<ApiCategory|null>(null)
  const[darkTheme,setDarkTheme]=useState(()=>localStorage.getItem('b3digital-theme')==='dark')
  const[sidebarWidth,setSidebarWidth]=useState(()=>{const saved=Number(localStorage.getItem('b3digital-sidebar-width'));return Number.isFinite(saved)&&saved>=210&&saved<=360?saved:244})
  const[sidebarCollapsed,setSidebarCollapsed]=useState(()=>localStorage.getItem('nexelo-sidebar-collapsed')==='true')
  useEffect(()=>{if(sessionCompanyId)sessionStorage.setItem('nexelo-active-company',sessionCompanyId);else sessionStorage.removeItem('nexelo-active-company')},[sessionCompanyId])
  useEffect(()=>{sessionStorage.setItem('nexelo-company-users',JSON.stringify(users))},[users])
  const[mobileLayout,setMobileLayout]=useState(()=>window.matchMedia('(max-width: 720px)').matches)
  const[expandedMenuGroups,setExpandedMenuGroups]=useState<Record<string,boolean>>(()=>{const defaults={GERAL:true,'GESTÃO':true,'APP WEB':true,FINANCEIRO:true};try{return {...defaults,...JSON.parse(localStorage.getItem('nexelo-menu-groups')||'{}')}}catch{return defaults}})
  const[clientModal,setClientModal]=useState(false),[editingClient,setEditingClient]=useState<ApiClient|null>(null),[clients,setClients]=useState<ApiClient[]>([])
  const[serviceModal,setServiceModal]=useState(false),[editingService,setEditingService]=useState<ApiService|null>(null),[services,setServices]=useState<ApiService[]>([]),[servicesLoading,setServicesLoading]=useState(true),[servicesError,setServicesError]=useState('')
  const[additionalModal,setAdditionalModal]=useState(false),[editingAdditional,setEditingAdditional]=useState<ApiAdditional|null>(null),[additionals,setAdditionals]=useState<ApiAdditional[]>([]),[additionalsLoading,setAdditionalsLoading]=useState(true),[additionalsError,setAdditionalsError]=useState('')
  const[employeeModal,setEmployeeModal]=useState(false),[editingEmployee,setEditingEmployee]=useState<ApiEmployee|null>(null),[employees,setEmployees]=useState<ApiEmployee[]>([]),[employeesLoading,setEmployeesLoading]=useState(true),[employeesError,setEmployeesError]=useState('')
  const[roleModal,setRoleModal]=useState(false),[editingRole,setEditingRole]=useState<ApiRole|null>(null),[roles,setRoles]=useState<ApiRole[]>([]),[rolesLoading,setRolesLoading]=useState(true),[rolesError,setRolesError]=useState('')
  const[sales,setSales]=useState<SaleRecord[]>([]),[salesLoading,setSalesLoading]=useState(false),[salesError,setSalesError]=useState('')

  useEffect(()=>{if(sessionUserId===null||!sessionCompanyId||!sessionUserCode)return;let active=true;fetch(`${apiBaseUrl}/extrato?cod_emp=${encodeURIComponent(sessionCompanyId)}&cod_usu=${encodeURIComponent(sessionUserCode)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {extrato?:Array<{id:string|number;usuario_nome?:string;cod_usu:string|number;quantidade:string|number;valor:string|number;data_saque:string;observacao?:string|null}>;mensagem?:string};if(!response.ok||!Array.isArray(result.extrato))throw new Error(result.mensagem||'Não foi possível consultar o extrato');return result.extrato}).then(entries=>{if(active)setItems(current=>({...current,Extrato:entries.map((entry,index)=>({id:Number(entry.id)||index+1,name:entry.usuario_nome||`Usuário #${entry.cod_usu}`,detail:[`Quantidade: ${entry.quantidade}`,new Date(entry.data_saque).toLocaleString('pt-BR'),entry.observacao].filter(Boolean).join(' · '),value:currency(entry.valor),status:'Saque aprovado'}))}))}).catch(()=>{if(active)setItems(current=>({...current,Extrato:[]}))});return()=>{active=false}},[sessionUserId,sessionCompanyId,sessionUserCode])
  const[payments,setPayments]=useState<ApiPayment[]>([]),[paymentEmployees,setPaymentEmployees]=useState<PaymentEmployee[]>([]),[paymentModal,setPaymentModal]=useState(false),[paymentsLoading,setPaymentsLoading]=useState(true),[paymentsError,setPaymentsError]=useState('')
  const[cashboxes,setCashboxes]=useState<ApiCashbox[]>([]),[financialMovements,setFinancialMovements]=useState<ApiFinancialMovement[]>([]),[employeeSalesReport,setEmployeeSalesReport]=useState<ApiEmployeeSalesReport[]>([]),[financeLoading,setFinanceLoading]=useState(true),[financeError,setFinanceError]=useState(''),[financeModal,setFinanceModal]=useState(false),[editingMovement,setEditingMovement]=useState<ApiFinancialMovement|null>(null),[cashboxModal,setCashboxModal]=useState<{mode:'open'|'close';cashbox?:ApiCashbox}|null>(null)
  const[profiles,setProfiles]=useState<ApiProfile[]>([]),[functionModal,setFunctionModal]=useState(false),[editingFunction,setEditingFunction]=useState<ApiProfile|null>(null),[functionsLoading,setFunctionsLoading]=useState(true),[functionsError,setFunctionsError]=useState(''),[companies,setCompanies]=useState<ApiCompanyAccess[]>([]),[permissionScreens,setPermissionScreens]=useState<ApiScreen[]>([]),[userPermissions,setUserPermissions]=useState<Record<string,UserPermissions>>({}),[usersLoading,setUsersLoading]=useState(false),[usersError,setUsersError]=useState('')
  const[commissionRequests,setCommissionRequests]=useState<CommissionRequest[]>([]),[commissionBalance,setCommissionBalance]=useState<CommissionBalance|null>(null),[commissionRequestsLoading,setCommissionRequestsLoading]=useState(true),[commissionRequestsError,setCommissionRequestsError]=useState(''),[commissionRequestModal,setCommissionRequestModal]=useState(false),[commissionAdjustmentModal,setCommissionAdjustmentModal]=useState(false)
  const[notificationPromptDismissed,setNotificationPromptDismissed]=useState(false),[notificationPromptOpen,setNotificationPromptOpen]=useState(false),[notificationsEnabled,setNotificationsEnabled]=useState(false)
  const knownPendingSales=useRef<Set<string>|null>(null),knownPendingRequests=useRef<Set<string>|null>(null),knownOwnSaleStates=useRef<Map<string,string>|null>(null),sessionPermissions=useRef<UserPermissions|null>(null)
  const currentUser=users.find(user=>user.id===sessionUserId)
  const [profilePhoto,setProfilePhoto]=useState<{userId:number;url:string|null}|null>(null)
  const avatarUrl=profilePhoto?.userId===sessionUserId?profilePhoto.url:null
  useEffect(()=>{
    if(sessionUserId===null)return
    const controller=new AbortController()
    fetch(`${apiBaseUrl}/auth/foto`,{credentials:'include',signal:controller.signal})
      .then(async response=>{
        if(!response.ok)return
        const {foto}=await response.json() as {foto:string|null}
        if(!controller.signal.aborted)setProfilePhoto(current=>current?.userId===sessionUserId?current:{userId:sessionUserId,url:foto})
      }).catch(()=>{})
    return()=>controller.abort()
  },[sessionUserId])
  useEffect(()=>{setManagerStore('');setCatalogCompany(sessionCompanyId||'')},[sessionCompanyId])
  useEffect(()=>{
    if(!sessionCompanyId||!catalogCompany||catalogCompany===sessionCompanyId||!['Produtos e estoque','Serviços','Clientes','Funcionários'].includes(page))return
    let active=true
    const key=page+':'+catalogCompany
    const paths=page==='Produtos e estoque'?['produtos','categorias']:page==='Serviços'?['servicos','adicionais']:page==='Clientes'?['clientes']:['funcionarios']
    setCatalogView({key,products:[],categories:[],services:[],additionals:[],clients:[],employees:[],error:'',loading:true})
    Promise.all(paths.map(async path=>{
      const response=await fetch(`${apiBaseUrl}/${path}?cod_emp=${encodeURIComponent(catalogCompany)}`,{credentials:'include',cache:'no-store'})
      const result=await response.json()
      if(!response.ok||!Array.isArray(result[path]))throw new Error(result.mensagem||'Não foi possível carregar os dados da empresa.')
      return [path,result[path]] as const
    })).then(entries=>{
      if(!active)return
      const data=Object.fromEntries(entries)
      setCatalogView({key,products:data.produtos||[],categories:data.categorias||[],services:data.servicos||[],additionals:data.adicionais||[],clients:data.clientes||[],employees:data.funcionarios||[],error:'',loading:false})
    }).catch(error=>{if(active)setCatalogView({key,products:[],categories:[],services:[],additionals:[],clients:[],employees:[],error:error instanceof Error?error.message:'Erro ao carregar os dados.',loading:false})})
    return()=>{active=false}
  },[sessionCompanyId,catalogCompany,page,catalogRevision])
  const sendSystemNotification=(title:string,body:string,tag:string,target:Page='Verificação de vendas')=>{if(!notificationsEnabled||!('Notification' in window)||Notification.permission!=='granted')return;const notification=new Notification(title,{body,tag});notification.onclick=()=>{window.focus();setPage(target);notification.close()}}
  const saveNotificationPreference=async(receber:boolean)=>{if(sessionUserId===null||!sessionCompanyId)return false;try{const response=await fetch(`${apiBaseUrl}/usuarios/${encodeURIComponent(String(sessionUserId))}/notificacoes?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{method:'PUT',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({receber_notificacoes:receber})});return response.ok}catch{return false}}
  const enableSystemNotifications=async()=>{
    let permission:NotificationPermission='denied'
    if('Notification' in window){
      try{permission=await Notification.requestPermission()}catch{/* A preferência ainda pode ser salva. */}
    }
    const saved=await saveNotificationPreference(true)
    if(!saved){notify('Não foi possível salvar sua preferência de notificações.');return}
    setNotificationsEnabled(true)
    setNotificationPromptDismissed(true)
    setNotificationPromptOpen(false)
    if(permission==='granted')notify('Notificações ativadas para vendas e solicitações pendentes.')
    else if(!('Notification' in window))notify('Sua preferência foi salva, mas este navegador não oferece suporte a notificações.')
    else notify('Sua preferência foi salva. Libere as notificações nas configurações do navegador para receber os avisos.')
  }
  const startSidebarResize=(event:React.PointerEvent<HTMLButtonElement>)=>{
    if(window.matchMedia('(max-width: 720px)').matches)return
    event.preventDefault()
    const resize=(pointerEvent:PointerEvent)=>setSidebarWidth(Math.max(210,Math.min(360,pointerEvent.clientX)))
    const stop=()=>{window.removeEventListener('pointermove',resize);window.removeEventListener('pointerup',stop);document.body.classList.remove('resizing-sidebar')}
    document.body.classList.add('resizing-sidebar')
    window.addEventListener('pointermove',resize)
    window.addEventListener('pointerup',stop,{once:true})
  }
  useEffect(()=>{
    if(/^\/app-web\/\d+\/?$/.test(window.location.pathname))return
    let active=true,retryTimer:number|undefined,attempt=0
    const showLogin=(message:string)=>{
      if(!active)return
      setLoginError(message)
      setPublicView('login')
      if(window.location.pathname!=='/login')window.history.replaceState({},'', '/login')
      setAuthChecking(false)
    }
    const restoreSession=async()=>{
      try{
        const response=await fetch(`${apiBaseUrl}/auth/session`,{credentials:'include',cache:'no-store'})
        if(!response.ok){
          if(response.status===401||response.status===403){if(/^\/(login|entrar)\/?$/i.test(window.location.pathname))showLogin('');else if(window.location.pathname==='/'&&active){setPublicView('presentation');setAuthChecking(false)}else showLogin('Sua sessão expirou. Entre novamente para continuar.');return}
          throw new Error(`Não foi possível verificar a sessão (${response.status}).`)
        }
        const result=await response.json() as {user:{id:string|number;name:string;email:string;access:string;companyId?:string|number;cod_emp?:string|number;companyIds?:Array<string|number>;profileId?:string|number;profileCode?:string|number;userCode?:string|number;employeeId?:string|number;permissoes?:ApiPermission[]}}
        if(!active)return
        const permissions=result.user.access==='Administrador'?adminPermissions:permissionsFromApi((result.user as {permissoes?:ApiPermission[]}).permissoes)
        const companyId=result.user.companyId??result.user.cod_emp
        const companyIds=(result.user.companyIds||[companyId]).filter(value=>value!=null).map(String),activeCompanyId=companyIds[0]|| (companyId==null?undefined:String(companyId))
        const authenticatedUser:UserAccount={id:Number(result.user.id),name:result.user.name,email:result.user.email,password:'',linkedTo:result.user.employeeId==null?'Sem vínculo':'Funcionário vinculado',access:result.user.access,status:'Ativo',permissions,companyId:activeCompanyId,companyIds,profileId:result.user.profileId==null?undefined:String(result.user.profileId),profileCode:result.user.profileCode==null?undefined:String(result.user.profileCode),userCode:result.user.userCode==null?undefined:String(result.user.userCode),employeeId:result.user.employeeId==null?undefined:String(result.user.employeeId)}
        setEntryLoading(true)
        sessionPermissions.current=permissions
        sessionStorage.setItem('nexelo-profile-code',authenticatedUser.profileCode||'');sessionStorage.setItem('nexelo-user-access',authenticatedUser.access||'');sessionStorage.setItem('nexelo-user-code',authenticatedUser.userCode||String(authenticatedUser.id));setUsers(current=>[authenticatedUser,...current.filter(user=>user.id!==authenticatedUser.id)])
        setSessionCompanyId(activeCompanyId||null)
        setSessionUserId(authenticatedUser.id)
        setSessionUserCode(authenticatedUser.userCode||null)
        setPage(allPages.find(allowed=>authenticatedUser.access==='Administrador'||authenticatedUser.permissions[allowed].visualizar)||'Visão geral')
        setAuthChecking(false)
      }catch{
        if(!active)return
        if(attempt<2){attempt+=1;retryTimer=window.setTimeout(restoreSession,attempt*900);return}
        showLogin('Não foi possível confirmar a sessão com o servidor. Verifique a conexão e entre novamente.')
      }
    }
    void restoreSession()
    return()=>{active=false;if(retryTimer!==undefined)window.clearTimeout(retryTimer)}
  },[])
  const viewingClients=page==='Clientes'
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId)return
    let active=true
    fetch(`${apiBaseUrl}/clientes?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{
      const result=await response.json() as {sucesso?:boolean;clientes?:ApiClient[];mensagem?:string;error?:string}
      if(!response.ok||!Array.isArray(result.clientes))throw new Error(result.mensagem||result.error||'Não foi possível consultar os clientes')
      return result.clientes
    }).then(apiClients=>{
      if(!active)return
      setClients(apiClients);setItems(current=>({...current,Clientes:apiClients.map(clientItem)}));setClientsError('')
    }).catch(error=>{if(active){setClients([]);setItems(current=>({...current,Clientes:[]}));setClientsError(error instanceof Error?error.message:'Erro ao consultar clientes')}}).finally(()=>{if(active)setClientsLoading(false)})
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId,viewingClients])
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId||!sessionUserCode||!currentUser||currentUser.access==='Administrador')return
    let active=true,requesting=false
    const syncPermissions=async()=>{
      if(requesting||!active||document.visibilityState!=='visible')return
      requesting=true
      try{
        const permissionCompanyId=currentUser.companyIds[0]||sessionCompanyId
        const response=await fetch(`${apiBaseUrl}/usuarios/permissoes?cod_emp=${encodeURIComponent(permissionCompanyId)}&cod_usu=${encodeURIComponent(sessionUserCode)}`,{credentials:'include',cache:'no-store'})
        const result=await response.json() as {permissoes?:ApiPermission[]}
        if(!response.ok||!Array.isArray(result.permissoes)||result.permissoes.length===0)return
        const permissions=permissionsFromApi(result.permissoes)
        sessionPermissions.current=permissions
        setUsers(current=>{
          let changed=false
          const updated=current.map(user=>{
            if(user.id!==sessionUserId)return user
            const unchanged=allPages.every(permissionPage=>Object.keys(emptyPermission).every(action=>user.permissions[permissionPage][action as keyof ScreenPermission]===permissions[permissionPage][action as keyof ScreenPermission]))
            if(unchanged)return user
            changed=true;return {...user,permissions}
          })
          return changed?updated:current
        })
        setUserPermissions(current=>({...current,[sessionUserCode]:permissions}))
        const permissionPage=page==='Funções'?'Usuários':page
        if(page!=='Perfil'&&!permissions[permissionPage].visualizar){
          const firstPage=allPages.find(allowed=>permissions[allowed==='Funções'?'Usuários':allowed].visualizar)
          if(firstPage)setPage(firstPage)
        }
      }catch{/* Mantém as permissões atuais durante falhas temporárias de rede. */}
      finally{requesting=false}
    }
    void syncPermissions()
    const refresh=()=>void syncPermissions()
    const timer=window.setInterval(refresh,2500)
    window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh)
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
  },[sessionUserId,sessionUserCode,sessionCompanyId,currentUser,page])
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId)return
    let active=true
    fetch(`${apiBaseUrl}/categorias?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{
      const result=await response.json() as {categorias?:ApiCategory[];mensagem?:string}
      if(!response.ok||!Array.isArray(result.categorias))throw new Error(result.mensagem||'Não foi possível consultar as categorias')
      return result.categorias
    }).then(apiCategories=>{if(active){setCategories(apiCategories.filter(category=>String(category.cod_emp)===String(sessionCompanyId)));setCategoriesError('')}}).catch(error=>{if(active){setCategories([]);setCategoriesError(error instanceof Error?error.message:'Erro ao consultar categorias')}}).finally(()=>{if(active)setCategoriesLoading(false)})
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId])
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId)return
    let active=true
    fetch(`${apiBaseUrl}/empresas/${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{
      const result=await response.json() as {empresa?:Partial<Company>;mensagem?:string;error?:string}
      if(!response.ok||!result.empresa)throw new Error(result.mensagem||result.error||'Não foi possível carregar os dados da empresa')
      return result.empresa
    }).then(apiCompany=>{
      if(!active)return
      const loaded=Object.fromEntries(Object.entries(apiCompany).filter(([key])=>key!=='ativo'&&key!=='imagem').map(([key,value])=>[key,value==null?'':String(value)])) as Partial<Company>
      setCompany({...initialCompany,...loaded,imagem:apiCompany.imagem??null,ativo:apiCompany.ativo!==false})
    }).catch(()=>undefined)
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId])
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId)return
    let active=true
    void Promise.resolve().then(()=>{if(active){setUsersLoading(true);setFunctionsLoading(true)}})
    Promise.all([
      fetch(`${apiBaseUrl}/usuarios?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {usuarios?:ApiUser[];mensagem?:string};if(!response.ok||!Array.isArray(result.usuarios))throw new Error(result.mensagem||'Não foi possível consultar os usuários');return result.usuarios}),
      fetch(`${apiBaseUrl}/funcoes?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {funcoes?:ApiProfile[];mensagem?:string};if(!response.ok||!Array.isArray(result.funcoes))throw new Error(result.mensagem||'Não foi possível consultar as funções');return result.funcoes}),
      fetch(`${apiBaseUrl}/usuarios/permissoes?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {telas?:ApiScreen[];permissoes?:ApiPermission[];mensagem?:string};if(!response.ok||!Array.isArray(result.telas)||!Array.isArray(result.permissoes))throw new Error(result.mensagem||'Não foi possível consultar as permissões');return result}),
      fetch(`${apiBaseUrl}/empresas`,{credentials:'include'}).then(async response=>{const result=await response.json() as {empresas?:ApiCompanyAccess[];mensagem?:string};if(!response.ok||!Array.isArray(result.empresas))throw new Error(result.mensagem||'Não foi possível consultar as empresas');return result.empresas}),
    ]).then(([apiUsers,apiProfiles,permissionResult,apiCompanies])=>{if(active){
      const byUser:Record<string,UserPermissions>={},existingCurrentUser=users.find(user=>user.id===sessionUserId)
      const loadedUsers=apiUsers.map(user=>{const currentUserPermissions=String(user.id)===String(sessionUserId)?sessionPermissions.current||existingCurrentUser?.permissions:null,permissions=currentUserPermissions||(user.perfil?.nome==='Administrador'?adminPermissions:permissionsFromApi(permissionResult.permissoes?.filter(permission=>String(permission.cod_usu)===String(user.cod_usu))));if(user.cod_usu!=null)byUser[String(user.cod_usu)]=permissions;const mapped=userFromApi({...user,permissoes:permissionResult.permissoes?.filter(permission=>String(permission.cod_usu)===String(user.cod_usu))});return currentUserPermissions?{...mapped,permissions:currentUserPermissions,companyId:existingCurrentUser?.companyId||mapped.companyId,companyIds:existingCurrentUser?.companyIds?.length?existingCurrentUser.companyIds:mapped.companyIds}:mapped})
      setPermissionScreens(permissionResult.telas||[]);setUserPermissions(byUser);setCompanies(apiCompanies)
      setUsers(loadedUsers);setProfiles(apiProfiles);setItems(current=>({...current,Funções:apiProfiles.map(functionItem)}));setUsersError('');setFunctionsError('')
    }}).catch(error=>{if(active){const message=error instanceof Error?error.message:'Erro ao consultar usuários e funções';setUsersError(message);setFunctionsError(message)}}).finally(()=>{if(active){setUsersLoading(false);setFunctionsLoading(false)}})
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId])
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId)return
    let active=true
    fetch(`${apiBaseUrl}/servicos?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{
      const result=await response.json() as {sucesso?:boolean;servicos?:ApiService[];mensagem?:string}
      if(!response.ok||!Array.isArray(result.servicos))throw new Error(result.mensagem||'Não foi possível consultar os serviços')
      return result.servicos
    }).then(apiServices=>{
      if(!active)return
      setServices(apiServices);setItems(current=>({...current,'Serviços':apiServices.map(serviceItem)}));setServicesError('')
    }).catch(error=>{if(active){setServices([]);setItems(current=>({...current,'Serviços':[]}));setServicesError(error instanceof Error?error.message:'Erro ao consultar serviços')}}).finally(()=>{if(active)setServicesLoading(false)})
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId])
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId)return
    let active=true
    fetch(`${apiBaseUrl}/adicionais?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{
      const result=await response.json() as {adicionais?:ApiAdditional[];mensagem?:string}
      if(!response.ok||!Array.isArray(result.adicionais))throw new Error(result.mensagem||'Não foi possível consultar os adicionais')
      return result.adicionais
    }).then(apiAdditionals=>{if(active){setAdditionals(apiAdditionals);setAdditionalsError('')}}).catch(error=>{if(active){setAdditionals([]);setAdditionalsError(error instanceof Error?error.message:'Erro ao consultar adicionais')}}).finally(()=>{if(active)setAdditionalsLoading(false)})
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId])
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId)return
    let active=true
    fetch(`${apiBaseUrl}/produtos?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{
      const result=await response.json() as {sucesso?:boolean;produtos?:ApiProduct[];mensagem?:string}
      if(!response.ok||!Array.isArray(result.produtos))throw new Error(result.mensagem||'Não foi possível consultar os produtos')
      return result.produtos
    }).then(apiProducts=>{
      if(!active)return
      setProducts(apiProducts);setItems(current=>({...current,'Produtos e estoque':apiProducts.map(productItem)}));setProductsError('')
    }).catch(error=>{if(active){setProducts([]);setItems(current=>({...current,'Produtos e estoque':[]}));setProductsError(error instanceof Error?error.message:'Erro ao consultar produtos')}}).finally(()=>{if(active)setProductsLoading(false)})
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId])
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId)return
    let active=true
    fetch(`${apiBaseUrl}/cargos?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{
      const result=await response.json() as {cargos?:ApiRole[];mensagem?:string}
      if(!response.ok||!Array.isArray(result.cargos))throw new Error(result.mensagem||'Não foi possível consultar os cargos')
      return result.cargos
    }).then(apiRoles=>{if(active){setRoles(apiRoles);setItems(current=>({...current,Cargos:apiRoles.map(roleItem)}));setRolesError('')}}).catch(error=>{if(active){setRoles([]);setItems(current=>({...current,Cargos:[]}));setRolesError(error instanceof Error?error.message:'Erro ao consultar cargos')}}).finally(()=>{if(active)setRolesLoading(false)})
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId])
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId)return
    let active=true
    fetch(`${apiBaseUrl}/funcionarios?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{
      const result=await response.json() as {funcionarios?:ApiEmployee[];mensagem?:string}
      if(!response.ok||!Array.isArray(result.funcionarios))throw new Error(result.mensagem||'Não foi possível consultar os funcionários')
      return result.funcionarios
    }).then(apiEmployees=>{if(active){setEmployees(apiEmployees);setItems(current=>({...current,Funcionários:apiEmployees.map(employeeItem)}));setEmployeesError('')}}).catch(error=>{if(active){setEmployees([]);setItems(current=>({...current,Funcionários:[]}));setEmployeesError(error instanceof Error?error.message:'Erro ao consultar funcionários')}}).finally(()=>{if(active)setEmployeesLoading(false)})
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId])
  useEffect(()=>{
    if(sessionUserId===null)return
    let active=true,requesting=false
    if(!sessionCompanyId){void Promise.resolve().then(()=>{if(active){setSales([]);setSalesLoading(false);setSalesError('O login não informou o código da empresa.')}});return()=>{active=false}}
    const loggedUser=users.find(user=>user.id===sessionUserId),administrator=loggedUser?.access==='Administrador'||['0','1'].includes(loggedUser?.profileCode||'')
    const canViewOverview=administrator||loggedUser?.permissions['Visão geral']?.visualizar===true
    const canMonitorVerification=administrator||loggedUser?.permissions['Verificação de vendas']?.visualizar===true
    const canMonitorOwnResults=administrator||loggedUser?.permissions['Minhas vendas']?.visualizar===true
    const canViewHistory=administrator||loggedUser?.permissions['Histórico']?.visualizar===true
    const canViewReports=administrator||loggedUser?.permissions['Relatórios']?.visualizar===true
    if(!canViewOverview&&!canMonitorVerification&&!canViewHistory&&!canViewReports&&!sessionUserCode){void Promise.resolve().then(()=>{if(active){setSales([]);setSalesLoading(false);setSalesError('O login não informou o cod_usu para consultar as próprias vendas.')}});return()=>{active=false}}
    const multiCompany=administrator&&['Visão geral','Verificação de vendas','Histórico','Relatórios'].includes(page)
    const salesRoute=page==='Minhas vendas'?'/vendas/minhas':multiCompany?'/vendas/todas-empresas':canViewOverview||canMonitorVerification||canViewHistory||canViewReports
      ? `/vendas/empresa?cod_emp=${encodeURIComponent(sessionCompanyId)}`
      : `/vendas?${saleScope(sessionCompanyId,sessionUserCode as string)}`
    const loadSales=async(initial=false)=>{
      if(requesting||!active)return
      requesting=true
      if(initial)setSalesLoading(true)
      try{
        const response=await fetch(`${apiBaseUrl}${salesRoute}`,{credentials:'include',cache:'no-store'})
        const result=await response.json() as {sucesso?:boolean;vendas?:ApiSale[];mensagem?:string}
        if(!response.ok||!Array.isArray(result.vendas))throw new Error(result.mensagem||'Não foi possível consultar as vendas')
        if(!active)return
        const records=result.vendas.filter(sale=>!multiCompany||salesCompanyFilter==='todas'||String(sale.cod_emp)===salesCompanyFilter).map(sale=>{const record=saleFromApi(sale,users,clients);return multiCompany||page==='Minhas vendas'?{...record,sellerName:sale.vendedor_nome||record.sellerName,client:sale.cliente_nome||(sale.cliente_id? `Cliente #${sale.cliente_id}`:'Consumidor final')}:record}).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime())
        if(canMonitorVerification){const pendingIds=new Set(records.filter(sale=>sale.items.some(item=>item.verificationStatus==='Pendente')).map(sale=>sale.databaseId||`${sale.companyId}-${sale.id}-${sale.sellerId}`));if(knownPendingSales.current!==null){const added=[...pendingIds].filter(id=>!knownPendingSales.current?.has(id));if(added.length)sendSystemNotification(added.length===1?'Nova venda aguardando verificação':`${added.length} novas vendas aguardando verificação`,'Acesse a tela de verificação para analisar a venda.','nexelo-vendas-pendentes')}knownPendingSales.current=pendingIds}
        if(canMonitorOwnResults&&sessionUserCode){const ownStates=new Map(records.filter(sale=>String(sale.sellerId)===String(sessionUserCode)).map(sale=>{const statuses=sale.items.map(item=>item.verificationStatus),state=statuses.some(status=>status==='Pendente')?'PENDENTE':statuses.length>0&&statuses.every(status=>status==='Confirmada')?'APROVADA':statuses.length>0&&statuses.every(status=>status==='Recusada')?'RECUSADA':'PARCIAL';return [sale.databaseId||`${sale.companyId}-${sale.id}-${sale.sellerId}`,state]}));if(knownOwnSaleStates.current!==null){for(const [id,state] of ownStates){const previous=knownOwnSaleStates.current.get(id);if(previous==='PENDENTE'&&state!=='PENDENTE'){const sale=records.find(record=>(record.databaseId||`${record.companyId}-${record.id}-${record.sellerId}`)===id);if(state==='APROVADA')sendSystemNotification('Venda aprovada',`A venda #${sale?.id||id} foi confirmada. A comissão já aparece em Minhas vendas.`,`nexelo-venda-${id}`,'Minhas vendas');else if(state==='RECUSADA')sendSystemNotification('Venda recusada',`A venda #${sale?.id||id} foi recusada na verificação.`,`nexelo-venda-${id}`,'Minhas vendas');else sendSystemNotification('Venda analisada',`A venda #${sale?.id||id} teve itens aprovados e recusados.`,`nexelo-venda-${id}`,'Minhas vendas')}}}knownOwnSaleStates.current=ownStates}
        setSales(records)
        setSalesError('')
      }catch(error){
        if(active){if(initial)setSales([]);setSalesError(error instanceof Error?error.message:'Erro ao consultar vendas')}
      }finally{
        requesting=false
        if(active&&initial)setSalesLoading(false)
      }
    }
    void loadSales(true)
    const livePages:Page[]=['Visão geral','Vendas','Minhas vendas','Verificação de vendas','Caixa e financeiro','Relatórios','Histórico']
    const refresh=()=>{void loadSales()}
    const timer=canMonitorVerification||canMonitorOwnResults||livePages.includes(page)?window.setInterval(refresh,4000):undefined
    window.addEventListener('focus',refresh)
    document.addEventListener('visibilitychange',refresh)
    return()=>{active=false;if(timer!==undefined)window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
  },[sessionUserId,sessionUserCode,sessionCompanyId,users,clients,page,notificationsEnabled,salesCompanyFilter])
  useEffect(()=>{
    if(sessionUserId===null)return
    let active=true
    if(!sessionCompanyId){void Promise.resolve().then(()=>{if(active){setItems(current=>({...current,Pagamentos:[]}));setPaymentsLoading(false);setPaymentsError('O login não informou o código da empresa.')}});return()=>{active=false}}
    const loggedUser=users.find(user=>user.id===sessionUserId)
    const route=loggedUser?.access==='Administrador'?`/pagamentos?cod_emp=${encodeURIComponent(sessionCompanyId)}`:`/pagamentos/funcionario/${encodeURIComponent(String(sessionUserId))}?cod_emp=${encodeURIComponent(sessionCompanyId)}`
    fetch(`${apiBaseUrl}${route}`,{credentials:'include'}).then(async response=>{
      const result=await response.json() as {sucesso?:boolean;pagamentos?:ApiPayment[];mensagem?:string}
      if(!response.ok||!Array.isArray(result.pagamentos))throw new Error(result.mensagem||'Não foi possível consultar os pagamentos')
      return result.pagamentos
    }).then(apiPayments=>{if(active){setPayments(apiPayments);setItems(current=>({...current,Pagamentos:apiPayments.map(paymentItem)}));setPaymentsError('')}}).catch(error=>{if(active){setPayments([]);setItems(current=>({...current,Pagamentos:[]}));setPaymentsError(error instanceof Error?error.message:'Erro ao consultar pagamentos')}}).finally(()=>{if(active)setPaymentsLoading(false)})
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId,users,financeRevision])
  useEffect(()=>{
    if(sessionUserId===null)return
    let active=true,requesting=false
    if(!sessionCompanyId){void Promise.resolve().then(()=>{if(active){setCommissionRequests([]);setCommissionBalance(null);setCommissionRequestsLoading(false);setCommissionRequestsError('O login não informou o código da empresa.')}});return()=>{active=false}}
    const loggedUser=users.find(user=>user.id===sessionUserId),administrator=loggedUser?.access==='Administrador'||['0','1'].includes(loggedUser?.profileCode||''),canMonitorVerification=administrator||loggedUser?.permissions['Verificação de vendas']?.visualizar===true
    if(!canMonitorVerification&&!sessionUserCode){void Promise.resolve().then(()=>{if(active){setCommissionRequests([]);setCommissionBalance(null);setCommissionRequestsLoading(false);setCommissionRequestsError('O login não informou o cod_usu do funcionário.')}});return()=>{active=false}}
    const allCompanies=administrator&&['Solicitações','Verificação de vendas'].includes(page)
    const ownHistory=page==='Solicitações'&&!administrator
    const route=`/solicitacoes-comissao?cod_emp=${encodeURIComponent(sessionCompanyId)}${allCompanies?'&todas_empresas=1':''}${ownHistory?'&minhas=1':canMonitorVerification?'':`&cod_usu=${encodeURIComponent(sessionUserCode as string)}`}${sessionUserCode?`&saldo_cod_usu=${encodeURIComponent(sessionUserCode)}`:''}`
    const loadRequests=async(initial=false)=>{
      if(requesting||!active)return
      requesting=true
      if(initial)void Promise.resolve().then(()=>{if(active)setCommissionRequestsLoading(true)})
      try{
        const response=await fetch(`${apiBaseUrl}${route}`,{credentials:'include',cache:'no-store'})
        const result=await response.json() as {solicitacoes?:CommissionRequest[];saldo?:CommissionBalance|null;mensagem?:string}
        if(!response.ok||!Array.isArray(result.solicitacoes))throw new Error(result.mensagem||'Não foi possível consultar as solicitações')
        if(active){if(canMonitorVerification){const pendingIds=new Set(result.solicitacoes.filter(request=>request.status==='PENDENTE').map(request=>String(request.id)));if(knownPendingRequests.current!==null){const added=[...pendingIds].filter(id=>!knownPendingRequests.current?.has(id));if(added.length)sendSystemNotification(added.length===1?'Nova solicitação de saque':`${added.length} novas solicitações de saque`,'Uma solicitação de comissão está aguardando análise.','nexelo-solicitacoes-pendentes')}knownPendingRequests.current=pendingIds}setCommissionRequests(result.solicitacoes);setCommissionBalance(result.saldo||null);setCommissionRequestsError('')}
      }catch(error){if(active){if(initial){setCommissionRequests([]);setCommissionBalance(null)}setCommissionRequestsError(error instanceof Error?error.message:'Erro ao consultar solicitações')}}
      finally{requesting=false;if(active&&initial)setCommissionRequestsLoading(false)}
    }
    void loadRequests(true)
    const refresh=()=>{if(document.visibilityState==='visible')void loadRequests()}
    const timer=canMonitorVerification||['Solicitações','Verificação de vendas'].includes(page)?window.setInterval(refresh,2000):loggedUser?.permissions['Solicitações']?.visualizar?window.setInterval(refresh,10000):undefined
    window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh)
    return()=>{active=false;if(timer!==undefined)window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
  },[sessionUserId,sessionUserCode,sessionCompanyId,users,page])
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId)return
    let active=true
    void Promise.resolve().then(()=>{if(active){setFinanceLoading(true);setFinanceError('')}})
    Promise.all([
      fetch(`${apiBaseUrl}/financeiro/caixas?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {caixas?:ApiCashbox[];mensagem?:string};if(!response.ok||!Array.isArray(result.caixas))throw new Error(result.mensagem||'Não foi possível consultar os caixas');return result.caixas}),
      fetch(`${apiBaseUrl}/financeiro/movimentacoes?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {movimentacoes?:ApiFinancialMovement[];mensagem?:string};if(!response.ok||!Array.isArray(result.movimentacoes))throw new Error(result.mensagem||'Não foi possível consultar as movimentações');return result.movimentacoes}),
      fetch(`${apiBaseUrl}/financeiro/relatorio-funcionarios?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {funcionarios?:ApiEmployeeSalesReport[];mensagem?:string};if(!response.ok||!Array.isArray(result.funcionarios))throw new Error(result.mensagem||'Não foi possível consultar o relatório dos funcionários');return result.funcionarios}),
    ]).then(([apiCashboxes,apiMovements,apiEmployeeReport])=>{if(active){setCashboxes(apiCashboxes);setFinancialMovements(apiMovements);setEmployeeSalesReport(apiEmployeeReport)}}).catch(error=>{if(active){setCashboxes([]);setFinancialMovements([]);setEmployeeSalesReport([]);setFinanceError(error instanceof Error?error.message:'Erro ao consultar o financeiro')}}).finally(()=>{if(active)setFinanceLoading(false)})
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId,financeRevision])
  useEffect(()=>{
    if(sessionUserId===null||!sessionCompanyId)return
    let active=true
    fetch(`${apiBaseUrl}/pagamentos/funcionarios?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include'}).then(async response=>{
      const result=await response.json() as {funcionarios?:PaymentEmployee[];mensagem?:string}
      if(!response.ok||!Array.isArray(result.funcionarios))throw new Error(result.mensagem||'Não foi possível consultar os funcionários')
      return result.funcionarios
    }).then(funcionarios=>{if(active)setPaymentEmployees(funcionarios)}).catch(()=>{if(active)setPaymentEmployees([])})
    return()=>{active=false}
  },[sessionUserId,sessionCompanyId,users,financeRevision])
  const notify=(s:string)=>{setToast(s);setTimeout(()=>setToast(''),2200)}
  const refreshProducts=async()=>{
    if(!sessionCompanyId)return
    try{
      const response=await fetch(`${apiBaseUrl}/produtos?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include',cache:'no-store'})
      const result=await response.json() as {produtos?:ApiProduct[];mensagem?:string}
      if(!response.ok||!Array.isArray(result.produtos))throw new Error(result.mensagem||'Não foi possível atualizar o estoque')
      setProducts(result.produtos);setItems(current=>({...current,'Produtos e estoque':result.produtos!.map(productItem)}));setProductsError('')
    }catch(error){setProductsError(error instanceof Error?error.message:'Não foi possível atualizar o estoque')}
  }
  const openCreate=(targetPage:Page)=>{setEditing({page:targetPage});setModal(true)}
  const openItem=(targetPage:Page,item:Item)=>{setEditing({page:targetPage,item});setModal(true)}
  const openUser=async(user:UserAccount,companyId=sessionCompanyId||'')=>{
    if(companyId===sessionCompanyId){setUserEditContext(null);setEditing({page:'Usuários',user});setModal(true);return}
    if(!isAdmin||!companyId)return
    try{
      const get=async(path:string)=>{const response=await fetch(`${apiBaseUrl}/${path}?cod_emp=${encodeURIComponent(companyId)}`,{credentials:'include',cache:'no-store'});const result=await response.json();if(!response.ok)throw new Error(result.mensagem||'Não foi possível carregar os dados da empresa.');return result}
      const [functionsResult,employeesResult,permissionsResult]=await Promise.all([get('funcoes'),get('funcionarios'),get('usuarios/permissoes')])
      if(!Array.isArray(functionsResult.funcoes)||!Array.isArray(employeesResult.funcionarios)||!Array.isArray(permissionsResult.telas)||!Array.isArray(permissionsResult.permissoes))throw new Error('Dados da empresa incompletos.')
      const permissions=permissionsFromApi(permissionsResult.permissoes.filter((entry:ApiPermission)=>String(entry.cod_usu)===String(user.userCode)))
      setUserEditContext({companyId,profiles:functionsResult.funcoes,employees:employeesResult.funcionarios,screens:permissionsResult.telas})
      setEditing({page:'Usuários',user:{...user,permissions}});setModal(true)
    }catch(error){notify(error instanceof Error?error.message:'Não foi possível abrir o usuário.')}
  }
  const closeModal=()=>{setModal(false);setEditing(null);setUserEditContext(null)}
  const save=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    const f=new FormData(e.currentTarget)
    const targetPage=editing?.page||page
    if(targetPage==='Usuários'){
      const targetCompany=userEditContext?.companyId||sessionCompanyId
      const targetProfiles=userEditContext?.profiles||profiles
      const password=String(f.get('password')),confirmation=String(f.get('passwordConfirmation')),accessKey=String(f.get('accessKey')||'').trim(),email=String(f.get('email')).trim().toLowerCase()
      if((password||confirmation)&&password!==confirmation){notify('As senhas não coincidem');return}
      if(users.some(user=>user.id!==editing?.user?.id&&user.email.toLowerCase()===email)){notify('Este e-mail já está cadastrado');return}
      if(!sessionCompanyId){notify('O usuário conectado não possui empresa vinculada');return}
      const profileId=String(f.get('cod_perfil')||''),employeeId=String(f.get('funcionario_id')||'')
      const selectedProfile=targetProfiles.find(profile=>String(profile.id)===profileId)
      const access=selectedProfile?.nome||'Sem perfil'
      const permissions=access==='Administrador'?adminPermissions:makePermissions(Object.fromEntries(configurablePages.map(permissionPage=>[permissionPage,{visualizar:f.has(`permission:${permissionPage}:visualizar`),inserir:f.has(`permission:${permissionPage}:inserir`),editar:f.has(`permission:${permissionPage}:editar`),excluir:f.has(`permission:${permissionPage}:excluir`)}])) as Partial<Record<Page,ScreenPermission>>)
      const companyIds=f.getAll('empresas').map(value=>String(value))
      if(!companyIds.length){notify('Selecione pelo menos uma empresa para o usuário');return}
      if(userEditContext&&!companyIds.includes(userEditContext.companyId)){notify('Mantenha a empresa filtrada vinculada enquanto edita as permissões dessa loja.');return}
      const payload:Record<string,unknown>={nome:String(f.get('name')).trim(),email,funcionario_id:employeeId||null,cod_perfil:profileId,empresas:companyIds}
      if(password)payload.senha=password
      if(accessKey)payload.chave_acesso=accessKey
      try{
        const buildPermissionPayload=(screens:ApiScreen[])=>configurablePages.flatMap(permissionPage=>{const code=codeByPage[permissionPage],screen=screens.find(candidate=>String(candidate.cod_tela)===code);return screen?[{cod_tela:screen.id,...permissions[permissionPage]}]:[]})
        let availableScreens=userEditContext?.screens||permissionScreens
        let permissionPayload=buildPermissionPayload(availableScreens)
        if(permissionPayload.length!==configurablePages.length){
          const screensResponse=await fetch(`${apiBaseUrl}/usuarios/permissoes?cod_emp=${encodeURIComponent(targetCompany||'')}`,{credentials:'include',cache:'no-store'})
          const screensResult=await screensResponse.json() as {telas?:ApiScreen[];mensagem?:string}
          if(!screensResponse.ok||!Array.isArray(screensResult.telas)){notify(screensResult.mensagem||'Não foi possível carregar as telas de permissão.');return}
          availableScreens=screensResult.telas;setPermissionScreens(availableScreens);permissionPayload=buildPermissionPayload(availableScreens)
        }
        if(permissionPayload.length!==configurablePages.length){
          const missing=configurablePages.filter(permissionPage=>!availableScreens.some(screen=>String(screen.cod_tela)===codeByPage[permissionPage]))
          notify(`Não foi possível salvar: faltam as telas ${missing.join(', ')} no cadastro do banco.`);return
        }
        const response=await fetch(`${apiBaseUrl}/usuarios${userEditContext?'/edicao-administrador':''}${editing?.user?`/${encodeURIComponent(String(editing.user.id))}`:''}?cod_emp=${encodeURIComponent(targetCompany||'')}`,{method:editing?.user?'PUT':'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify(payload)})
        const result=await response.json() as {usuario?:ApiUser;mensagem?:string}
        if(!response.ok||!result.usuario){notify(result.mensagem||'Não foi possível salvar o usuário');return}
        const savedUserCode=result.usuario.cod_usu==null?'':String(result.usuario.cod_usu)
        if(!savedUserCode){notify('Usuário salvo, mas o cod_usu não foi gerado.');return}
        const permissionResponse=await fetch(`${apiBaseUrl}/usuarios${userEditContext?'/edicao-administrador':''}/permissoes/${encodeURIComponent(savedUserCode)}?cod_emp=${encodeURIComponent(targetCompany||'')}`,{method:'PUT',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({permissoes:permissionPayload})})
        const permissionResult=await permissionResponse.json() as {mensagem?:string}
        if(!permissionResponse.ok){notify(permissionResult.mensagem||'Usuário salvo, mas não foi possível atualizar as permissões.');return}
        if(userEditContext){setUserListRevision(value=>value+1);closeModal();notify(result.mensagem||'Usuário atualizado com sucesso');return}
        setUserPermissions(current=>({...current,[savedUserCode]:permissions}))
        const user={...userFromApi(result.usuario),permissions}
        setUsers(current=>editing?.user?current.map(saved=>saved.id===user.id?user:saved):[...current,user])
        closeModal();notify(result.mensagem||'Usuário salvo com sucesso')
      }catch{notify('Não foi possível conectar à API de usuários')}
      return
    }
    const item:Item={id:editing?.item?.id||Date.now(),name:String(f.get('name')),detail:String(f.get('detail')),value:String(f.get('value')),status:editing?.item?.status||'Ativo'}
    setItems(current=>({...current,[targetPage]:editing?.item?(current[targetPage]||[]).map(saved=>saved.id===item.id?item:saved):[...(current[targetPage]||[]),item]}))
    closeModal()
    notify(editing?.item?'Cadastro atualizado com sucesso':'Cadastro salvo com sucesso')
  }
  useEffect(()=>{const syncPublicRoute=()=>setPublicView(/^\/(login|entrar)\/?$/i.test(window.location.pathname)?'login':'presentation');window.addEventListener('popstate',syncPublicRoute);return()=>window.removeEventListener('popstate',syncPublicRoute)},[])
  const goPublic=(view:'presentation'|'login')=>{setPublicView(view);const path=view==='login'?'/login':'/';if(window.location.pathname!==path)window.history.pushState({},'',path)}
  const login=async(email:string,password:string,rememberMe:boolean,accessKey='')=>{
    setLoginError('')
    try{
      const payload=accessKey?{chave_acesso:accessKey,conectarAutomaticamente:rememberMe}:{email,senha:password,conectarAutomaticamente:rememberMe}
      const response=await fetch(`${apiBaseUrl}/usuarios/login`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify(payload)})
      const result=await response.json() as {user?:{id:string|number;name:string;email:string;access:string;companyId?:string|number;companyIds?:Array<string|number>;profileCode?:string|number;profileId?:string|number;userCode?:string|number;employeeId?:string|number;permissoes?:ApiPermission[]};usuario?:{id:string|number;nome:string;email:string;cod_emp?:string|number;cod_usu?:string|number;acesso?:string;empresas?:ApiCompanyAccess[];funcionario?:{id:string|number;nome:string}|null;perfil?:{id:string|number;cod_fun:string|number;nome:string};permissoes?:ApiPermission[]};error?:string;mensagem?:string}
      const apiUser=result.user||(result.usuario?{id:result.usuario.id,name:result.usuario.nome,email:result.usuario.email,access:result.usuario.perfil?.nome||result.usuario.acesso||'Consulta',companyId:result.usuario.cod_emp,companyIds:result.usuario.empresas?.map(company=>company.id_empresa),profileCode:result.usuario.perfil?.cod_fun,profileId:result.usuario.perfil?.id,userCode:result.usuario.cod_usu,employeeId:result.usuario.funcionario?.id,permissoes:result.usuario.permissoes}:undefined)
      if(!response.ok||!apiUser){setLoginError(result.error||result.mensagem||'Não foi possível entrar no sistema.');return}
      if(rememberMe)localStorage.setItem('nexelo-remember-me','true');else localStorage.removeItem('nexelo-remember-me')
      const permissions=apiUser.access==='Administrador'?adminPermissions:permissionsFromApi(apiUser.permissoes)
      const companyIds=(apiUser.companyIds||[apiUser.companyId]).filter(value=>value!=null).map(String),activeCompanyId=companyIds[0]||(apiUser.companyId==null?undefined:String(apiUser.companyId))
      const authenticatedUser:UserAccount={id:Number(apiUser.id),name:apiUser.name,email:apiUser.email,password:'',linkedTo:apiUser.employeeId==null?'Sem vínculo':'Funcionário vinculado',access:apiUser.access,status:'Ativo',permissions,companyId:activeCompanyId,companyIds,profileId:apiUser.profileId==null?undefined:String(apiUser.profileId),profileCode:apiUser.profileCode==null?undefined:String(apiUser.profileCode),userCode:apiUser.userCode==null?undefined:String(apiUser.userCode),employeeId:apiUser.employeeId==null?undefined:String(apiUser.employeeId)}
      setEntryLoading(true)
      sessionPermissions.current=permissions
      sessionStorage.setItem('nexelo-profile-code',authenticatedUser.profileCode||'');sessionStorage.setItem('nexelo-user-access',authenticatedUser.access||'');sessionStorage.setItem('nexelo-user-code',authenticatedUser.userCode||String(authenticatedUser.id));setUsers(current=>[authenticatedUser,...current.filter(user=>user.id!==authenticatedUser.id)])
      const firstPage=allPages.find(allowed=>authenticatedUser.access==='Administrador'||authenticatedUser.permissions[allowed].visualizar)||'Visão geral'
      setClientsLoading(true);setClientsError('');setServicesLoading(true);setServicesError('');setAdditionalsLoading(true);setAdditionalsError('');setProductsLoading(true);setProductsError('');setEmployeesLoading(true);setEmployeesError('');setRolesLoading(true);setRolesError('');setSalesLoading(true);setSalesError('');setPaymentsLoading(true);setPaymentsError('');setPayments([]);setPaymentEmployees([]);setSessionCompanyId(activeCompanyId||null);setSessionUserId(authenticatedUser.id);setSessionUserCode(authenticatedUser.userCode||null);setPage(firstPage)
    }catch{
      setLoginError('Não foi possível conectar ao servidor local.')
    }
  }
  const logout=async()=>{
    try{await fetch(`${apiBaseUrl}/auth/logout`,{method:'POST',credentials:'include'})}finally{setSessionUserId(null);setSessionUserCode(null);setSessionCompanyId(null);setClientsLoading(true);setClientsError('');setClients([]);setServicesLoading(true);setServicesError('');setServices([]);setAdditionalsLoading(true);setAdditionalsError('');setAdditionals([]);setAdditionalModal(false);setEditingAdditional(null);setProductsLoading(true);setProductsError('');setProducts([]);setEmployeesLoading(true);setEmployeesError('');setEmployees([]);setEmployeeModal(false);setEditingEmployee(null);setRolesLoading(true);setRolesError('');setRoles([]);setRoleModal(false);setEditingRole(null);setFunctionsLoading(true);setFunctionsError('');setProfiles([]);setFunctionModal(false);setEditingFunction(null);setSales([]);setSalesLoading(true);setSalesError('');setPayments([]);setPaymentEmployees([]);setPaymentModal(false);setPaymentsLoading(true);setPaymentsError('');setCommissionRequests([]);setCommissionBalance(null);setCommissionRequestsLoading(true);setCommissionRequestsError('');setCommissionRequestModal(false);setItems(current=>({...current,Funcionários:[],Cargos:[],Funções:[],Clientes:[],Serviços:[],'Produtos e estoque':[],Pagamentos:[]}));setSearch('');setOpen(false)}
  }
  useEffect(()=>{if(!imagePreview)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setImagePreview(null)};const previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';window.addEventListener('keydown',close);return()=>{document.body.style.overflow=previousOverflow;window.removeEventListener('keydown',close)}},[imagePreview])
  useEffect(()=>{document.documentElement.dataset.theme=sessionUserId!==null&&darkTheme?'dark':'light';localStorage.setItem('b3digital-theme',darkTheme?'dark':'light')},[darkTheme,sessionUserId])
  useEffect(()=>{localStorage.setItem('b3digital-sidebar-width',String(sidebarWidth))},[sidebarWidth])
  useEffect(()=>{localStorage.setItem('nexelo-sidebar-collapsed',String(sidebarCollapsed))},[sidebarCollapsed])
  useEffect(()=>{localStorage.setItem('nexelo-menu-groups',JSON.stringify(expandedMenuGroups))},[expandedMenuGroups])
  useEffect(()=>{knownPendingSales.current=null;knownPendingRequests.current=null;knownOwnSaleStates.current=null;if(sessionUserId===null||!sessionCompanyId){setNotificationsEnabled(false);setNotificationPromptDismissed(false);setNotificationPromptOpen(false);return}let active=true;setNotificationPromptOpen(false);fetch(`${apiBaseUrl}/usuarios/${encodeURIComponent(String(sessionUserId))}/notificacoes?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{credentials:'include',cache:'no-store'}).then(async response=>{const result=await response.json() as {receber_notificacoes?:boolean};if(!response.ok)throw new Error();return result.receber_notificacoes===true}).then(receber=>{if(active){setNotificationsEnabled(receber);setNotificationPromptDismissed(false);setNotificationPromptOpen(!receber)}}).catch(()=>{if(active){setNotificationsEnabled(false);setNotificationPromptOpen(false);notify('Não foi possível consultar a preferência de notificações.')}});return()=>{active=false}},[sessionUserId,sessionCompanyId])
  useEffect(()=>{const media=window.matchMedia('(max-width: 720px)'),update=()=>setMobileLayout(media.matches);media.addEventListener('change',update);return()=>media.removeEventListener('change',update)},[])
  const toggleSidebar=()=>{document.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(details=>details.removeAttribute('open'));if(mobileLayout)setOpen(current=>!current);else setSidebarCollapsed(current=>!current)}
  const closeSidebar=()=>{if(mobileLayout)setOpen(false);else setSidebarCollapsed(true)}
  const sidebarVisible=mobileLayout?open:!sidebarCollapsed
  const systemSearch=useRef<HTMLInputElement>(null)
  useEffect(()=>{
    function focusSearch(event:KeyboardEvent){
      if(!systemSearch.current||event.defaultPrevented||!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='k'||document.querySelector('dialog[open],.modal-bg'))return
      event.preventDefault()
      if(mobileLayout)setOpen(true)
      else setSidebarCollapsed(false)
      requestAnimationFrame(()=>{systemSearch.current?.focus();systemSearch.current?.select()})
    }
    window.addEventListener('keydown',focusSearch)
    return ()=>window.removeEventListener('keydown',focusSearch)
  },[mobileLayout])
  const zoomImage=(event:React.MouseEvent<HTMLDivElement>)=>{
    const image=event.target
    if(!(image instanceof HTMLImageElement)||image.closest('.sidebar-company, .collapsed-sidebar-logo, .account-avatar-photo'))return
    event.preventDefault()
    event.stopPropagation()
    setImagePreview({src:image.currentSrc||image.src,alt:image.alt||'Imagem ampliada'})
  }
  useEffect(()=>{
    const ensureCloseButtons=()=>document.querySelectorAll<HTMLDetailsElement>('.row-actions').forEach(actions=>{const menu=actions.querySelector(':scope>div');if(!menu||menu.querySelector('.row-actions-close'))return;const close=document.createElement('button');close.type='button';close.className='row-actions-close';close.setAttribute('aria-label','Fechar ações');close.textContent='×';close.addEventListener('click',()=>actions.removeAttribute('open'));menu.prepend(close)})
    ensureCloseButtons();const observer=new MutationObserver(ensureCloseButtons);observer.observe(document.body,{childList:true,subtree:true});return()=>observer.disconnect()
  },[])

  const publicStore=window.location.pathname.match(/^\/app-web\/(\d+)\/?$/)
  const [changingStore,setChangingStore]=useState<string|null>(null)
  const isAdmin=!!currentUser&&(currentUser.access==='Administrador'||['0','1'].includes(currentUser.profileCode||''))
  const menuStore=isAdmin&&!publicStore?sessionCompanyId:null
  const openTickets=useOpenTickets(publicStore?null:sessionCompanyId,currentUser?.id)
  const [queue,setQueue]=useState<{store:string;total:number}>()
  useEffect(()=>{
    if(!menuStore)return
    const controller=new AbortController()
    let busy=false
    async function refresh(){
      if(busy||document.hidden||!menuStore)return
      busy=true
      try{
        const response=await fetch(apiBaseUrl+'/app-web/admin/'+encodeURIComponent(menuStore)+'/pedidos?fila=1&contagem=1',{credentials:'include',signal:controller.signal})
        const data=response.ok?await response.json():null
        if(!controller.signal.aborted)setQueue({store:menuStore,total:data?.total??0})
      }catch{if(!controller.signal.aborted)setQueue(undefined)}
      finally{busy=false}
    }
    void refresh()
    const timer=setInterval(refresh,5000)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
  },[menuStore,page])
  const saleKey='nexelo-sale-draft-'+(company.cod_emp||company.id_empresa||'empresa')+'-'+Number(currentUser?.userCode)
  const [draftStore,setDraftStore]=useState('')
  useEffect(()=>{
    function sync(){
      try{
        const draft=JSON.parse(localStorage.getItem(saleKey)||'null')
        setDraftStore(draft?.status==='NAO_ENVIADA'&&draft.cart?.length?saleKey:'')
      }catch{setDraftStore('')}
    }
    sync()
    window.addEventListener('storage',sync)
    window.addEventListener('sale-draft-change',sync)
    return ()=>{window.removeEventListener('storage',sync);window.removeEventListener('sale-draft-change',sync)}
  },[saleKey])
  const verificationRequests=commissionRequests.filter(request=>!isAdmin||salesCompanyFilter==='todas'||String(request.cod_emp)===salesCompanyFilter)
  const withdrawalRequests=isAdmin?verificationRequests:commissionRequests.filter(request=>String(request.cod_usu)===String(currentUser?.userCode))
  const pendingWithdrawals=withdrawalRequests.filter(request=>request.status==='PENDENTE').length
  const verificationCount=sales.filter(hasPendingReview).length+verificationRequests.filter(request=>request.status==='PENDENTE').length
  function menuBadge(target:Page){
    const count=target==='Suporte'?openTickets:target==='Solicitações'?pendingWithdrawals:target==='Verificação de vendas'?verificationCount:target==='Vendas'?Number(draftStore===saleKey):target==='Pedidos'&&queue?.store===menuStore?queue?.total:0
    if(!count)return null
    const title=target==='Suporte'?(count===1?'1 chamado aberto':count+' chamados abertos'):target==='Solicitações'?(count===1?'1 saque pendente':count+' saques pendentes'):target==='Verificação de vendas'?(count===1?'1 verificação pendente':count+' verificações pendentes'):target==='Vendas'?'Venda não finalizada':count===1?'1 pedido em aberto':count+' pedidos em aberto'
    return <b className="menu-counter" title={title} aria-label={title}>{count}</b>
  }
  if(publicStore)return <AppWebPublic key={publicStore[1]} companyId={publicStore[1]}/>
  if(authChecking||entryLoading)return <main className="auth-loading nexelo-entry-loading" role="status" aria-label="Carregando sistema"><img src={`${import.meta.env.BASE_URL}nexelo-carregamento.gif`} alt="Nexelo"/></main>
  if(!currentUser)return publicView==='login'?<Login error={loginError} login={login}/>:<Presentation enter={()=>goPublic('login')}/>
  const permissionFor=(target:Page):ScreenPermission=>currentUser.access==='Administrador'?fullPermission:currentUser.permissions[target==='Funções'?'Usuários':target==='PDV'?'Vendas':target]
  const canSee=(target:Page)=>target==='Perfil'?true:target==='Gerenciador'?isAdmin&&!!sessionCompanyId:target==='Planos'?Boolean(sessionCompanyId&&permissionFor('Caixa e financeiro').visualizar):target==='Suporte'?Boolean(sessionCompanyId):(target==='App Web'||target==='Catálogo'||target==='Pedidos'||target==='Cupons'||target==='Taxas de entrega'||target==='Histórico App Web')?(currentUser.access==='Administrador'||['0','1'].includes(currentUser.profileCode||'')):permissionFor(target).visualizar
  const canInsert=(target:Page)=>target==='Extrato'?false:permissionFor(target).inserir
  const canEdit=(target:Page)=>permissionFor(target).editar
  const canDelete=(target:Page)=>permissionFor(target).excluir

  const canManageCompanies=currentUser.profileId==='1'||currentUser.profileCode==='1'
  const openCompanyEditor=async(idEmpresa?:string)=>{
    if(!canManageCompanies){notify('Somente administradores podem gerenciar empresas.');return}
    if(!idEmpresa){setEditingCompany({...initialCompany,nome_fantasia:'',ativo:true});setCompanyModal(true);return}
    try{
      const response=await fetch(`${apiBaseUrl}/empresas/${encodeURIComponent(idEmpresa)}`,{credentials:'include'})
      const result=await response.json() as {empresa?:Partial<Company>;mensagem?:string;error?:string}
      if(!response.ok||!result.empresa){notify(result.mensagem||result.error||'Não foi possível carregar os dados da empresa');return}
      const loaded=Object.fromEntries(Object.entries(result.empresa).filter(([key])=>key!=='ativo').map(([key,value])=>[key,value==null?'':String(value)])) as Partial<Company>
      setEditingCompany({...initialCompany,...loaded,imagem:result.empresa.imagem??null,ativo:result.empresa.ativo!==false})
      setCompanyModal(true)
    }catch{notify('Não foi possível conectar à API da empresa')}
  }
  const saveCompany=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    if(!editingCompany||!canManageCompanies)return
    const form=new FormData(e.currentTarget)
    const edited=Object.fromEntries(['razao_social','nome_fantasia','cnpj','inscricao_estadual','email','telefone','cep','logradouro','cidade','estado','logo_url','regime_tributario','chave_pix'].map(field=>[field,String(form.get(field)||'')]))
    const {imagem:currentImage,...companyWithoutImage}=editingCompany
    const payload:Record<string,string|boolean|null|undefined>={...companyWithoutImage,...edited,id_empresa:undefined,ativo:editingCompany.ativo}
    try{
      const imageFile=form.get('imagem')
      if(imageFile instanceof File&&imageFile.size>0){
        if(!['image/png','image/jpeg','image/webp','image/gif'].includes(imageFile.type)){notify('Selecione uma imagem PNG, JPEG, WEBP ou GIF');return}
        if(imageFile.size>5*1024*1024){notify('A imagem deve possuir no máximo 5 MB');return}
        payload.imagem=await imageFileToDataUrl(imageFile)
      }else if(form.get('remover_imagem')==='on')payload.imagem=null
      const creating=!editingCompany.id_empresa
      const endpoint=creating?`${apiBaseUrl}/empresas`:`${apiBaseUrl}/empresas/${encodeURIComponent(editingCompany.id_empresa)}`
      const response=await fetch(endpoint,{method:creating?'POST':'PUT',headers:{'Content-Type':'application/json','X-Usuario-Id':String(currentUser.id)},credentials:'include',body:JSON.stringify(payload)})
      const result=await response.json() as {empresa?:Company;mensagem?:string;error?:string;erros?:string[]}
      if(!response.ok||!result.empresa){notify(result.erros?.join(' ')||result.mensagem||result.error||'Não foi possível salvar os dados da empresa');return}
      const saved={...initialCompany,...result.empresa,imagem:result.empresa.imagem??currentImage??null}
      setCompanies(current=>{const summary:ApiCompanyAccess=saved;return creating?[...current,summary].sort((a,b)=>(a.nome_fantasia||a.razao_social).localeCompare(b.nome_fantasia||b.razao_social)) : current.map(item=>String(item.id_empresa)===saved.id_empresa?summary:item)})
      if(saved.id_empresa===sessionCompanyId)setCompany(saved)
      setEditingCompany(null);setCompanyModal(false);notify(result.mensagem||'Empresa salva com sucesso')
    }catch{notify('Não foi possível conectar à API da empresa')}
  }

  async function toggleStore(store:ApiCompanyAccess){
    const id=String(store.id_empresa)
    if(changingStore||!canManageCompanies)return
    const ativo=store.ativo===false
    if(!ativo&&id===sessionCompanyId){notify('Selecione outra loja antes de desativar a atual.');return}
    if(!ativo&&!window.confirm('Desativar '+(store.nome_fantasia||store.razao_social)+' e suspender novos pedidos na vitrine?'))return
    setChangingStore(id)
    try{
      const response=await fetch(apiBaseUrl+'/empresas/'+id+'/status',{
        method:'PATCH',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({ativo})
      })
      const data=await response.json()
      if(!response.ok){notify(data.mensagem||'Erro ao atualizar loja.');return}
      setCompanies(list=>list.map(item=>String(item.id_empresa)===id?{...item,ativo:data.ativo}:item))
      if(!ativo&&catalogCompany===id)setCatalogCompany(sessionCompanyId||'')
      notify(ativo?'Loja ativada':'Loja desativada')
    }catch{notify('Falha ao atualizar a loja.')}
    finally{setChangingStore(null)}
  }
  const selectCompany=(selected:ApiCompanyAccess)=>{
    if(selected.ativo===false||changingStore)return
    const id=String(selected.id_empresa)
    setSessionCompanyId(id);setPage('Visão geral');setOpen(false);notify(`Empresa ${selected.nome_fantasia||selected.razao_social} selecionada`)
  }
  const deleteCompany=async(selected:ApiCompanyAccess)=>{
    if(!canManageCompanies)return
    const id=String(selected.id_empresa)
    if(id===sessionCompanyId){notify('Selecione outra empresa antes de excluir a empresa atual');return}
    if(!window.confirm(`Excluir a empresa “${selected.nome_fantasia||selected.razao_social}”? Esta ação só será permitida se não houver dados vinculados.`))return
    try{
      const response=await fetch(`${apiBaseUrl}/empresas/${encodeURIComponent(id)}`,{method:'DELETE',headers:{'X-Usuario-Id':String(currentUser.id)},credentials:'include'})
      const result=await response.json() as {mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível excluir a empresa');return}
      setCompanies(current=>current.filter(item=>String(item.id_empresa)!==id));notify(result.mensagem||'Empresa excluída com sucesso')
    }catch{notify('Não foi possível conectar à API da empresa')}
  }
  const saveClient=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const optional=(field:string)=>String(form.get(field)||'').trim()||null
    const payload:Record<string,string|boolean|number|null|Array<string>>={
      nome:String(form.get('nome')||'').trim(),tipo_pessoa:String(form.get('tipo_pessoa')||'F'),cpf_cnpj:optional('cpf_cnpj'),email:optional('email'),telefone:optional('telefone'),cep:optional('cep'),endereco:optional('endereco'),numero:optional('numero'),bairro:optional('bairro'),cidade:optional('cidade'),uf:optional('uf')?.toUpperCase()||null,observacoes:optional('observacoes'),ativo:form.get('ativo')==='true',
    }
    const editingId=editingClient?clientId(editingClient):undefined
    if(editingId!==undefined)payload.id=editingId
    try{
      const response=await fetch(`${apiBaseUrl}/clientes?cod_emp=${encodeURIComponent(sessionCompanyId||'')}`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({...payload,cod_emp:sessionCompanyId})})
      const result=await response.json() as {cliente?:ApiClient;mensagem?:string;erros?:string[]}
      if(!response.ok||!result.cliente){notify(result.erros?.[0]||result.mensagem||'Não foi possível salvar o cliente');return}
      const saved=result.cliente
      const updated=editingId===undefined?[...clients,saved]:clients.map(client=>String(clientId(client))===String(clientId(saved)??editingId)?saved:client)
      setClients(updated);setItems(current=>({...current,Clientes:updated.map(clientItem)}));setClientModal(false);setEditingClient(null);notify(result.mensagem||'Cliente salvo com sucesso')
    }catch{notify('Não foi possível conectar à API de clientes')}
  }
  const quickCreateClient=async(name:string):Promise<ApiClient|null>=>{
    const normalizedName=name.trim()
    if(!normalizedName||!sessionCompanyId)return null
    try{
      const response=await fetch(`${apiBaseUrl}/clientes?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({cod_emp:sessionCompanyId,nome:normalizedName,tipo_pessoa:'F',cpf_cnpj:null,email:null,telefone:null,cep:null,endereco:null,numero:null,bairro:null,cidade:null,uf:null,observacoes:'Cadastro rápido realizado durante a venda',ativo:true})})
      const result=await response.json() as {cliente?:ApiClient;mensagem?:string;erros?:string[]}
      if(!response.ok||!result.cliente){notify(result.erros?.[0]||result.mensagem||'Não foi possível cadastrar o cliente');return null}
      const saved=result.cliente
      setClients(current=>[...current,saved]);setItems(current=>({...current,Clientes:[...(current.Clientes||[]),clientItem(saved)]}));notify(result.mensagem||`Cliente “${saved.nome}” cadastrado e selecionado`)
      return saved
    }catch{notify('Não foi possível conectar à API de clientes');return null}
  }
  const openClient=(item?:Item)=>{
    const client=item?clients.find(candidate=>String(clientId(candidate))===String(item.id)):null
    if(item&&!client){notify('Cliente não encontrado na lista atual');return}
    setEditingClient(client||null);setClientModal(true)
  }
  const saveService=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    const crossCompany=Boolean(editingService&&isAdmin&&catalogCompany&&catalogCompany!==sessionCompanyId)
    const targetCompany=crossCompany?catalogCompany:sessionCompanyId
    const form=new FormData(e.currentTarget)
    const optional=(field:string)=>String(form.get(field)||'').trim()||null
    const price=Number(form.get('valor')||0),commissionValue=Number(form.get('comissao_valor')||0),commissionPercent=Number(form.get('comissao_percentual')||0)
    if(commissionValue<0||commissionPercent<0||commissionPercent>100){notify('A comissão deve ser um valor positivo ou uma porcentagem entre 0% e 100%');return}
    if(commissionValue>0&&commissionPercent>0){notify('Preencha a comissão em reais ou em porcentagem, não as duas');return}
    const commission=commissionValue>0?commissionValue:price*commissionPercent/100
    const payload:Record<string,string|boolean|number|null|string[]>={codigo:optional('codigo'),nome:String(form.get('nome')||'').trim(),descricao:optional('descricao'),valor:String(form.get('valor')||'0'),duracao_minutos:optional('duracao_minutos'),comissao:commission.toFixed(2),cod_categoria:optional('cod_categoria'),ativo:form.get('ativo')==='true',empresas:form.getAll('empresas').map(String)}
    if(editingService?.id!==undefined)payload.id=editingService.id
    try{
      const response=await fetch(`${apiBaseUrl}/servicos${crossCompany?'/edicao-administrador':''}?cod_emp=${encodeURIComponent(targetCompany||'')}`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({...payload,cod_emp:targetCompany})})
      const result=await response.json() as {servico?:ApiService;mensagem?:string;erros?:string[]}
      if(!response.ok||!result.servico){notify(result.erros?.[0]||result.mensagem||'Não foi possível salvar o serviço');return}
      let webWarning=''
      if(form.has('app_web_original')&&result.servico.id!=null&&targetCompany){
        const enabled=form.get('app_web')==='on',original=form.get('app_web_original')==='true'
        if(enabled!==original){try{
          const webResponse=await fetch(`${apiBaseUrl}/app-web/admin/${encodeURIComponent(targetCompany)}/servicos/${encodeURIComponent(String(result.servico.id))}`,{method:'PUT',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({ativo:enabled})})
          if(!webResponse.ok){const webResult=await webResponse.json() as {mensagem?:string};webWarning=webResult.mensagem||'Não foi possível atualizar o App Web.'}
        }catch{webWarning='Não foi possível atualizar o App Web.'}}
      }
      if(crossCompany){setCatalogRevision(value=>value+1);setServiceModal(false);setEditingService(null);notify(webWarning?`Serviço salvo. ${webWarning}`:result.mensagem||'Serviço salvo com sucesso');return}
      const category=categories.find(item=>String(item.cod_categoria)===String(result.servico?.cod_categoria)),saved={...result.servico,categoria_nome:category?.nome||null,categoria_descricao:category?.descricao||null}
      const updated=editingService?.id===undefined?[...services,saved]:services.map(service=>String(service.id)===String(saved.id)?saved:service)
      setServices(updated);setItems(current=>({...current,Serviços:updated.map(serviceItem)}));setServiceModal(false);setEditingService(null);notify(webWarning?`Serviço salvo. ${webWarning}`:result.mensagem||'Serviço salvo com sucesso')
    }catch{notify('Não foi possível conectar à API de serviços')}
  }
  const openService=(item?:Item)=>{
    const service=item?(catalogOther?catalogData.services:services).find(candidate=>String(candidate.id)===String(item.id)):null
    if(item&&!service){notify('Serviço não encontrado na lista atual');return}
    setEditingService(service||null);setServiceModal(true)
  }
  const openAdditional=(item?:Item)=>{
    const additional=item?additionals.find(candidate=>String(candidate.id)===String(item.id)):null
    if(item&&!additional){notify('Adicional não encontrado na lista atual');return}
    setEditingAdditional(additional||null);setAdditionalModal(true)
  }
  const saveAdditional=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    const form=new FormData(e.currentTarget),editingId=editingAdditional?.id
    const payload={cod_adicional:String(form.get('cod_adicional')||'').trim(),nome:String(form.get('nome')||'').trim(),preco:String(form.get('preco')||'0'),ativo:form.get('ativo')==='true'}
    try{
      const response=await fetch(`${apiBaseUrl}/adicionais${editingId==null?'':`/${encodeURIComponent(String(editingId))}`}?cod_emp=${encodeURIComponent(sessionCompanyId||'')}`,{method:editingId==null?'POST':'PUT',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({...payload,cod_emp:sessionCompanyId})})
      const result=await response.json() as {adicional?:ApiAdditional;mensagem?:string}
      if(!response.ok||!result.adicional){notify(result.mensagem||'Não foi possível salvar o adicional');return}
      const updated=editingId==null?[...additionals,result.adicional]:additionals.map(additional=>String(additional.id)===String(editingId)?result.adicional as ApiAdditional:additional)
      setAdditionals(updated);setAdditionalModal(false);setEditingAdditional(null);notify(result.mensagem||'Adicional salvo com sucesso')
    }catch{notify('Não foi possível conectar à API de adicionais')}
  }
  const deleteAdditional=async(item:Item)=>{
    if(!isAdmin||!window.confirm(`Deseja excluir definitivamente o adicional “${item.name}”?`))return
    try{
      const response=await fetch(`${apiBaseUrl}/adicionais/${encodeURIComponent(String(item.id))}?cod_emp=${encodeURIComponent(sessionCompanyId||'')}`,{method:'DELETE',credentials:'include'})
      const result=await response.json() as {mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível excluir o adicional');return}
      setAdditionals(current=>current.filter(additional=>String(additional.id)!==String(item.id)));notify(result.mensagem||'Adicional excluído com sucesso')
    }catch{notify('Não foi possível conectar à API de adicionais')}
  }
  const saveProduct=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    const crossCompany=Boolean(editingProduct&&isAdmin&&catalogCompany&&catalogCompany!==sessionCompanyId)
    const targetCompany=crossCompany?catalogCompany:sessionCompanyId
    const form=new FormData(e.currentTarget)
    const optional=(field:string)=>String(form.get(field)||'').trim()||null
    const salePrice=Number(form.get('preco_venda')||0),commissionValue=Number(form.get('comissao_valor')||0),commissionPercent=Number(form.get('comissao_percentual')||0)
    if(commissionValue<0||commissionPercent<0||commissionPercent>100){notify('A comissão deve ser um valor positivo ou uma porcentagem entre 0% e 100%');return}
    if(commissionValue>0&&commissionPercent>0){notify('Preencha a comissão em reais ou em porcentagem, não as duas');return}
    const commission=commissionValue>0?commissionValue:salePrice*commissionPercent/100
    const empresaEstoques:Record<string,string>={};form.forEach((value,key)=>{if(key.startsWith('estoque_empresa_'))empresaEstoques[key.slice('estoque_empresa_'.length)]=String(value)})
    const payload:Record<string,string|boolean|number|null|string[]|Record<string,string>>={
      cod_prod:optional('cod_prod'),codigo_barras:optional('codigo_barras'),nome:String(form.get('nome')||'').trim(),descricao:optional('descricao'),unidade:optional('unidade'),estoque:optional('estoque'),comissao:commission.toFixed(2),cod_categoria:optional('cod_categoria'),ativo:form.get('ativo')==='true',empresas:form.getAll('empresas').map(String),empresa_estoques:empresaEstoques,
    }
    if(crossCompany&&targetCompany&&editingProduct&&empresaEstoques[targetCompany]!==undefined){
      const original=Number(editingProduct.estoque||0),mainStock=Number(form.get('estoque')||0)
      if(mainStock!==original)empresaEstoques[targetCompany]=String(form.get('estoque'))
      else if(Number(empresaEstoques[targetCompany])!==original)payload.estoque=empresaEstoques[targetCompany]
    }
    payload.preco_custo=String(form.get('preco_custo')||'');payload.preco_venda=String(form.get('preco_venda')||'')
    if(editingProduct?.id!==undefined)payload.id=editingProduct.id
    try{
      const imageFile=form.get('imagem')
      if(imageFile instanceof File&&imageFile.size>0){
        if(!['image/png','image/jpeg','image/webp','image/gif'].includes(imageFile.type)){notify('Selecione uma imagem PNG, JPEG, WEBP ou GIF');return}
        if(imageFile.size>5*1024*1024){notify('A imagem deve possuir no máximo 5 MB');return}
        payload.imagem=await imageFileToDataUrl(imageFile)
      }else if(form.get('remover_imagem')==='on')payload.imagem=null
      const response=await fetch(`${apiBaseUrl}/produtos${crossCompany?'/edicao-administrador':''}?cod_emp=${encodeURIComponent(targetCompany||'')}`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({...payload,cod_emp:targetCompany})})
      const result=await response.json() as {produto?:ApiProduct;mensagem?:string;erros?:string[]}
      if(!response.ok||!result.produto){notify(result.erros?.[0]||result.mensagem||'Não foi possível salvar o produto');return}
      let webWarning=''
      if(form.has('app_web_original')&&result.produto.id!=null&&targetCompany){
        const enabled=form.get('app_web')==='on',original=form.get('app_web_original')==='true'
        if(enabled!==original){try{
          const webResponse=await fetch(`${apiBaseUrl}/app-web/admin/${encodeURIComponent(targetCompany)}/produtos/${encodeURIComponent(String(result.produto.id))}`,{method:'PUT',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({ativo:enabled})})
          if(!webResponse.ok){const webResult=await webResponse.json() as {mensagem?:string};webWarning=webResult.mensagem||'Não foi possível atualizar o App Web.'}
        }catch{webWarning='Não foi possível atualizar o App Web.'}}
      }
      if(crossCompany){setCatalogRevision(value=>value+1);setProductModal(false);setEditingProduct(null);notify(webWarning?`Produto salvo. ${webWarning}`:result.mensagem||'Produto salvo com sucesso');return}
      const apiProduct=result.produto
      const selectedCategory=categories.find(category=>String(category.cod_categoria)===String(apiProduct.cod_categoria))
      const savedProduct={...apiProduct,categoria_nome:selectedCategory?.nome||null,categoria_descricao:selectedCategory?.descricao||null}
      const previousCategory=editingProduct?.cod_categoria==null?null:String(editingProduct.cod_categoria),nextCategory=savedProduct.cod_categoria==null?null:String(savedProduct.cod_categoria)
      const updated=editingProduct?.id===undefined?[...products,savedProduct]:products.map(product=>String(product.id)===String(savedProduct.id)?savedProduct:product)
      setCategories(current=>current.map(category=>{const code=String(category.cod_categoria),change=(code===nextCategory?1:0)-(editingProduct&&code===previousCategory?1:0);return change?{...category,total_produtos:Math.max(0,Number(category.total_produtos||0)+change)}:category}))
      setProducts(updated);setItems(current=>({...current,'Produtos e estoque':updated.map(productItem)}));setProductModal(false);setEditingProduct(null);notify(webWarning?`Produto salvo. ${webWarning}`:result.mensagem||'Produto salvo com sucesso')
    }catch{notify('Não foi possível conectar à API de produtos')}
  }
  const openProduct=(item?:Item)=>{
    const product=item?(catalogOther?catalogData.products:products).find(candidate=>String(candidate.id)===String(item.id)):null
    if(item&&!product){notify('Produto não encontrado na lista atual');return}
    setEditingProduct(product||null);setProductModal(true)
  }
  const saveCategory=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    if(!sessionCompanyId)return
    const form=new FormData(e.currentTarget),payload={cod_categoria:String(form.get('cod_categoria')||'').trim(),nome:String(form.get('nome')||'').trim(),descricao:String(form.get('descricao')||'').trim()||null,cod_emp:sessionCompanyId}
    const editing=editingCategory!==null
    const route=editing?`/categorias/${encodeURIComponent(String(editingCategory.cod_categoria))}`:'/categorias'
    try{
      const response=await fetch(`${apiBaseUrl}${route}?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{method:editing?'PUT':'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify(payload)})
      const result=await response.json() as {categoria?:ApiCategory;mensagem?:string}
      if(!response.ok||!result.categoria){notify(result.mensagem||'Não foi possível salvar a categoria');return}
      const saved=result.categoria
      setCategories(current=>editing?current.map(category=>String(category.cod_categoria)===String(editingCategory.cod_categoria)?{...saved,total_produtos:category.total_produtos}:category):[...current,{...saved,total_produtos:0}].sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR')))
      const categoryProducts=editing&&String(editingCategory.cod_categoria)!==String(saved.cod_categoria)?products.map(product=>String(product.cod_categoria)===String(editingCategory.cod_categoria)?{...product,cod_categoria:saved.cod_categoria,categoria_nome:saved.nome,categoria_descricao:saved.descricao}:product):products.map(product=>String(product.cod_categoria)===String(saved.cod_categoria)?{...product,categoria_nome:saved.nome,categoria_descricao:saved.descricao}:product)
      setProducts(categoryProducts);setItems(current=>({...current,'Produtos e estoque':categoryProducts.map(productItem)}))
      setEditingCategory(null);e.currentTarget.reset();notify(result.mensagem||'Categoria salva com sucesso')
    }catch{notify('Não foi possível conectar à API de categorias')}
  }
  const deleteCategory=async(category:ApiCategory)=>{
    if(!sessionCompanyId||!window.confirm(`Excluir a categoria “${category.nome}”?`))return
    try{
      const response=await fetch(`${apiBaseUrl}/categorias/${encodeURIComponent(String(category.cod_categoria))}?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{method:'DELETE',credentials:'include'})
      const result=await response.json() as {mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível excluir a categoria');return}
      const uncategorized=products.map(product=>String(product.cod_categoria)===String(category.cod_categoria)?{...product,cod_categoria:null,categoria_nome:null,categoria_descricao:null}:product)
      setCategories(current=>current.filter(saved=>String(saved.cod_categoria)!==String(category.cod_categoria)));setProducts(uncategorized);setItems(current=>({...current,'Produtos e estoque':uncategorized.map(productItem)}));setEditingCategory(null);notify(result.mensagem||'Categoria excluída com sucesso')
    }catch{notify('Não foi possível conectar à API de categorias')}
  }
  const openRole=(item?:Item)=>{
    const role=item?roles.find(candidate=>String(candidate.id)===String(item.id)):null
    if(item&&!role){notify('Cargo não encontrado na lista atual');return}
    setEditingRole(role||null);setRoleModal(true)
  }
  const saveRole=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const payload={nome:String(form.get('nome')||'').trim(),descricao:String(form.get('descricao')||'').trim()||null,salario_base:String(form.get('salario_base')||'0'),ativo:form.get('ativo')==='true',cod_cargo:String(form.get('cod_cargo')||'').trim()||null}
    const editingId=editingRole?.id
    try{
      const response=await fetch(`${apiBaseUrl}/cargos${editingId==null?'':`/${encodeURIComponent(String(editingId))}`}?cod_emp=${encodeURIComponent(sessionCompanyId||'')}`,{method:editingId==null?'POST':'PUT',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({...payload,cod_emp:sessionCompanyId})})
      const result=await response.json() as {cargo?:ApiRole;mensagem?:string}
      if(!response.ok||!result.cargo){notify(result.mensagem||'Não foi possível salvar o cargo');return}
      const updated=editingId==null?[...roles,result.cargo]:roles.map(role=>String(role.id)===String(editingId)?result.cargo as ApiRole:role)
      setRoles(updated);setItems(current=>({...current,Cargos:updated.map(roleItem)}));setRoleModal(false);setEditingRole(null);notify(result.mensagem||'Cargo salvo com sucesso')
    }catch{notify('Não foi possível conectar à API de cargos')}
  }
  const deleteRole=async(item:Item)=>{
    if(!isAdmin||!window.confirm(`Deseja excluir definitivamente o cargo “${item.name}”?`))return
    try{
      const response=await fetch(`${apiBaseUrl}/cargos/${encodeURIComponent(String(item.id))}?cod_emp=${encodeURIComponent(sessionCompanyId||'')}`,{method:'DELETE',credentials:'include'})
      const result=await response.json() as {mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível excluir o cargo');return}
      const updated=roles.filter(role=>String(role.id)!==String(item.id))
      setRoles(updated);setItems(current=>({...current,Cargos:updated.map(roleItem)}));notify(result.mensagem||'Cargo excluído com sucesso')
    }catch{notify('Não foi possível conectar à API de cargos')}
  }
  const openFunction=(item?:Item)=>{
    const profile=item?profiles.find(candidate=>String(candidate.id)===String(item.id)):null
    if(item&&!profile){notify('Função não encontrada na lista atual');return}
    setEditingFunction(profile||null);setFunctionModal(true)
  }
  const saveFunction=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const payload={nome:String(form.get('nome')||'').trim(),descricao:String(form.get('descricao')||'').trim()||null,cod_fun:String(form.get('cod_fun')||'').trim()||null,ativo:form.get('ativo')==='true'}
    const editingId=editingFunction?.id
    try{
      const response=await fetch(`${apiBaseUrl}/funcoes${editingId==null?'':`/${encodeURIComponent(String(editingId))}`}?cod_emp=${encodeURIComponent(sessionCompanyId||'')}`,{method:editingId==null?'POST':'PUT',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({...payload,cod_emp:sessionCompanyId})})
      const result=await response.json() as {funcao?:ApiProfile;mensagem?:string}
      if(!response.ok||!result.funcao){notify(result.mensagem||'Não foi possível salvar a função');return}
      const updated=editingId==null?[...profiles,result.funcao]:profiles.map(profile=>String(profile.id)===String(editingId)?result.funcao as ApiProfile:profile)
      setProfiles(updated);setItems(current=>({...current,Funções:updated.map(functionItem)}));setFunctionModal(false);setEditingFunction(null);notify(result.mensagem||'Função salva com sucesso')
    }catch{notify('Não foi possível conectar à API de funções')}
  }
  const deleteFunction=async(item:Item)=>{
    if(!window.confirm(`Deseja excluir definitivamente a função “${item.name}”?`))return
    try{
      const response=await fetch(`${apiBaseUrl}/funcoes/${encodeURIComponent(String(item.id))}?cod_emp=${encodeURIComponent(sessionCompanyId||'')}`,{method:'DELETE',credentials:'include'})
      const result=await response.json() as {mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível excluir a função');return}
      const updated=profiles.filter(profile=>String(profile.id)!==String(item.id))
      setProfiles(updated);setItems(current=>({...current,Funções:updated.map(functionItem)}));notify(result.mensagem||'Função excluída com sucesso')
    }catch{notify('Não foi possível conectar à API de funções')}
  }
  const openEmployee=(item?:Item)=>{
    const employee=item?employees.find(candidate=>String(candidate.id)===String(item.id)):null
    if(item&&!employee){notify('Funcionário não encontrado na lista atual');return}
    setEditingEmployee(employee||null);setEmployeeModal(true)
  }
  const saveEmployee=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const optional=(field:string)=>String(form.get(field)||'').trim()||null
    const payload={cargo_id:optional('cargo_id'),nome:String(form.get('nome')||'').trim(),cpf:optional('cpf'),email:optional('email'),telefone:optional('telefone'),data_nascimento:optional('data_nascimento'),data_admissao:optional('data_admissao'),salario:optional('salario'),endereco:optional('endereco'),ativo:form.get('ativo')==='true',cod_perfil:optional('cod_perfil'),cod_usu:optional('cod_usu')}
    const editingId=editingEmployee?.id
    try{
      const response=await fetch(`${apiBaseUrl}/funcionarios${editingId==null?'':`/${encodeURIComponent(String(editingId))}`}?cod_emp=${encodeURIComponent(sessionCompanyId||'')}`,{method:editingId==null?'POST':'PUT',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({...payload,cod_emp:sessionCompanyId})})
      const result=await response.json() as {funcionario?:ApiEmployee;mensagem?:string}
      if(!response.ok||!result.funcionario){notify(result.mensagem||'Não foi possível salvar o funcionário');return}
      let saved=result.funcionario
      if(saved.id!=null){
        try{const detailResponse=await fetch(`${apiBaseUrl}/funcionarios/${encodeURIComponent(String(saved.id))}?cod_emp=${encodeURIComponent(sessionCompanyId||'')}`,{credentials:'include'});const detail=await detailResponse.json() as {funcionario?:ApiEmployee};if(detailResponse.ok&&detail.funcionario)saved=detail.funcionario}catch{/* O cadastro salvo continua válido sem os nomes relacionados. */}
      }
      const updated=editingId==null?[...employees,saved]:employees.map(employee=>String(employee.id)===String(saved.id)?saved:employee)
      setEmployees(updated);setItems(current=>({...current,Funcionários:updated.map(employeeItem)}));setEmployeeModal(false);setEditingEmployee(null);notify(editingId==null?'Funcionário criado com sucesso':'Funcionário atualizado com sucesso')
    }catch{notify('Não foi possível conectar à API de funcionários')}
  }
  const deleteEmployee=async(item:Item)=>{
    if(!isAdmin||!window.confirm(`Deseja excluir definitivamente o funcionário “${item.name}”?`))return
    try{
      const response=await fetch(`${apiBaseUrl}/funcionarios/${item.id}?cod_emp=${encodeURIComponent(sessionCompanyId||'')}`,{method:'DELETE',credentials:'include'})
      const result=await response.json() as {mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível excluir o funcionário');return}
      setEmployees(current=>current.filter(employee=>String(employee.id)!==String(item.id)));setItems(current=>({...current,Funcionários:(current.Funcionários||[]).filter(employee=>String(employee.id)!==String(item.id))}));notify(result.mensagem||'Funcionário excluído com sucesso')
    }catch{notify('Não foi possível conectar à API de funcionários')}
  }
  const saveCommissionRequest=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    if(!sessionCompanyId||!currentUser.userCode){notify('O usuário conectado não possui empresa ou cod_usu vinculado');return}
    const form=new FormData(e.currentTarget),targetUserCode=String(form.get('cod_usu')||currentUser.userCode).trim(),payload={cod_emp:sessionCompanyId,cod_usu:targetUserCode,solicitado_por:String(currentUser.id),valor:String(form.get('valor')||''),forma_pagamento:String(form.get('forma_pagamento')||'').trim()||null}
    try{
      const response=await fetch(`${apiBaseUrl}/solicitacoes-comissao`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify(payload)})
      const result=await response.json() as {solicitacao?:CommissionRequest;saldo?:CommissionBalance;mensagem?:string}
      if(!response.ok||!result.solicitacao){notify(result.mensagem||'Não foi possível enviar a solicitação');return}
      const targetUser=users.find(user=>String(user.userCode||user.code||user.id)===targetUserCode),saved:CommissionRequest={...result.solicitacao,funcionario_nome:targetUser?.name||currentUser.name,total_comissoes:result.saldo?.total_comissoes,total_aprovado:result.saldo?.total_aprovado,saldo_disponivel:result.saldo?.saldo_disponivel}
      setCommissionRequests(current=>[saved,...current]);if(result.saldo)setCommissionBalance(result.saldo);setCommissionRequestModal(false);notify(result.mensagem||'Solicitação enviada para aprovação')
    }catch{notify('Não foi possível conectar à API de solicitações')}
  }
  const analyzeCommissionRequest=async(request:CommissionRequest,approved:boolean)=>{
    if(!sessionCompanyId||!isAdmin)return
    if(!window.confirm(approved?`Aprovar a solicitação de ${currency(request.valor)}? O valor será descontado do saldo de comissão.`:`Recusar a solicitação de ${currency(request.valor)}?`))return
    try{
      const response=await fetch(`${apiBaseUrl}/solicitacoes-comissao/${encodeURIComponent(String(request.id))}/analisar`,{method:'PUT',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({cod_emp:request.cod_emp,analisado_por:String(currentUser.id),status:approved?'APROVADA':'RECUSADA'})})
      const result=await response.json() as {solicitacao?:CommissionRequest;saldo?:CommissionBalance;mensagem?:string}
      if(!response.ok||!result.solicitacao){notify(result.mensagem||'Não foi possível analisar a solicitação');return}
      setCommissionRequests(current=>current.map(saved=>String(saved.id)===String(request.id)?{...saved,...result.solicitacao,total_comissoes:result.saldo?.total_comissoes,total_aprovado:result.saldo?.total_aprovado,saldo_disponivel:result.saldo?.saldo_disponivel}:String(saved.cod_usu)===String(request.cod_usu)&&String(saved.cod_emp)===String(request.cod_emp)&&result.saldo?{...saved,total_comissoes:result.saldo.total_comissoes,total_aprovado:result.saldo.total_aprovado,saldo_disponivel:result.saldo.saldo_disponivel}:saved));if(result.saldo&&String(request.cod_usu)===String(currentUser.userCode)&&String(request.cod_emp)===String(sessionCompanyId))setCommissionBalance(result.saldo);notify(result.mensagem||'Solicitação analisada')
    }catch{notify('Não foi possível conectar à API de solicitações')}
  }
  const adjustCommissionBalance=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    if(!sessionCompanyId||!isAdmin||!currentUser.userCode){notify('Somente administradores podem ajustar o saldo disponível.');return}
    const form=new FormData(e.currentTarget),targetUserCode=String(form.get('cod_usu')||currentUser.userCode).trim()
    try{
      const response=await fetch(`${apiBaseUrl}/solicitacoes-comissao/ajustar-saldo`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({cod_emp:sessionCompanyId,cod_usu:targetUserCode,ajustado_por:String(currentUser.id),tipo:String(form.get('tipo')||''),valor:String(form.get('valor')||'')})})
      const result=await response.json() as {ajuste?:CommissionRequest;saldo?:CommissionBalance;mensagem?:string}
      const ajuste=result.ajuste
      if(!response.ok||!ajuste){notify(result.mensagem||'Não foi possível ajustar o saldo');return}
      if(String(targetUserCode)===String(currentUser.userCode)&&result.saldo)setCommissionBalance(result.saldo)
      setCommissionRequests(current=>String(targetUserCode)===String(currentUser.userCode)?[{...ajuste,funcionario_nome:currentUser.name,total_comissoes:result.saldo?.total_comissoes,total_aprovado:result.saldo?.total_aprovado,saldo_disponivel:result.saldo?.saldo_disponivel},...current]:current)
      setCommissionAdjustmentModal(false);notify(result.mensagem||'Saldo atualizado com sucesso')
    }catch{notify('Não foi possível conectar à API de solicitações')}
  }
  const resetAllWithdrawals=async()=>{
    if(!sessionCompanyId||!isAdmin)return
    if(!window.confirm('Deseja zerar os saques e o extrato de todos os usuários desta empresa? Esta ação não apaga as vendas.'))return
    try{
      const response=await fetch(`${apiBaseUrl}/solicitacoes-comissao/resetar`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({cod_emp:sessionCompanyId,administrado_por:String(currentUser.id)})})
      const result=await response.json() as {mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível zerar os saques');return}
      setCommissionRequests([]);setCommissionBalance(null);notify(result.mensagem||'Saques zerados com sucesso')
    }catch{notify('Não foi possível conectar à API de saques')}
  }
  const savePayment=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    if(!sessionCompanyId){notify('O usuário conectado não possui empresa vinculada');return}
    const form=new FormData(e.currentTarget)
    const usuarioId=String(form.get('usuario_id')||'')
    const employee=paymentEmployees.find(candidate=>String(candidate.usuario_id)===usuarioId)
    if(!employee){notify('Selecione um funcionário vinculado a um usuário');return}
    const payload={venda_id:null,caixa_id:null,forma_pagamento:String(form.get('forma_pagamento')||''),valor:String(form.get('valor')||''),status:String(form.get('status')||'PENDENTE'),referencia_externa:String(form.get('referencia_externa')||'').trim()||null,comprovante_url:null,observacoes:String(form.get('observacoes')||'').trim()||null,nome:`Pagamento para ${employee.nome}`}
    try{
      const response=await fetch(`${apiBaseUrl}/pagamentos/funcionario/${encodeURIComponent(usuarioId)}?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify(payload)})
      const result=await response.json() as {pagamento?:ApiPayment;mensagem?:string}
      if(!response.ok||!result.pagamento){notify(result.mensagem||'Não foi possível registrar o pagamento');return}
      const saved:ApiPayment={...result.pagamento,nome_funcionario:employee.nome,funcionario_id:employee.funcionario_id,nome_perfil:employee.nome_perfil}
      const updated=[saved,...payments]
      setPayments(updated);setItems(current=>({...current,Pagamentos:updated.map(paymentItem)}));setPaymentModal(false);notify('Pagamento vinculado ao funcionário com sucesso')
    }catch{notify('Não foi possível conectar à API de pagamentos')}
  }
  const saveFinancialMovement=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    if(!sessionCompanyId||!currentUser){notify('O usuário conectado não possui empresa vinculada');return}
    const form=new FormData(e.currentTarget),optional=(name:string)=>String(form.get(name)||'').trim()||null
    const payload={caixa_id:optional('caixa_id'),venda_id:optional('venda_id'),cliente_id:null,usuario_id:String(currentUser.id),tipo:String(form.get('tipo')||'SAIDA'),categoria:optional('categoria'),descricao:String(form.get('descricao')||'').trim(),valor:String(form.get('valor')||''),forma_pagamento:optional('forma_pagamento'),status:String(form.get('status')||'PENDENTE'),vencimento:optional('vencimento'),comprovante_url:null,observacoes:optional('observacoes')}
    const editingId=editingMovement?.id
    try{
      const response=await fetch(`${apiBaseUrl}/financeiro/movimentacoes${editingId==null?'':`/${encodeURIComponent(String(editingId))}`}?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{method:editingId==null?'POST':'PUT',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify(payload)})
      const result=await response.json() as {movimentacao?:ApiFinancialMovement;mensagem?:string}
      if(!response.ok||!result.movimentacao){notify(result.mensagem||'Não foi possível salvar a movimentação');return}
      const saved={...result.movimentacao,caixa_nome:cashboxes.find(cashbox=>String(cashbox.id)===String(result.movimentacao?.caixa_id))?.nome||null,usuario_nome:currentUser.name}
      setFinancialMovements(current=>editingId==null?[saved,...current]:current.map(movement=>String(movement.id)===String(editingId)?saved:movement));setFinanceModal(false);setEditingMovement(null);notify(result.mensagem||'Movimentação salva com sucesso')
    }catch{notify('Não foi possível conectar à API financeira')}
  }
  const saveCashbox=async(e:React.FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    if(!sessionCompanyId||!cashboxModal||!currentUser.userCode){notify('O usuário conectado não possui empresa ou cod_usu vinculado');return}
    const form=new FormData(e.currentTarget),closing=cashboxModal.mode==='close',cashbox=cashboxModal.cashbox
    const route=closing?`/financeiro/caixas/${encodeURIComponent(String(cashbox?.id))}/fechar`:'/financeiro/caixas'
    const payload=closing?{usuario_id:String(currentUser.id),saldo_final_informado:String(form.get('saldo_final_informado')||'')}:{nome:String(form.get('nome')||'').trim(),cod_usu:String(currentUser.userCode),forma_abertura:form.get('forma_abertura'),saldo_inicial:String(form.get('saldo_inicial')||'0'),observacoes:String(form.get('observacoes')||'').trim()||null}
    try{
      const response=await fetch(`${apiBaseUrl}${route}?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{method:closing?'PUT':'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify(payload)})
      const result=await response.json() as {caixa?:ApiCashbox;mensagem?:string}
      if(!response.ok||!result.caixa){notify(result.mensagem||'Não foi possível salvar o caixa');return}
      const saved:ApiCashbox={...result.caixa,usuario_abertura_nome:closing?cashbox?.usuario_abertura_nome:currentUser.name,saldo_dinheiro:closing?cashbox?.saldo_dinheiro:result.caixa.saldo_inicial,saldo_esperado:closing?cashbox?.saldo_esperado:result.caixa.saldo_inicial,diferenca_fechamento:closing?Number(result.caixa.saldo_final_informado)-Number(cashbox?.saldo_esperado??cashbox?.saldo_dinheiro??cashbox?.saldo_inicial??0):null}
      setCashboxes(current=>closing?current.map(item=>String(item.id)===String(saved.id)?saved:item):[saved,...current]);setCashboxModal(null);notify(result.mensagem||'Caixa salvo com sucesso')
    }catch{notify('Não foi possível conectar à API do caixa')}
  }
  const reopenCashbox=async(cashbox:ApiCashbox)=>{
    if(!sessionCompanyId||!window.confirm(`Deseja reabrir o caixa “${cashbox.nome}”?`))return
    try{
      const response=await fetch(`${apiBaseUrl}/financeiro/caixas/${encodeURIComponent(String(cashbox.id))}/reabrir?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{method:'PUT',credentials:'include'})
      const result=await response.json() as {caixa?:ApiCashbox;mensagem?:string}
      if(!response.ok||!result.caixa){notify(result.mensagem||'Não foi possível reabrir o caixa');return}
      setCashboxes(current=>current.map(saved=>String(saved.id)===String(cashbox.id)?{...cashbox,...result.caixa,saldo_dinheiro:cashbox.saldo_dinheiro,saldo_esperado:cashbox.saldo_esperado,diferenca_fechamento:null}:saved));notify(result.mensagem||'Caixa reaberto com sucesso')
    }catch{notify('Não foi possível conectar à API do caixa')}
  }
  const deleteCashbox=async(cashbox:ApiCashbox)=>{
    if(!sessionCompanyId||!window.confirm(`Excluir definitivamente o caixa “${cashbox.nome}”?`))return
    try{
      const response=await fetch(`${apiBaseUrl}/financeiro/caixas/${encodeURIComponent(String(cashbox.id))}?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{method:'DELETE',credentials:'include'})
      const result=await response.json() as {mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível excluir o caixa');return}
      setCashboxes(current=>current.filter(saved=>String(saved.id)!==String(cashbox.id)));notify(result.mensagem||'Caixa excluído com sucesso')
    }catch{notify('Não foi possível conectar à API do caixa')}
  }
  const deleteFinancialMovement=async(movement:ApiFinancialMovement)=>{
    if(!isAdmin||!sessionCompanyId||!window.confirm(`Deseja excluir definitivamente “${movement.descricao}”?`))return
    try{
      const response=await fetch(`${apiBaseUrl}/financeiro/movimentacoes/${encodeURIComponent(String(movement.id))}?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{method:'DELETE',credentials:'include'})
      const result=await response.json() as {mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível excluir a movimentação');return}
      setFinancialMovements(current=>current.filter(saved=>String(saved.id)!==String(movement.id)));notify(result.mensagem||'Movimentação excluída com sucesso')
    }catch{notify('Não foi possível conectar à API financeira')}
  }
  const deleteApiItem=async(targetPage:'Clientes'|'Serviços'|'Produtos e estoque',item:Item)=>{
    if(!isAdmin||!window.confirm(`Deseja excluir definitivamente “${item.name}”?`))return
    const route=targetPage==='Clientes'?'clientes':targetPage==='Serviços'?'servicos':'produtos'
    try{
      const response=await fetch(`${apiBaseUrl}/${route}/${item.id}?cod_emp=${encodeURIComponent(sessionCompanyId||'')}`,{method:'DELETE',credentials:'include'})
      const result=await response.json() as {mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível excluir o cadastro');return}
      if(targetPage==='Clientes')setClients(current=>current.filter(client=>String(clientId(client))!==String(item.id)))
      if(targetPage==='Serviços')setServices(current=>current.filter(service=>String(service.id)!==String(item.id)))
      if(targetPage==='Produtos e estoque'){const removed=products.find(product=>String(product.id)===String(item.id));setProducts(current=>current.filter(product=>String(product.id)!==String(item.id)));if(removed?.cod_categoria!=null)setCategories(current=>current.map(category=>String(category.cod_categoria)===String(removed.cod_categoria)?{...category,total_produtos:Math.max(0,Number(category.total_produtos||0)-1)}:category))}
      setItems(current=>({...current,[targetPage]:(current[targetPage]||[]).filter(saved=>String(saved.id)!==String(item.id))}))
      notify(result.mensagem||'Cadastro excluído com sucesso')
    }catch{notify('Não foi possível conectar à API para excluir o cadastro')}
  }
  const deleteItem=(targetPage:Page,item:Item)=>{
    if(!isAdmin||!window.confirm('Deseja realmente excluir “'+item.name+'”?'))return
    setItems(current=>({...current,[targetPage]:(current[targetPage]||[]).filter(saved=>saved.id!==item.id)}))
    notify('Cadastro excluído com sucesso')
  }
  const finishSale=async(sale:NewSale,reportError=notify):Promise<boolean>=>{
    if(!sessionCompanyId){reportError('O usuário conectado não possui empresa vinculada');return false}
    if(!currentUser.userCode||!currentUser.profileId){reportError('O usuário conectado não possui cod_usu ou função vinculada');return false}
    const sellerCode=Number(currentUser.userCode)
    const nextCode=String(sales.filter(record=>record.sellerId===sellerCode).reduce((largest,record)=>Math.max(largest,Number(record.id)||0),0)+1)
    const payload={
      cupom:sale.coupon,canal:sale.channel,cod_venda:nextCode,cod_perfil:currentUser.profileId,cliente_id:sale.clientId,caixa_id:cashboxes.find(cashbox=>cashbox.status==='ABERTO')?.id??null,desconto:sale.discount.toFixed(2),troco:sale.change.toFixed(2),status:'PENDENTE',forma_pagamento:paymentCode(sale.payment),observacoes:sale.observation,
      ...(sale.delivery&&{entrega:sale.delivery}),
      itens:sale.items.map(item=>({tipo_item:item.kind==='Produto'?'PRODUTO':'SERVICO',produto_id:item.kind==='Produto'?item.sourceId:null,servico_id:item.kind==='Serviço'?item.sourceId:null,descricao:saleLineDescription(item),quantidade:String(item.quantity),valor_unitario:saleLineUnitPrice(item).toFixed(2),desconto:Number(item.discount||0).toFixed(2),comissao_percentual:'0',comissao_valor:(item.commissionValue*item.quantity).toFixed(2),status_verificacao:'PENDENTE'})),
    }
    try{
      const response=await fetch(`${apiBaseUrl}/vendas?${saleScope(sessionCompanyId,currentUser.userCode)}`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify(payload)})
      const result=await response.json() as {sucesso?:boolean;venda?:ApiSale;mensagem?:string}
      if(!response.ok||!result.venda){reportError(result.mensagem||'Não foi possível registrar a venda');return false}
      const saved=saleFromApi(result.venda,users,clients)
      setSales(current=>[saved,...current.filter(record=>!(record.id===saved.id&&record.sellerId===saved.sellerId))])
      void refreshProducts()
      if(sale.payment==='Dinheiro'&&payload.caixa_id!=null){
        setCashboxes(current=>current.map(cashbox=>{
          if(String(cashbox.id)!==String(payload.caixa_id))return cashbox
          const saldoAtual=Number(cashbox.saldo_final_informado??cashbox.saldo_esperado??cashbox.saldo_inicial)+Math.max(0,saved.total-saved.discount)
          return {...cashbox,saldo_final_informado:saldoAtual,saldo_dinheiro:saldoAtual,saldo_esperado:saldoAtual}
        }))
      }
       void shareSaleReceipt(saved,saleCompanyName(saved.companyId));notify(sale.payment==='Dinheiro'&&payload.caixa_id==null?'Venda registrada. Nenhum caixa foi aberto; o valor não foi lançado no caixa.':'Venda registrada e comprovante pronto para compartilhar')
      return true
    }catch{reportError('Não foi possível conectar à API de vendas');return false}
  }
  const deleteSaleFromHistory=async(sale:SaleRecord):Promise<void>=>{
    if(!sessionCompanyId||!sale.databaseId){notify('A venda não possui empresa ou identificador interno válido');return}
    if(!window.confirm(`Excluir definitivamente a venda #${sale.id}? Esta ação não pode ser desfeita.`))return
    try{
      const response=await fetch(`${apiBaseUrl}/vendas/empresa/${encodeURIComponent(sale.databaseId)}?cod_emp=${encodeURIComponent(sale.companyId)}`,{method:'DELETE',credentials:'include'})
      const result=await response.json() as {mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível excluir a venda');return}
      setSales(current=>current.filter(saved=>saved.databaseId!==sale.databaseId))
      void refreshProducts()
      notify(result.mensagem||'Venda excluída com sucesso')
    }catch{notify('Não foi possível conectar à API para excluir a venda')}
  }
  const resetSalesHistory=async():Promise<void>=>{
    if(!sessionCompanyId||!currentUser.id){notify('A empresa ou o usuário conectado não foi identificado');return}
    const confirmation=await requestCredential('Esta ação excluirá todas as vendas do histórico e das verificações da empresa atual e devolverá os produtos ao estoque.')
    if(confirmation===null)return
    try{
      const response=await fetch(`${apiBaseUrl}/vendas/empresa?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{method:'DELETE',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({credencial:confirmation})})
      const result=await response.json() as {total?:number;mensagem?:string}
      if(!response.ok){notify(result.mensagem||'Não foi possível resetar o histórico');return}
      setSales([]);void refreshProducts();notify(result.mensagem||'Histórico e verificações resetados com sucesso')
    }catch{notify('Não foi possível conectar à API para resetar o histórico')}
  }
  const clearFinance=async()=>{
    const paymentsPage=page==='Pagamentos'
    const records=paymentsPage?'todos os pagamentos registrados':'todos os caixas abertos e fechados e todas as movimentações'
    const store=company.id_empresa===sessionCompanyId?company.nome_fantasia:''
    if(!sessionCompanyId||!isAdmin)return
    const confirmation=await requestCredential(`Apagar definitivamente ${records} da empresa #${sessionCompanyId} ${store}?`)
    if(confirmation===null)return
    try{
      const area=paymentsPage?'pagamentos':'caixas'
      const response=await fetch(`${apiBaseUrl}/financeiro/limpeza/${area}?cod_emp=${encodeURIComponent(sessionCompanyId)}`,{
        method:'DELETE',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({credencial:confirmation})
      })
      const result=await response.json()
      if(!response.ok||!result.sucesso){notify(result.mensagem||'Falha ao apagar os registros.');return}
      setFinanceRevision(value=>value+1)
      notify(paymentsPage?'Pagamentos apagados.':'Caixas e movimentações apagados.')
    }catch{notify('Falha ao consultar a API financeira.')}
  }
  const reviewSale=async(saleDatabaseId:string,kind:'Produto'|'Serviço',approved:boolean):Promise<void>=>{
    if(!isAdmin)return
    const sale=sales.find(record=>record.databaseId===saleDatabaseId||record.id===saleDatabaseId)
    if(!sale)return
    const statusKey=kind==='Produto'?'productStatus':'serviceStatus'
    if(sale[statusKey]!=='Pendente')return
    const categoryItems=sale.items.filter(item=>item.kind===kind&&item.verificationStatus==='Pendente')
    if(!categoryItems.length||categoryItems.some(item=>!item.apiId)){notify('Os itens desta venda não possuem identificador da API');return}
    const apiDecision=approved?'CONFIRMADA':'RECUSADA'
    if(!sale.databaseId||!sessionCompanyId){notify('A venda não possui empresa ou identificador interno válido');return}
    try{
      let updatedSale:ApiSale|undefined
      for(const item of categoryItems){
        const payload={status_verificacao:apiDecision,verificado_por:String(currentUser.id)}
        const response=await fetch(`${apiBaseUrl}/vendas/empresa/${encodeURIComponent(sale.databaseId)}/itens/${encodeURIComponent(item.apiId as string)}/verificar?cod_emp=${encodeURIComponent(sale.companyId)}`,{method:'PUT',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify(payload)})
        const result=await response.json() as {sucesso?:boolean;venda?:ApiSale;mensagem?:string}
        if(!response.ok||!result.sucesso||!result.venda)throw new Error(result.mensagem||'Não foi possível verificar um item da venda')
        updatedSale=result.venda
      }
      if(!updatedSale)throw new Error('Nenhum item foi atualizado')
      const updated=saleFromApi(updatedSale,users,clients)
      setSales(current=>current.map(record=>record.databaseId===sale.databaseId?updated:record))
      if(kind==='Produto')void refreshProducts()
      notify(approved?`${kind==='Produto'?'Venda':'Serviço'} confirmado com sucesso`:`${kind==='Produto'?'Venda':'Serviço'} recusado`)
    }catch(error){
      try{
        const response=await fetch(`${apiBaseUrl}/vendas/empresa?cod_emp=${encodeURIComponent(sale.companyId)}`,{credentials:'include',cache:'no-store'})
        const result=await response.json() as {vendas?:ApiSale[]}
        const freshApi=result.vendas?.find(record=>String(record.id)===sale.databaseId)
        if(response.ok&&freshApi){const fresh=saleFromApi(freshApi,users,clients);setSales(current=>current.map(record=>record.databaseId===sale.databaseId?fresh:record))}
      }catch{/* A mensagem original da falha é mais útil que a falha de recarga. */}
      notify(error instanceof Error?error.message:'Erro ao confirmar a venda')
    }
  }
  const manageUser=async(user:UserAccount,action:UserManagementAction)=>{
    if(!isAdmin||user.id===currentUser.id)throw new Error('Esta ação não está disponível para essa conta.')
    const base=`${apiBaseUrl}/usuarios/${encodeURIComponent(String(user.id))}`
    const deleting=action==='excluir'
    const response=await fetch(deleting?`${base}?cod_emp=${encodeURIComponent(user.companyId||'')}`:`${base}/acesso`,deleting
      ? {method:'DELETE',credentials:'include'}
      : {method:'PATCH',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({ativo:action==='ativar'})})
    const result=await response.json().catch(()=>null) as {mensagem?:string;ativo?:boolean}|null
    if(!response.ok||!result)throw new Error(result?.mensagem||'Não foi possível atualizar a conta.')
    setUsers(current=>deleting?current.filter(saved=>saved.id!==user.id):current.map(saved=>saved.id===user.id?{...saved,status:result.ativo?'Ativo':'Inativo'}:saved))
    setUserListRevision(value=>value+1)
    notify(deleting?'Usuário excluído.':result.ativo?'Usuário ativado.':'Usuário desativado.')
  }
  const visibleMenu=menu.map(([group,links])=>[group,links.filter(([target])=>canSee(target))] as [string,[Page,string,string?][]]).filter(([,links])=>links.length)
  const normalizeMenu=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
  const query=normalizeMenu(search)
  const matches=visibleMenu.map(([group,links])=>[group,links.filter(([target,,label])=>
    normalizeMenu(label||target).includes(query)||normalizeMenu(target).includes(query)||normalizeMenu(group).includes(query)
  )] as typeof visibleMenu[number]).filter(([,links])=>links.length)
  const results=matches.flatMap(([,links])=>links)
  const firstMatch=results.find(([target,,label])=>normalizeMenu(label||target)===query)?.[0]??results[0]?.[0]

  const catalogOther=Boolean(catalogCompany&&catalogCompany!==sessionCompanyId&&['Produtos e estoque','Serviços','Clientes','Funcionários'].includes(page))
  const catalogData=catalogView.key===page+':'+catalogCompany?catalogView:{...catalogView,products:[],categories:[],services:[],additionals:[],clients:[],employees:[],error:'',loading:true}
  const saleCompanyName=(companyId:string)=>{
    const store=companies.find(candidate=>String(candidate.id_empresa)===companyId)
    const details=store||(company.id_empresa===companyId?company:undefined)
    return details?.nome_fantasia||details?.razao_social||`Empresa #${companyId}`
  }
  const managerStores=companies.filter(store=>store.ativo!==false&&(currentUser.companyIds.includes(String(store.id_empresa))||String(store.id_empresa)===sessionCompanyId))
  const managerId=managerStores.some(store=>String(store.id_empresa)===managerStore)?managerStore:sessionCompanyId
  const showMyProfile=()=>{setPage('Perfil');setSearch('');closeSidebar()}
  if(page==='PDV')return <main className="pdv-shell">
    <PdvPage key={sessionCompanyId} companyId={sessionCompanyId||''} products={products} services={services} clients={clients} additionals={additionals}
      canSell={canInsert('Vendas')} finish={finishSale} notify={notify}
      companyName={company.nome_fantasia||company.razao_social||'Empresa'}
      sellerName={currentUser.name}
      onOrderCreated={isAdmin?id=>{setSearch('');setPage('Pedidos');notify(`Pedido #${id} criado no PDV Web.`)}:undefined}
      onExit={()=>{setSearch('');setPage(canSee('App Web')?'App Web':'Vendas')}}/>
    {toast&&<div className="toast" role="status">{toast}</div>}
  </main>
  return <div className={'app'+(sidebarCollapsed?' sidebar-collapsed':'')} style={{'--sidebar-width':`${sidebarWidth}px`} as React.CSSProperties} onClickCapture={zoomImage}>
    {sessionCompanyId&&page!=='Suporte'&&page!=='Vendas'&&!(mobileLayout&&open)&&<button
      className="support-fab" type="button" aria-label="Falar com suporte" title="Falar com suporte"
      onClick={()=>{setPage('Suporte');setSearch('');closeSidebar()}}>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4.1-.9L3 21l1.4-4.8A9 9 0 1 1 21 11.5Z"/>
        <path d="M8 11.5h.01M12 11.5h.01M16 11.5h.01" strokeLinecap="round" strokeWidth="2.4"/>
      </svg>
    </button>}
    <aside className={open?'open':''}>
      <div className="brand brand-wordmark"><b>Nexelo</b></div>
      <button type="button" className={`company sidebar-company ${canManageCompanies?'editable':''}`}
        disabled={!canManageCompanies} onClick={()=>{setPage('Empresas');setSearch('');closeSidebar()}}
        title={canManageCompanies?'Gerenciar empresas':'Loja selecionada'}>
        <em>{company.imagem||company.logo_url?<img src={company.imagem||company.logo_url} alt=""/>:initials(company.nome_fantasia||company.razao_social||'Empresa')}</em>
        <span><b>{company.nome_fantasia||company.razao_social||'Empresa'}</b><small>{company.regime_tributario||'Loja selecionada'}</small></span>
        {canManageCompanies&&<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round"/></svg>}
      </button>
<div className="search system-search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4" strokeLinecap="round"/></svg><input ref={systemSearch} onKeyDown={event=>{if(event.key==='Escape'){setSearch('');return}
        if(event.key==='Enter'&&!event.nativeEvent.isComposing){
          if(query&&firstMatch){setPage(firstMatch);setSearch('')}
          event.currentTarget.blur();closeSidebar()
        }}} type="text" role="searchbox" aria-label="Buscar no sistema" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar no sistema..."/>{!mobileLayout&&<kbd>{/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K'}</kbd>}</div>
      <nav>{!results.length&&query&&<p className="menu-no-results" role="status">Nenhuma tela encontrada.</p>}
        {matches.map(([group,links])=>{const expanded=!!query||expandedMenuGroups[group]!==false;return <section key={group} className={expanded?'menu-group-expanded':'menu-group-collapsed'}><button type="button" className="menu-group-toggle" aria-expanded={expanded} onClick={()=>setExpandedMenuGroups(current=>({...current,[group]:!expanded}))}><span>{group}</span><i>{expanded?'−':'+'}</i></button>{expanded&&<div className="menu-group-links">{links.map(([target,,label])=><button key={target} className={target===page?'active':''} onClick={()=>{setPage(target);closeSidebar();setSearch('')}}><i><MenuIcon page={target}/></i>{label||target}{menuBadge(target)}</button>)}</div>}</section>})}</nav>
      <div className="profile"><button type="button" className="profile-details" onClick={showMyProfile} aria-label="Abrir meu perfil"><em>{avatarUrl?<img className="account-avatar-photo" src={avatarUrl} alt=""/>:initials(currentUser.name)}</em><span><b>{currentUser.name}</b><small>{currentUser.access}</small></span></button><button className="logout" onClick={()=>void logout()}>Sair</button></div>
       <button type="button" className="sidebar-resizer" aria-label="Redimensionar menu lateral" title="Arraste para alterar o tamanho do menu" onPointerDown={startSidebarResize} onDoubleClick={()=>setSidebarWidth(244)}/>
    </aside>
    <nav className="collapsed-sidebar-nav" aria-label="Navegação rápida"><img className="collapsed-sidebar-logo" src={`${import.meta.env.BASE_URL}favicon.png`} alt="Nexelo"/>{visibleMenu.flatMap(([,links])=>links.map(([target,,label])=><button type="button" key={target} className={target===page?'active':''} aria-label={label||target} title={label||target} onClick={()=>{setPage(target);setSearch('')}}><i aria-hidden="true"><MenuIcon page={target}/></i>{menuBadge(target)}</button>))}</nav>
    {sidebarCollapsed&&!mobileLayout&&<div className="collapsed-profile">
      <button type="button" className="collapsed-profile-trigger" aria-label="Opções da conta" aria-expanded={collapsedProfileOpen} onClick={()=>setCollapsedProfileOpen(value=>!value)}>{avatarUrl?<img className="account-avatar-photo" src={avatarUrl} alt=""/>:initials(currentUser.name)}</button>
      {collapsedProfileOpen&&<div className="collapsed-profile-menu"><strong>{currentUser.name}</strong><button type="button" onClick={()=>{setCollapsedProfileOpen(false);showMyProfile()}}>Meu perfil</button><button type="button" onClick={()=>{setCollapsedProfileOpen(false);void (async()=>{try{await logout()}finally{goPublic('login')}})()}}>Trocar de conta</button></div>}
    </div>}
    {credentialPrompt&&<div className="modal-bg"><div className="modal credential-confirmation" role="dialog" aria-modal="true" aria-labelledby="credential-confirmation-title"><header><span><h2 id="credential-confirmation-title">Confirmar exclusão</h2><p>{credentialPrompt.message}</p></span><button type="button" aria-label="Fechar" onClick={()=>{credentialPrompt.resolve(null);setCredentialPrompt(null)}}>×</button></header><form onSubmit={event=>{event.preventDefault();const value=String(new FormData(event.currentTarget).get('credencial')||'');credentialPrompt.resolve(value);setCredentialPrompt(null)}}><label>Senha ou chave de acesso<input name="credencial" type="password" autoComplete="current-password" required autoFocus placeholder="Digite sua senha ou chave"/></label><footer><button type="button" onClick={()=>{credentialPrompt.resolve(null);setCredentialPrompt(null)}}>Cancelar</button><button type="submit" className="primary">Confirmar exclusão</button></footer></form></div></div>}
    <button type="button" className="sidebar-edge-toggle" onClick={toggleSidebar} aria-label="Abrir ou fechar menu lateral" title="Abrir ou fechar menu"><span className="edge-close">‹</span><span className="edge-open">›</span></button>
    {sidebarVisible&&<button className="shade" aria-label="Fechar menu lateral" onClick={closeSidebar}/>}
    <main><header><div className="top-store-slot" ref={setTopStoreTarget}/><div className="top"><button type="button" className="theme-toggle" onClick={()=>setDarkTheme(current=>!current)} aria-label={darkTheme?'Ativar tema claro':'Ativar tema escuro'} title={darkTheme?'Tema claro':'Tema escuro'}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {darkTheme
        ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>
        : <path d="M20.9 13.3A9 9 0 0 1 10.7 3.1 9 9 0 1 0 20.9 13.3Z"/>}
    </svg></button>{mobileLayout&&<button type="button" className="mobile-profile-trigger" onClick={showMyProfile}
      aria-label={`Abrir perfil de ${currentUser.name}`}>
      {avatarUrl?<img className="account-avatar-photo" src={avatarUrl} alt=""/>:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="8" r="3.5"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/>
      </svg>}
    </button>}</div></header><div className="content">
      {isAdmin&&page==='Gerenciador'&&managerId&&<TopStoreSelect target={topStoreTarget} value={managerId} onChange={setManagerStore} options={managerStores.map(store=>({id:String(store.id_empresa),name:store.nome_fantasia||store.razao_social,active:store.ativo}))}/>}
      {['Produtos e estoque','Serviços','Clientes','Funcionários'].includes(page)&&<TopStoreSelect target={topStoreTarget}
        value={catalogCompany||sessionCompanyId||''} onChange={setCatalogCompany}
        options={companies.filter(store=>store.ativo!==false&&(isAdmin||currentUser.companyIds.includes(String(store.id_empresa)))).map(store=>({
          id:String(store.id_empresa),name:store.nome_fantasia||store.razao_social,active:store.ativo,
        }))} note={catalogOther?(isAdmin?'Editando na loja selecionada':'Visualizando outra loja'):undefined}/>}
      {isAdmin&&['Visão geral','Histórico','Relatórios','Solicitações','Verificação de vendas'].includes(page)&&
        <TopStoreSelect target={topStoreTarget} value={salesCompanyFilter} onChange={setSalesCompanyFilter}
          options={[{id:'todas',name:'Todas as lojas'},...companies.map(store=>({id:String(store.id_empresa),name:store.nome_fantasia||store.razao_social,active:store.ativo}))]}/>}
      {page==='Perfil'?<ProfilePage key={currentUser.id} user={currentUser} store={company.nome_fantasia||company.razao_social||'Não informada'} photo={avatarUrl} onPhoto={url=>setProfilePhoto({userId:currentUser.id,url})}/>:page==='Gerenciador'&&isAdmin&&managerId?<Gerenciador key={managerId} companyId={managerId} store={saleCompanyName(managerId)}/>:page==='Suporte'&&sessionCompanyId?<SuportePage key={sessionCompanyId} companyId={sessionCompanyId} companyName={company.nome_fantasia||company.razao_social||'sua loja'}/>:page==='Histórico App Web'&&isAdmin&&sessionCompanyId?<PedidosPage filterTarget={topStoreTarget} key={'history-'+sessionCompanyId} history confirmCredential={requestCredential} companyId={sessionCompanyId} companies={companies.filter(store=>currentUser.companyIds.includes(String(store.id_empresa)))}/>:page==='Taxas de entrega'&&isAdmin&&sessionCompanyId?<TaxasEntregaPage key={sessionCompanyId} companyId={sessionCompanyId}/>:page==='Entregador'&&sessionCompanyId?<EntregadorPage operator={currentUser} key={sessionCompanyId} companyId={sessionCompanyId}/>:page==='Cupons'&&isAdmin&&sessionCompanyId?<CuponsPage key={sessionCompanyId} companyId={sessionCompanyId} filterTarget={topStoreTarget} stores={companies.filter(store=>currentUser.companyIds.includes(String(store.id_empresa))||String(store.id_empresa)===sessionCompanyId).map(store=>({id:String(store.id_empresa),name:store.nome_fantasia||store.razao_social,active:store.ativo}))} products={products} services={services}/>:page==='Pedidos'&&isAdmin&&sessionCompanyId?<PedidosPage filterTarget={topStoreTarget} companyId={sessionCompanyId} companies={companies.filter(store=>currentUser.companyIds.includes(String(store.id_empresa)))}/>:page==='Catálogo'&&isAdmin&&sessionCompanyId?<AppWebCatalogPage key={sessionCompanyId} companyId={sessionCompanyId} filterTarget={topStoreTarget} stores={companies.filter(store=>currentUser.companyIds.includes(String(store.id_empresa))||String(store.id_empresa)===sessionCompanyId).map(store=>({id:String(store.id_empresa),name:store.nome_fantasia||store.razao_social,active:store.ativo}))}/>:page==='App Web'&&isAdmin&&sessionCompanyId?<AppWebAdmin key={sessionCompanyId} companyId={sessionCompanyId} companyName={company.nome_fantasia||company.razao_social||'Minha loja'}/>:page==='Visão geral'?<Dashboard userName={currentUser.name} setPage={setPage} items={items} sales={sales} salesLoading={salesLoading} edit={openItem} remove={canDelete('Produtos e estoque')?deleteItem:undefined} canSeePage={canSee} canEditPage={canEdit}/>:page==='Empresas'?<CompanyManagement companies={companies} currentCompanyId={sessionCompanyId} create={()=>void openCompanyEditor()} edit={id=>void openCompanyEditor(id)} select={selectCompany} toggle={toggleStore} changing={changingStore} remove={selected=>void deleteCompany(selected)}/>:page==='Vendas'?<Sales operator={currentUser} company={company} companyId={sessionCompanyId||''} products={products} services={services} additionals={additionals} clients={clients} sales={sales} userId={Number(currentUser.userCode)} search={search} canSell={canInsert('Vendas')} finish={finishSale} quickCreateClient={quickCreateClient} notify={notify}/>:page==='Minhas vendas'?<MySales operator={currentUser} sales={sales} userId={Number(currentUser.userCode)} search={search} loading={salesLoading} error={salesError}/>:page==='Solicitações'?<CommissionRequestsPage operator={currentUser} companies={companies} companyFilter={salesCompanyFilter} activeCompanyId={sessionCompanyId} requests={withdrawalRequests} isAdmin={isAdmin} balance={commissionBalance} loading={commissionRequestsLoading} error={commissionRequestsError} add={canInsert('Solicitações')?()=>setCommissionRequestModal(true):undefined} adjust={isAdmin?()=>setCommissionAdjustmentModal(true):undefined} resetAll={isAdmin?()=>void resetAllWithdrawals():undefined}/>:page==='Verificação de vendas'?<SalesVerification companyName={saleCompanyName} sales={sales} requests={verificationRequests} review={reviewSale} reviewRequest={(request,approved)=>void analyzeCommissionRequest(request,approved)} remove={canDelete('Verificação de vendas')?sale=>void deleteSaleFromHistory(sale):undefined} reset={isAdmin||canDelete('Verificação de vendas')?()=>void resetSalesHistory():undefined} canReviewRequests={isAdmin} reviewerId={String(currentUser.id)} loading={salesLoading||commissionRequestsLoading} error={salesError||commissionRequestsError}/>:page==='Planos'&&sessionCompanyId?<><PageHeading title="Planos" description={company.nome_fantasia||company.razao_social}/><PlanosFinanceiro key={sessionCompanyId} empresa={sessionCompanyId}/></>:page==='Caixa e financeiro'?<FinancePage key={sessionCompanyId} empresa={sessionCompanyId||''} reset={isAdmin&&canDelete(page)?()=>void clearFinance():undefined} movements={financialMovements} cashboxes={cashboxes} employeeReport={employeeSalesReport} search={search} loading={financeLoading} error={financeError} add={canInsert(page)&&!cashboxes.some(cashbox=>cashbox.status==='ABERTO')?()=>setCashboxModal({mode:'open'}):undefined} addMovement={canInsert(page)?()=>{setEditingMovement(null);setFinanceModal(true)}:undefined} closeCashbox={canEdit(page)?cashbox=>setCashboxModal({mode:'close',cashbox}):undefined} reopenCashbox={canEdit(page)?cashbox=>void reopenCashbox(cashbox):undefined} deleteCashbox={canDelete(page)?cashbox=>void deleteCashbox(cashbox):undefined} edit={canEdit(page)?movement=>{setEditingMovement(movement);setFinanceModal(true)}:undefined} remove={canDelete(page)?movement=>void deleteFinancialMovement(movement):undefined}/>:page==='Pagamentos'?<PaymentsPage employees={paymentEmployees} payments={payments} sales={sales} search={search} loading={paymentsLoading} error={paymentsError} clear={isAdmin&&canDelete(page)?()=>void clearFinance():undefined} add={canInsert('Pagamentos')?()=>setPaymentModal(true):undefined}/>:page==='Relatórios'?<Reports sales={sales} loading={salesLoading} error={salesError}/>:page==='Histórico'?<History reviewerId={String(currentUser.id)} companyId={sessionCompanyId||''} isAdmin={isAdmin} confirmCredential={requestCredential} companyName={saleCompanyName} sales={sales} payments={payments} loading={salesLoading||paymentsLoading} error={salesError||paymentsError} removeSale={canDelete('Histórico')?sale=>void deleteSaleFromHistory(sale):undefined} reset={(isAdmin||canDelete('Histórico'))?()=>void resetSalesHistory():undefined}/>:page==='Usuários'?<Users filterTarget={topStoreTarget} isAdmin={isAdmin} revision={userListRevision} users={users} companies={companies.filter(company=>isAdmin||currentUser.companyIds.includes(String(company.id_empresa)))} currentCompanyId={sessionCompanyId} search={search} add={canInsert(page)?()=>openCreate('Usuários'):undefined} edit={(isAdmin||canEdit(page))?(user,companyId)=>void openUser(user,companyId):undefined} manage={isAdmin?manageUser:undefined} canRemove={canDelete(page)} currentUserId={currentUser.id} loading={usersLoading} error={usersError}/>:page==='Produtos e estoque'?<ProductsPage key={catalogCompany||sessionCompanyId} products={catalogOther?catalogData.products:products} categories={catalogOther?catalogData.categories:categories} search={search} loading={catalogOther?catalogData.loading:productsLoading||categoriesLoading} error={catalogOther?catalogData.error:productsError||categoriesError} canInsert={!catalogOther&&canInsert('Produtos e estoque')} canEdit={catalogOther?isAdmin:canEdit('Produtos e estoque')} canDelete={!catalogOther&&canDelete('Produtos e estoque')} addProduct={()=>openProduct()} manageCategories={()=>{setEditingCategory(null);setCategoryManagerOpen(true)}} editProduct={item=>openProduct(item)} removeProduct={item=>void deleteApiItem('Produtos e estoque',item)}/>:page==='Serviços'?<ServicesPage key={catalogCompany||sessionCompanyId} services={catalogOther?catalogData.services:services} additionals={catalogOther?catalogData.additionals:additionals} search={search} servicesLoading={catalogOther?catalogData.loading:servicesLoading} additionalsLoading={catalogOther?catalogData.loading:additionalsLoading} servicesError={catalogOther?catalogData.error:servicesError} additionalsError={catalogOther?catalogData.error:additionalsError} canInsert={!catalogOther&&canInsert('Serviços')} canEdit={catalogOther?isAdmin:canEdit('Serviços')} canEditAdditional={!catalogOther&&canEdit('Serviços')} canDelete={!catalogOther&&canDelete('Serviços')} addService={()=>openService()} addAdditional={()=>openAdditional()} editService={item=>openService(item)} editAdditional={item=>openAdditional(item)} removeService={item=>void deleteApiItem('Serviços',item)} removeAdditional={item=>void deleteAdditional(item)}/>:<Module companyId={catalogOther?catalogCompany:(sessionCompanyId||'')} search={search} page={page} items={(catalogOther&&page==='Clientes'?catalogData.clients.map(clientItem):catalogOther&&page==='Funcionários'?catalogData.employees.map(employeeItem):(items[page]||[])).filter(x=>(x.name+x.detail).toLowerCase().includes(search.toLowerCase()))} loading={catalogOther?catalogData.loading:page==='Funcionários'?employeesLoading:page==='Cargos'?rolesLoading:page==='Funções'?functionsLoading:page==='Clientes'?clientsLoading:false} error={catalogOther?catalogData.error:page==='Funcionários'?employeesError:page==='Cargos'?rolesError:page==='Funções'?functionsError:page==='Clientes'?clientsError:''} add={catalogOther?undefined:page==='Funcionários'&&canInsert(page)?()=>openEmployee():page==='Cargos'&&canInsert(page)?()=>openRole():page==='Funções'&&canInsert(page)?()=>openFunction():page==='Clientes'&&canInsert(page)?()=>openClient():canInsert(page)?()=>openCreate(page):undefined} edit={catalogOther?undefined:page==='Funcionários'&&canEdit(page)?item=>openEmployee(item):page==='Cargos'&&canEdit(page)?item=>openRole(item):page==='Funções'&&canEdit(page)?item=>openFunction(item):page==='Clientes'&&canEdit(page)?item=>openClient(item):canEdit(page)?item=>openItem(page,item):undefined} remove={catalogOther?undefined:page==='Funcionários'&&canDelete(page)?item=>void deleteEmployee(item):page==='Cargos'&&canDelete(page)?item=>void deleteRole(item):page==='Funções'&&canDelete(page)?item=>void deleteFunction(item):canDelete(page)&&page==='Clientes'?item=>void deleteApiItem('Clientes',item):canDelete(page)?item=>deleteItem(page,item):undefined}/>}</div></main>
    {modal&&editing&&<Modal page={editing.page} editing={editing} employees={userEditContext?.employees||employees} profiles={userEditContext?.profiles||profiles} companies={companies} currentCompanyId={userEditContext?.companyId||sessionCompanyId} userPermissions={userPermissions} close={closeModal} save={save}/>} {companyModal&&editingCompany&&<CompanyModal company={editingCompany} creating={!editingCompany.id_empresa} close={()=>{setCompanyModal(false);setEditingCompany(null)}} save={saveCompany}/>} {employeeModal&&<EmployeeModal employee={editingEmployee} roles={roles} profiles={profiles} close={()=>{setEmployeeModal(false);setEditingEmployee(null)}} save={saveEmployee}/>} {roleModal&&<RoleModal role={editingRole} close={()=>{setRoleModal(false);setEditingRole(null)}} save={saveRole}/>} {functionModal&&<FunctionModal profile={editingFunction} close={()=>{setFunctionModal(false);setEditingFunction(null)}} save={saveFunction}/>} {clientModal&&<ClientModal client={editingClient} close={()=>{setClientModal(false);setEditingClient(null)}} save={saveClient}/>} {serviceModal&&<ServiceModal canManageWeb={isAdmin} service={editingService} companies={companies} currentCompanyId={catalogOther?catalogCompany:sessionCompanyId} close={()=>{setServiceModal(false);setEditingService(null)}} save={saveService}/>} {additionalModal&&<AdditionalModal additional={editingAdditional} close={()=>{setAdditionalModal(false);setEditingAdditional(null)}} save={saveAdditional}/>} {categoryManagerOpen&&<CategoryManagerModal categories={categories} loading={categoriesLoading} error={categoriesError} editing={editingCategory} setEditing={setEditingCategory} close={()=>{setCategoryManagerOpen(false);setEditingCategory(null)}} save={saveCategory} remove={category=>void deleteCategory(category)} canInsert={canInsert('Produtos e estoque')} canEdit={canEdit('Produtos e estoque')} canDelete={canDelete('Produtos e estoque')}/>} {productModal&&<ProductModal canManageWeb={isAdmin} product={editingProduct} categories={catalogOther?catalogData.categories:categories} companies={companies} currentCompanyId={catalogOther?catalogCompany:sessionCompanyId} close={()=>{setProductModal(false);setEditingProduct(null)}} save={saveProduct}/>} {paymentModal&&<PaymentModal employees={paymentEmployees} close={()=>setPaymentModal(false)} save={savePayment}/>} {commissionRequestModal&&<CommissionRequestModal balance={commissionBalance} canAssignUser={currentUser.profileCode==='1'} close={()=>setCommissionRequestModal(false)} save={saveCommissionRequest}/>} {commissionAdjustmentModal&&<CommissionBalanceAdjustmentModal users={users} balance={commissionBalance} close={()=>setCommissionAdjustmentModal(false)} save={adjustCommissionBalance}/>} {financeModal&&<FinancialMovementModal movement={editingMovement} cashboxes={cashboxes} sales={sales} close={()=>{setFinanceModal(false);setEditingMovement(null)}} save={saveFinancialMovement}/>} {imagePreview&&<div className="image-lightbox" role="dialog" aria-modal="true" aria-label={imagePreview.alt} onClick={()=>setImagePreview(null)}><button type="button" aria-label="Fechar imagem ampliada" onClick={()=>setImagePreview(null)}>×</button><figure onClick={event=>event.stopPropagation()}><img src={imagePreview.src} alt={imagePreview.alt}/><figcaption>{imagePreview.alt}</figcaption></figure></div>} {toast&&<div className="toast"><b>✓</b>{toast}</div>}
    {cashboxModal&&<CashboxModal state={cashboxModal} close={()=>setCashboxModal(null)} save={saveCashbox}/>} {notificationPromptOpen&&!notificationPromptDismissed&&<NotificationPromptModal enable={()=>void enableSystemNotifications()} dismiss={()=>{void saveNotificationPreference(false).then(saved=>{if(!saved){notify('Não foi possível salvar sua preferência de notificações.');return}setNotificationsEnabled(false);setNotificationPromptDismissed(true);setNotificationPromptOpen(false);notify('Você não receberá notificações.')})}}/>}
  </div>
}
function NotificationPromptModal({enable,dismiss}:{enable:()=>void;dismiss:()=>void}){return <div className="modal-bg notification-modal-bg" role="presentation"><section className="modal notification-dialog" role="dialog" aria-modal="true" aria-labelledby="notification-dialog-title"><header><span><i>♢</i><span><h2 id="notification-dialog-title">Receber avisos?</h2><p>Fique por dentro das vendas e solicitações.</p></span></span><button type="button" aria-label="Fechar" onClick={dismiss}>×</button></header><div className="notification-dialog-content"><h3>Ative as notificações do sistema</h3><p>Você receberá avisos sobre novas vendas para verificação, solicitações de saque e sobre vendas aprovadas ou recusadas.</p></div><footer><button type="button" onClick={dismiss}>Agora não</button><button type="button" className="primary" onClick={enable}>Ativar notificações</button></footer></section></div>}
function Login({error,login}:{error:string;login:(email:string,password:string,rememberMe:boolean,accessKey?:string)=>Promise<void>}){
  const[connection,setConnection]=useState<'connecting'|'online'|'offline'>('connecting')
  const[showPassword,setShowPassword]=useState(false)
  const[showAccessKey,setShowAccessKey]=useState(false)
  const[mode,setMode]=useState<'credentials'|'key'>('credentials')
  const[submitting,setSubmitting]=useState(false)
  useEffect(()=>{let active=true;fetch(`${apiBaseUrl}/saude`,{credentials:'include'}).then(response=>{if(!response.ok)throw new Error();if(active)setConnection('online')}).catch(()=>{if(active)setConnection('offline')});return()=>{active=false}},[])
  useEffect(()=>{const remember=document.querySelector<HTMLInputElement>('.login-card input[name="rememberMe"]');if(remember)remember.checked=localStorage.getItem('nexelo-remember-me')==='true'},[])
  const submit=async(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();if(submitting)return;const form=new FormData(e.currentTarget);setSubmitting(true);try{await login(String(form.get('email')||''),String(form.get('password')||''),form.get('rememberMe')==='on',String(form.get('accessKey')||'').trim())}finally{setSubmitting(false)}}
  const connectionText=connection==='connecting'?'Verificando conexão...':connection==='online'?'Sistema conectado e pronto':'Servidor local indisponível'
  return <main className="login-page"><section className="login-shell"><aside className="login-showcase"><div className="login-showcase-logo brand-wordmark" role="img" aria-label="Nexelo"><b>B3</b><em>Digital</em></div><div className="login-showcase-copy"><span>GESTÃO EM UM SÓ LUGAR</span><h2>Controle o negócio.<br/>Acompanhe cada resultado.</h2><p>Vendas, equipe, produtos e financeiro organizados para você decidir com segurança.</p></div><ul className="login-benefits"><li><i>✓</i><span><b>Operação centralizada</b><small>Cadastros e vendas sempre à mão.</small></span></li><li><i>✓</i><span><b>Acesso por função</b><small>Cada pessoa vê somente o necessário.</small></span></li><li><i>✓</i><span><b>Dados do seu negócio</b><small>Informações consultadas direto na API.</small></span></li></ul><footer><span>© 2026 Nexelo</span><span>Gestão inteligente para crescer.</span></footer></aside><section className="login-card"><div className="login-mobile-logo brand-wordmark" role="img" aria-label="Nexelo"><b>B3</b><em>Digital</em></div><div className="login-card-top"><div className="login-copy"><span>ÁREA RESTRITA</span><h1>Bem-vindo</h1><p>{mode==='key'?'Insira sua chave de acesso para fazer login.':'Por favor, insira seus dados para fazer login.'}</p></div><div className={'connection-status '+connection} role="status" aria-live="polite"><i/><span><b>{connectionText}</b><small>{connection==='offline'?'Confira se a API está em execução.':'Ambiente protegido'}</small></span></div></div><div className="login-method-tabs" role="tablist" aria-label="Forma de acesso"><button type="button" role="tab" aria-selected={mode==='credentials'} className={mode==='credentials'?'active':''} onClick={()=>setMode('credentials')}>E-mail e senha</button><button type="button" role="tab" aria-selected={mode==='key'} className={mode==='key'?'active':''} onClick={()=>setMode('key')}>Login por chave</button></div><form onSubmit={submit}>{mode==='credentials'?<><label>E-mail corporativo<input name="email" type="email" required autoComplete="username" inputMode="email" placeholder="nome@empresa.com.br" autoFocus/></label><label>Senha<span className="password-field"><input name="password" type={showPassword?'text':'password'} required autoComplete="current-password" placeholder="Digite sua senha"/><button type="button" onClick={()=>setShowPassword(visible=>!visible)} aria-label={showPassword?'Ocultar senha':'Mostrar senha'} aria-pressed={showPassword}>{showPassword?'Ocultar':'Mostrar'}</button></span></label></>:<label>Chave de acesso<span className="password-field"><input name="accessKey" type={showAccessKey?'text':'password'} required maxLength={255} autoComplete="off" placeholder="Digite sua chave cadastrada" autoFocus/><button type="button" onClick={()=>setShowAccessKey(visible=>!visible)} aria-label={showAccessKey?'Ocultar chave':'Mostrar chave'} aria-pressed={showAccessKey}>{showAccessKey?'Ocultar':'Mostrar'}</button></span></label>}<label className="remember-me"><input name="rememberMe" type="checkbox"/><span><b>Continuar conectado</b><small>Não será necessário entrar novamente neste dispositivo.</small></span></label>{error&&<div className="login-error" role="alert"><b>Não foi possível entrar</b><span>{error}</span></div>}<button className="login-submit" type="submit" disabled={submitting||connection==='connecting'}>{submitting?<><i/>Entrando...</>:mode==='key'?'Entrar com chave':'Entrar'}</button></form><div className="login-security"><i>✓</i><span><b>Acesso protegido</b><small>A chave é verificada diretamente no servidor e não é exibida.</small></span></div></section></section></main>
}
function ResetSalesButton({action,label='Apagar todo o histórico e as verificações de vendas desta empresa'}:{action:()=>void;label?:string}){
  return <button type="button" className="heading-button heading-danger" onClick={action} aria-label={label} title={label}><ActionIcon action="Excluir"/></button>
}
function ActionIcon({action}:{action:string}){
  const shape=action==='Fechar caixa'?<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></>:action==='Baixar'?<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>:action==='Aprovar'?<path d="m4 12 5 5L20 6"/>:action==='Recusar'?<path d="m5 5 14 14M5 19 19 5"/>:action==='Editar'?<path d="m4 16 12-12a2.83 2.83 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/>:action==='Excluir'?<><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></>:action==='Ajustar saldo'?<><path d="M7 4v16m-3-3 3 3 3-3M17 20V4m-3 3 3-3 3 3"/></>:action==='Novo saque'?<><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M12 15V3m-4 4 4-4 4 4M7 16h.01M17 16h.01"/></>:action==='Registrar pagamento'?<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/></>:action==='Abrir caixa'?<><path d="M4 10h16v10H4zM6 10V6h12v4M9 15h6"/></>:action==='Movimentação'?<><path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/></>:<path d="M12 5v14M5 12h14"/>
  return <svg className="action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shape}</svg>
}
function Title({title,sub,add,addLabel='Novo cadastro',secondary,secondaryLabel,operator,operatorLabel='Usuário conectado',extraAction}:{title:string;extraAction?:React.ReactNode;operator?:Operator;operatorLabel?:string;sub:string;add?:()=>void;addLabel?:string;secondary?:()=>void;secondaryLabel?:string}){return <PageHeading title={title} description={sub} actions={(operator||add||secondary||extraAction)&&<>
    {operator&&<OperatorIdentity operator={operator} label={operatorLabel}/>}
    {secondary&&<button type="button" className="heading-button heading-secondary heading-adaptive" aria-label={secondaryLabel} title={secondaryLabel} onClick={secondary}><ActionIcon action={secondaryLabel||''}/><span>{secondaryLabel}</span></button>}
    {add&&<button type="button" className="heading-button heading-primary heading-adaptive" aria-label={addLabel} title={addLabel} onClick={add}><ActionIcon action={addLabel}/><span>{addLabel}</span></button>}
    {extraAction}
  </>}/> }
function MetricIcon({label,icon}:{label:string;icon:string}){
  const name=label.toLocaleLowerCase('pt-BR')
  const path=name.includes('cliente')||name.includes('usuário')||name.includes('funcionário')?<><circle cx="9" cy="8" r="3"/><path d="M3.5 20v-1a5.5 5.5 0 0 1 11 0v1M16 5a3 3 0 0 1 0 6M16.5 14a5 5 0 0 1 4 5v1"/></>
    :name.includes('categoria')?<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>
    :name.includes('produto')?<><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9"/></>
    :name.includes('serviço')?<><circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="m8 8 12 12M8 16 20 4"/></>
    :name.includes('recus')||icon==='×'?<><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/></>
    :name.includes('pendente')||name.includes('aguardando')||name.includes('análise')||name.includes('semana')||icon==='◷'||icon==='⌛'?<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>
    :name.includes('aprovad')||name.includes('confirmação')||name.includes('ativos')||name.includes('pago')||icon==='✓'?<><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></>
    :name.includes('usuário')||icon==='♙'?<><circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/></>
    :name.includes('saldo')||name.includes('comissão')||name.includes('receita')||name.includes('valor')||name.includes('pagamento')||name.includes('restante')||name.includes('resultado')||name.includes('devido')?<><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/></>
    :name.includes('conquistado')||name.includes('lucro')||name.includes('entrada')||name.includes('saída')||icon==='⌁'?<><path d="M4 19h16M5 15l5-5 3 3 6-7"/><path d="M15 6h4v4"/></>
    :name.includes('venda')||icon==='▧'?<><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3ZM8 8h8M8 12h8M8 16h5"/></>
    :<><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8M12 8v8"/></>
  return <svg className="metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{path}</svg>
}
function Metric({icon,label,value,detail,c,onClick}:{icon:React.ReactNode;label:string;value:string;detail:string;c:string;onClick?:()=>void}){return <article className={'metric'+(onClick?' metric-clickable':'')} onClick={onClick} onKeyDown={event=>{if(onClick&&(event.key==='Enter'||event.key===' ')){event.preventDefault();onClick()}}} role={onClick?'button':undefined} tabIndex={onClick?0:undefined}><i className={c}>{typeof icon==='string'?<MetricIcon label={label} icon={icon}/>:icon}</i><span>{label}<b>{value}</b><small>{detail}</small></span><em>›</em></article>}
function Dashboard({userName,setPage,items,sales,salesLoading,edit,remove,canSeePage,canEditPage}:{userName:string;setPage:(p:Page)=>void;items:Record<string,Item[]>;sales:SaleRecord[];salesLoading:boolean;edit:(page:Page,item:Item)=>void;remove?:(page:Page,item:Item)=>void;canSeePage:(page:Page)=>boolean;canEditPage:(page:Page)=>boolean}){
  type RevenueTopic='Todos'|'Produtos'|'Serviços'
  const[revenueDialog,setRevenueDialog]=useState(false),[revenueTopic,setRevenueTopic]=useState<RevenueTopic>('Todos')
  const stock=items['Produtos e estoque']||[],now=new Date()
  const confirmedRevenue=(sale:SaleRecord)=>sale.items.filter(item=>item.verificationStatus==='Confirmada').reduce((sum,item)=>sum+item.price*item.quantity,0)
  const startToday=new Date(now.getFullYear(),now.getMonth(),now.getDate()),endToday=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)
  const todaySales=sales.filter(sale=>sale.createdAt>=startToday&&sale.createdAt<endToday&&confirmedRevenue(sale)>0)
  const todayRevenue=todaySales.reduce((sum,sale)=>sum+confirmedRevenue(sale),0)
  const topicItems=todaySales.flatMap(sale=>sale.items.filter(item=>item.verificationStatus==='Confirmada'&&(revenueTopic==='Todos'||item.kind===(revenueTopic==='Produtos'?'Produto':'Serviço'))).map(item=>({sale,item})))
  const topicRevenue=topicItems.reduce((sum,{item})=>sum+item.price*item.quantity,0)
  const topicSales=new Set(topicItems.map(({sale})=>`${sale.sellerId}-${sale.id}`)).size
  const topicQuantity=topicItems.reduce((sum,{item})=>sum+item.quantity,0)
  const topicBreakdown=Array.from(topicItems.reduce((groups,{item})=>{const current=groups.get(item.name)||{name:item.name,kind:item.kind,quantity:0,total:0};current.quantity+=item.quantity;current.total+=item.price*item.quantity;groups.set(item.name,current);return groups},new Map<string,{name:string;kind:'Produto'|'Serviço';quantity:number;total:number}>()).values()).sort((a,b)=>b.total-a.total)
  const attendedClients=new Set(todaySales.map(sale=>sale.clientId||`consumidor-${sale.sellerId}-${sale.id}`)).size
  const currentWeekStart=startOfWeek(now),nextWeekStart=new Date(currentWeekStart);nextWeekStart.setDate(nextWeekStart.getDate()+7)
  const previousWeekStart=new Date(currentWeekStart);previousWeekStart.setDate(previousWeekStart.getDate()-7)
  const weekDays=Array.from({length:7},(_,index)=>{const date=new Date(currentWeekStart);date.setDate(date.getDate()+index);const end=new Date(date);end.setDate(end.getDate()+1);const revenue=sales.filter(sale=>sale.createdAt>=date&&sale.createdAt<end).reduce((sum,sale)=>sum+confirmedRevenue(sale),0);return {key:String(date.getTime()),label:date.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.',''),name:date.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit'}),revenue}})
  const weekMax=Math.max(1,...weekDays.map(day=>day.revenue)),currentWeekRevenue=weekDays.reduce((sum,day)=>sum+day.revenue,0),previousWeekRevenue=sales.filter(sale=>sale.createdAt>=previousWeekStart&&sale.createdAt<currentWeekStart).reduce((sum,sale)=>sum+confirmedRevenue(sale),0)
  const magnitude=10**Math.floor(Math.log10(weekMax/4))
  const weekScale=Math.ceil(weekMax/(4*magnitude))*4*magnitude
  const weekChange=previousWeekRevenue>0?(currentWeekRevenue-previousWeekRevenue)/previousWeekRevenue*100:0
  const dateLabel=now.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long'}).toUpperCase()
  const highlights=Array.from(sales.filter(sale=>sale.createdAt>=currentWeekStart&&sale.createdAt<nextWeekStart&&sale.items.some(item=>item.verificationStatus==='Confirmada')).reduce((ranking,sale)=>{
    const current=ranking.get(sale.sellerId)||{id:sale.sellerId,name:sale.sellerName,sales:0,total:0,items:0}
    const confirmed=sale.items.filter(item=>item.verificationStatus==='Confirmada')
    current.sales+=1;current.total+=confirmed.reduce((sum,item)=>sum+item.price*item.quantity,0);current.items+=confirmed.reduce((sum,item)=>sum+item.quantity,0)
    ranking.set(sale.sellerId,current)
    return ranking
  },new Map<number,{id:number;name:string;sales:number;total:number;items:number}>()).values()).sort((a,b)=>b.sales-a.sales||b.total-a.total).slice(0,3)
  return <><PageHeading title="Visão geral" description={`Olá, ${userName.split(' ')[0]}. Acompanhe o resumo das vendas confirmadas.`} actions={<time className="heading-date">{dateLabel}</time>}/><div className="metrics overview-metrics"><Metric icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9h.01M18 15h.01"/></svg>} c="green" label="Faturamento hoje" value={salesLoading?'Carregando...':currency(todayRevenue)} detail={`${todaySales.length} ${todaySales.length===1?'venda confirmada':'vendas confirmadas'} · Clique para filtrar`} onClick={()=>setRevenueDialog(true)}/><Metric icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3.5 20v-1a5.5 5.5 0 0 1 11 0v1M16 5a3 3 0 0 1 0 6M16.5 14a5 5 0 0 1 4 5v1"/></svg>} c="orange" label="Clientes atendidos hoje" value={salesLoading?'...':String(attendedClients)} detail="Clientes de vendas confirmadas"/></div><div className="dashboard"><section className="panel performance"><Panel title="Desempenho geral" sub="Faturamento confirmado desta semana" action={canSeePage('Relatórios')?()=>setPage('Relatórios'):undefined}/>{salesLoading?<div className="empty-state">Carregando desempenho...</div>:<><div className="revenue"><span>Receita desta semana<b>{currency(currentWeekRevenue)}</b></span><em className={weekChange<0?'negative':''}>{previousWeekRevenue>0?<>{weekChange>=0?'↗':'↘'} {Math.abs(weekChange).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})}%</>:'Semana anterior sem receita'}</em></div><div className="weekly-chart" role="group" aria-label="Faturamento confirmado por dia">
  <div className="weekly-scale" aria-hidden="true">{[4,3,2,1,0].map(step=><span key={step}>{currency(weekScale * step / 4)}</span>)}</div>
  <div className="weekly-columns">{weekDays.map((day,index)=>{
    const today=index===(now.getDay()+6)%7
    const value=currency(day.revenue)
    return <div className="weekly-column" key={day.key} data-today={today}>
      <div className="weekly-track" tabIndex={0} role="img" aria-label={day.name+(today?' (hoje)':'')+', '+value}>
        <i style={{height:(day.revenue>0?Math.max(2,day.revenue/weekScale*100):0)+'%'}}/>
        <span className="weekly-value" aria-hidden="true">{value}</span>
      </div>
      <small>{day.label}</small>
    </div>
  })}</div>
</div>{weekDays.every(day=>day.revenue===0)&&<div className="performance-empty">Nenhuma venda confirmada nesta semana.</div>}</>}</section><section className="panel"><Panel title="Atenção ao estoque" sub="Produtos abaixo do mínimo" action={canSeePage('Produtos e estoque')?()=>setPage('Produtos e estoque'):undefined}/>{stock.filter(x=>x.status.includes('baixo')).map((x,i)=><Row x={x} i={i} key={x.id} onEdit={canEditPage('Produtos e estoque')?()=>edit('Produtos e estoque',x):undefined} onDelete={remove?()=>remove('Produtos e estoque',x):undefined}/>)}</section><section className="panel"><Panel title="Destaques da semana" sub="Funcionários com mais vendas confirmadas"/>{salesLoading?<div className="empty-state">Carregando ranking...</div>:highlights.length?highlights.map((highlight,i)=><Row x={{id:highlight.id,name:highlight.name,detail:`Código #${highlight.id} · ${highlight.items} ${highlight.items===1?'item confirmado':'itens confirmados'}`,value:currency(highlight.total),status:`${highlight.sales} ${highlight.sales===1?'venda':'vendas'}`}} i={i} key={highlight.id}/>):<div className="empty-state">Nenhuma venda confirmada nesta semana.</div>}</section></div>{revenueDialog&&<div className="modal-bg revenue-dialog-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setRevenueDialog(false)}}><section className="modal revenue-dialog" role="dialog" aria-modal="true" aria-labelledby="revenue-dialog-title"><header><span><small>FATURAMENTO DE HOJE</small><h2 id="revenue-dialog-title">Detalhar faturamento</h2><p>Escolha um tópico para consultar somente produtos ou serviços confirmados.</p></span><button type="button" onClick={()=>setRevenueDialog(false)} aria-label="Fechar">×</button></header><div className="revenue-topic-tabs" role="tablist">{(['Todos','Produtos','Serviços'] as RevenueTopic[]).map(topic=><button type="button" role="tab" aria-selected={revenueTopic===topic} className={revenueTopic===topic?'active':''} onClick={()=>setRevenueTopic(topic)} key={topic}>{topic}</button>)}</div><div className="revenue-topic-summary"><span><small>Faturamento</small><b>{currency(topicRevenue)}</b></span><span><small>Vendas</small><b>{topicSales}</b></span><span><small>Itens</small><b>{topicQuantity}</b></span></div><div className="revenue-topic-list">{topicBreakdown.length?topicBreakdown.map(entry=><article key={`${entry.kind}-${entry.name}`}><i>{entry.kind==='Produto'?'◇':'✂'}</i><span><b>{entry.name}</b><small>{entry.kind} · {entry.quantity} {entry.quantity===1?'item':'itens'}</small></span><strong>{currency(entry.total)}</strong></article>):<div className="empty-state">Nenhum faturamento confirmado neste tópico hoje.</div>}</div>{canSeePage('Relatórios')&&<footer><button type="button" className="primary" onClick={()=>{setRevenueDialog(false);setPage('Relatórios')}}>Abrir relatórios</button></footer>}</section></div>}</>
}
function Panel({title,sub,action}:{title:string;sub:string;action?:()=>void}){return <div className="panel-title"><span><h2>{title}</h2><p>{sub}</p></span>{action&&<button onClick={action}>Ver detalhes ›</button>}</div>}
function Row({x,i,inlineActions=false,onEdit,onDelete,onActivate,extraActions,statusControl}:{x:Item;i:number;inlineActions?:boolean;onEdit?:()=>void;onDelete?:()=>void;onActivate?:()=>void;extraActions?:React.ReactNode;statusControl?:React.ReactNode}){
  const activate=(event:React.MouseEvent<HTMLDivElement>)=>{if(!(event.target as HTMLElement).closest('img,button,summary,details,input,a,select,textarea'))onActivate?.()}
  const activateByKeyboard=(event:React.KeyboardEvent<HTMLDivElement>)=>{if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();onActivate?.()}}
  return <div className={'row r'+i+(onActivate?' row-clickable':'')} onClick={onActivate?activate:undefined} onKeyDown={onActivate?activateByKeyboard:undefined} tabIndex={onActivate?0:undefined} aria-label={onActivate?'Editar '+x.name:undefined}>{x.image?<img className="avatar product-image" src={x.image} alt={'Imagem de '+x.name}/>:<i className="avatar">{initials(x.name)}</i>}<span><b>{x.name}</b><small>{x.detail}</small>{x.clientActivity&&<span className="client-activity">
    {x.clientActivity.sales!=null&&<span>{x.clientActivity.sales.toLocaleString('pt-BR')} {x.clientActivity.sales===1?'venda':'vendas'}</span>}
    {x.clientActivity.spent!=null&&<span className="client-spent">Total gasto <strong>{currency(x.clientActivity.spent)}</strong></span>}
    {x.clientActivity.orders!=null&&<span>{x.clientActivity.orders.toLocaleString('pt-BR')} {x.clientActivity.orders===1?'pedido':'pedidos'} no App Web</span>}
  </span>}</span>{x.contact&&<span className="user-contact"><b>{x.contact.email}</b><small>{x.contact.employee}</small></span>}{x.commission&&<div className="commission-badge" aria-label={'Comissão de '+x.commission}><small>COMISSÃO</small><b>{x.commission}</b></div>}{statusControl??<em className={'status '+x.status.toLowerCase().replaceAll(' ','-')}>{x.status}</em>}<strong className={x.valueLabel?'labeled-value':''}>{x.valueLabel&&<small>{x.valueLabel}</small>}{x.value}</strong>{x.contact||inlineActions?(onEdit||onDelete||extraActions)&&<div className="row-inline-actions">
    {onEdit&&<button type="button" title="Editar" aria-label={'Editar '+x.name} onClick={onEdit}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="m4 16 12-12a2.83 2.83 0 0 1 4 4L8 20l-5 1zM14 6l4 4"/></svg>
    </button>}
    {onDelete&&<button type="button" className="danger" title="Excluir" aria-label={'Excluir '+x.name} onClick={onDelete}><ActionIcon action="Excluir"/></button>}
    {extraActions}
  </div>:(onEdit||onDelete||extraActions)&&<details className="row-actions"><summary aria-label={'Ações de '+x.name}>•••</summary><div>{onEdit&&<button type="button" onClick={onEdit}>✎ Editar</button>}{onDelete&&<button type="button" className="danger" onClick={onDelete}>⌫ Excluir</button>}{extraActions}</div></details>}</div>
}
function ProductsPage({products,categories,search,loading,error,canInsert,canEdit,canDelete,addProduct,manageCategories,editProduct,removeProduct}:{products:ApiProduct[];categories:ApiCategory[];search:string;loading:boolean;error:string;canInsert:boolean;canEdit:boolean;canDelete:boolean;addProduct:()=>void;manageCategories:()=>void;editProduct:(item:Item)=>void;removeProduct:(item:Item)=>void}){
  const[selectedCategory,setSelectedCategory]=useState('Todas')
  const normalized=search.toLocaleLowerCase('pt-BR')
  const visible=products.filter(product=>(selectedCategory==='Todas'||(selectedCategory==='Sem categoria'?product.cod_categoria==null:String(product.cod_categoria)===selectedCategory))&&[product.nome,product.cod_prod,product.codigo_barras,product.categoria_nome].map(value=>String(value||'')).join(' ').toLocaleLowerCase('pt-BR').includes(normalized))
  const groups=(selectedCategory==='Todas'?[...categories.map(category=>({code:String(category.cod_categoria),name:category.nome})),{code:'Sem categoria',name:'Sem categoria'}]:[{code:selectedCategory,name:selectedCategory==='Sem categoria'?'Sem categoria':categories.find(category=>String(category.cod_categoria)===selectedCategory)?.nome||'Categoria'}]).map(group=>({...group,products:visible.filter(product=>group.code==='Sem categoria'?product.cod_categoria==null:String(product.cod_categoria)===group.code)})).filter(group=>group.products.length)
  return <><PageHeading title="Produtos e estoque" description="Organize os produtos por categoria e acompanhe preços e estoque." actions={(canInsert||canEdit||canDelete)&&<>
    <button type="button" className="heading-button heading-secondary" onClick={manageCategories}><MetricIcon label="Categorias" icon="▦"/>Categorias</button>
    {canInsert&&<button type="button" className="heading-button heading-primary" onClick={addProduct}><ActionIcon action="Novo produto"/>Novo produto</button>}
  </>}/><section className="panel product-category-toolbar"><label>Exibir categoria<select value={selectedCategory} onChange={event=>setSelectedCategory(event.target.value)}><option>Todas</option>{categories.map(category=><option key={String(category.cod_categoria)} value={String(category.cod_categoria)}>{category.nome}</option>)}<option>Sem categoria</option></select></label><span>{visible.length} {visible.length===1?'produto encontrado':'produtos encontrados'}</span></section><div className="summary"><Metric icon="◇" c="blue" label="Produtos cadastrados" value={String(products.length)} detail="Dados carregados da API"/><Metric icon="▦" c="purple" label="Categorias" value={String(categories.length)} detail="Organização do catálogo"/></div>{loading?<section className="panel empty-state">Carregando produtos...</section>:error?<section className="panel empty-state error-state">{error}</section>:groups.length?<div className="product-category-groups">{groups.map(group=><section className="panel list product-category-group" key={group.code}><div className="product-category-heading"><span><small>CATEGORIA</small><h2>{group.name}</h2></span><b>{group.products.length} {group.products.length===1?'produto':'produtos'}</b></div><div className="list-head"><span>PRODUTO</span><span>DETALHES</span><span>COMISSÃO</span><span>VALOR</span></div>{group.products.map((product,index)=>{const item=productItem(product,index);return <Row inlineActions key={String(product.id)} x={item} statusControl={item.status==='Ativo'?false:undefined} i={index} onEdit={canEdit?()=>editProduct(item):undefined} onActivate={canEdit?()=>editProduct(item):undefined} onDelete={canDelete?()=>removeProduct(item):undefined}/>} )}</section>)}</div>:<section className="panel empty-state">Nenhum produto encontrado para esta categoria.</section>}</>
}
function CategoryManagerModal({categories,loading,error,editing,setEditing,close,save,remove,canInsert,canEdit,canDelete}:{categories:ApiCategory[];loading:boolean;error:string;editing:ApiCategory|null;setEditing:(category:ApiCategory|null)=>void;close:()=>void;save:(event:React.FormEvent<HTMLFormElement>)=>void;remove:(category:ApiCategory)=>void;canInsert:boolean;canEdit:boolean;canDelete:boolean}){
  return <div className="modal-bg"><div className="modal category-modal"><header><span><h2>Categorias de produtos</h2><p>Crie, edite e exclua as categorias usadas para organizar o catálogo.</p></span><button type="button" onClick={close}>×</button></header>{(editing?canEdit:canInsert)&&<form key={editing?String(editing.cod_categoria):'nova'} onSubmit={save}><div className="form-grid"><label>Código da categoria<input name="cod_categoria" type="number" min="1" step="1" required readOnly={Boolean(editing)} defaultValue={editing?.cod_categoria??''} placeholder="1"/></label><label>Nome<input name="nome" required maxLength={150} defaultValue={editing?.nome||''} placeholder="Shampoos"/></label><label className="span-2">Descrição<textarea name="descricao" defaultValue={editing?.descricao||''} placeholder="Descrição opcional da categoria"/></label></div><footer>{editing&&<button type="button" onClick={()=>setEditing(null)}>Nova categoria</button>}<button className="primary">{editing?'Salvar alterações':'Criar categoria'}</button></footer></form>}<section className="category-list"><div className="category-list-head"><b>Categorias cadastradas</b><span>{categories.length}</span></div>{loading?<div className="empty-state">Carregando categorias...</div>:error?<div className="empty-state error-state">{error}</div>:categories.map(category=><article key={String(category.cod_categoria)}><span><b>{category.nome}</b><small>Código #{category.cod_categoria} · {Number(category.total_produtos||0)} produtos</small>{category.descricao&&<small>{category.descricao}</small>}</span><div>{canEdit&&<button type="button" onClick={()=>setEditing(category)}>Editar</button>}{canDelete&&<button type="button" className="danger" onClick={()=>remove(category)}>Excluir</button>}</div></article>)}{!loading&&!error&&!categories.length&&<div className="empty-state">Nenhuma categoria cadastrada.</div>}</section></div></div>
}
function Module({page,companyId,search,items,loading,error,add,edit,remove}:{page:Page;companyId:string;search:string;items:Item[];loading?:boolean;error?:string;add?:()=>void;edit?:(item:Item)=>void;remove?:(item:Item)=>void}){
  const [clientSource,setClientSource]=useState<'todos'|'web'|'cadastro'>('todos'),[webClients,setWebClients]=useState<Array<{id:string|number;nome:string;telefone:string;total_pedidos:string|number;gasto_pedidos:string|number}>>([]),[webClientError,setWebClientError]=useState(''),[webClientLoading,setWebClientLoading]=useState(false)
  useEffect(()=>{if(page!=='Clientes'||!companyId)return;let active=true;setWebClients([]);setWebClientError('');setWebClientLoading(true);fetch(`${apiBaseUrl}/app-web/clientes/${encodeURIComponent(companyId)}`,{credentials:'include',cache:'no-store'}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.mensagem);if(active){setWebClients(data.clientes||[]);setWebClientError('')}}).catch(error=>{if(active)setWebClientError(error.message||'Não foi possível carregar os clientes do App Web.')}).finally(()=>{if(active)setWebClientLoading(false)});return()=>{active=false}},[page,companyId])
  const normalizeClient=(name:string,phone:string)=>name.trim().toLocaleLowerCase('pt-BR')+'|'+(phone.replace(/\D/g,'')||phone.trim().toLocaleLowerCase('pt-BR'))
  const webByClient=new Map(webClients.map(client=>[normalizeClient(client.nome,client.telefone),client]))
  const registeredKeys=new Set(items.map(item=>normalizeClient(item.name,item.clientPhone||'')))
  const matched=(item:Item)=>webByClient.has(normalizeClient(item.name,item.clientPhone||''))
  const visibleClients=clientSource==='web'?items.filter(matched):items
  const onlyWeb=webClients.filter(client=>!registeredKeys.has(normalizeClient(client.nome,client.telefone))&&(client.nome+' '+client.telefone).toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))
  if(page==='Clientes')return <><Title title="Clientes" sub="Conheça quem escolhe o seu negócio." add={add}/><section className="panel client-source-filter"><div className="client-source-field"><span className="client-source-icon"><MenuIcon page="Clientes"/></span><label>Origem do cliente<select value={clientSource} onChange={event=>setClientSource(event.target.value as 'todos'|'web'|'cadastro')}><option value="todos">Todos os clientes</option><option value="web">Clientes do App Web</option><option value="cadastro">Clientes cadastrados no sistema</option></select></label></div><div className="client-source-note" role="status"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg><span>{webClientLoading?'Carregando clientes do App Web...':'Total gasto inclui vendas confirmadas e pedidos concluídos.'}</span></div></section>{webClientError&&<section className="panel empty-state error-state">{webClientError}</section>}<section className="panel list clients-list"><div className="list-head"><span>CLIENTE</span><span>DOCUMENTO</span>{(edit||remove)&&<span>AÇÕES</span>}</div>{loading?<div className="empty-state">Carregando clientes...</div>:error?<div className="empty-state error-state">{error}</div>:<>{visibleClients.map((item,index)=>{
    const web=webByClient.get(normalizeClient(item.name,item.clientPhone||''))
    const onlineReady=!webClientLoading&&!webClientError
    const spent=item.clientActivity?.spent
    return <Row inlineActions statusControl={false} key={'cliente-'+item.id} x={{...item,clientActivity:{...item.clientActivity,
      orders:onlineReady?Number(web?.total_pedidos||0):undefined,
      spent:onlineReady&&spent!=null?spent+Number(web?.gasto_pedidos||0):undefined,
    }}} i={index} onEdit={edit?()=>edit(item):undefined} onDelete={remove?()=>remove(item):undefined}/>
  })}{clientSource!=='cadastro'&&onlyWeb.map((client,index)=><Row key={'web-'+client.id} x={{id:index+1,name:client.nome,detail:client.telefone,value:'Não informado',status:'App Web',clientActivity:{orders:Number(client.total_pedidos||0),spent:Number(client.gasto_pedidos||0)}}} i={index}/>)}{visibleClients.length===0&&(clientSource==='cadastro'||onlyWeb.length===0)&&!webClientLoading&&<div className="empty-state">Nenhum cliente encontrado.</div>}</>}</section></>
  const subs:Record<string,string>={'Funcionários':'Gerencie profissionais, cargos e salários.','Cargos':'Defina os cargos da equipe.','Funções':'Gerencie as funções de acesso vinculadas aos usuários.','Clientes':'Conheça quem escolhe o seu negócio.','Serviços':'Configure seu catálogo e preços.','Produtos e estoque':'Acompanhe seu inventário e evite rupturas.','Caixa e financeiro':'Controle tudo que entra e sai.','Pagamentos':'Folha, comissões e produção da equipe.','Extrato':'Consulte os saques aprovados e registrados para a equipe.'}
  const activeCount=items.filter(item=>item.status==='Ativo').length
  const summarized=['Funcionários','Cargos','Funções','Produtos e estoque'].includes(page)
  const totalLabel=page==='Funcionários'?'Funcionários cadastrados':page==='Cargos'?'Cargos cadastrados':page==='Funções'?'Funções cadastradas':'Produtos cadastrados'
  const activeLabel=page==='Funcionários'?'Funcionários ativos':page==='Cargos'?'Cargos ativos':page==='Funções'?'Funções ativas':'Integração'
  const firstColumn=page==='Produtos e estoque'?'PRODUTO':page==='Funcionários'?'FUNCIONÁRIO':page==='Cargos'?'CARGO':page==='Funções'?'FUNÇÃO':'CADASTRO'
  const valueColumn=page==='Produtos e estoque'?'PREÇO DE VENDA':page==='Funcionários'?'SALÁRIO':page==='Cargos'?'SALÁRIO BASE':page==='Funções'?'CÓDIGO':'VALOR'
  return <><Title title={page} sub={subs[page]||'Gerencie os registros desta área.'} add={add}/>{summarized&&<div className="summary"><Metric icon="⌁" c="purple" label={totalLabel} value={String(items.length)} detail="Dados carregados da API"/><Metric icon="↗" c="green" label={activeLabel} value={page==='Produtos e estoque'?'Online':String(activeCount)} detail={page==='Produtos e estoque'?'GET e POST /produtos':'Disponíveis no cadastro'}/></div>}<section className="panel list"><div className="list-head"><span>{firstColumn}</span><span>DETALHES</span><span>SITUAÇÃO</span><span>{valueColumn}</span></div>{loading?<div className="empty-state">Carregando {page.toLowerCase()}...</div>:error?<div className="empty-state error-state">{error}</div>:items.length?items.map((x,i)=><Row x={x} i={i} key={x.id} onEdit={edit?()=>edit(x):undefined} onDelete={remove?()=>remove(x):undefined} onActivate={['Produtos e estoque','Funções'].includes(page)&&edit?()=>edit(x):undefined}/>):<div className="empty-state">Nenhum cadastro encontrado.</div>}</section></>
}
type FinanceReceipt={
  origem:string;id:string|number;numero:string;cliente:string|null;criado_em:string;meio?:string|null
  status:string;valor:number|string;itens?:{nome:string;quantidade:string;valor:string}[]
}
function financeRows(receipts:FinanceReceipt[],paid:ApiFinancialMovement[]){
  const linked=new Map<string,number>()
  const sales=new Set(receipts.filter(r=>r.origem==='Venda').map(r=>String(r.id)))
  const manual:FinanceReceipt[]=[]
  for(const m of paid){
    if(m.tipo!=='ENTRADA')continue
    const id=String(m.venda_id)
    if(sales.has(id))linked.set(id,(linked.get(id)||0)+Math.round(Number(m.valor)*100))
    else manual.push({origem:'Entrada',id:m.id,numero:String(m.id),cliente:m.descricao,meio:m.forma_pagamento,criado_em:m.pago_em||m.criado_em,valor:m.valor,status:'PAGO'})
  }
  return [...receipts,...manual].map(r=>{
    const recorded=r.origem==='Venda'?linked.get(String(r.id)):undefined
    const included=recorded!==undefined||['CONFIRMADA','ENTREGUE','PAGO'].includes(r.status)
    return {...r,included,cents:recorded??(included?Math.round(Number(r.valor)*100):0)}
  }).sort((a,b)=>Date.parse(b.criado_em)-Date.parse(a.criado_em))
}

function FinancePage({empresa,reset,movements,cashboxes,employeeReport,search,loading,error,add,addMovement,closeCashbox,reopenCashbox,deleteCashbox,edit,remove}:{empresa:string;reset?:()=>void;movements:ApiFinancialMovement[];cashboxes:ApiCashbox[];employeeReport:ApiEmployeeSalesReport[];search:string;loading:boolean;error:string;add?:()=>void;addMovement?:()=>void;closeCashbox?:(cashbox:ApiCashbox)=>void;reopenCashbox?:(cashbox:ApiCashbox)=>void;deleteCashbox?:(cashbox:ApiCashbox)=>void;edit?:(movement:ApiFinancialMovement)=>void;remove?:(movement:ApiFinancialMovement)=>void}){
  const[selectedEmployee,setSelectedEmployee]=useState('Todos')
  const filtered=movements.filter(movement=>(movement.descricao+' '+(movement.categoria||'')+' '+(movement.forma_pagamento||'')+' '+movement.status).toLowerCase().includes(search.toLowerCase()))
  const employeeOptions=Array.isArray(employeeReport)?employeeReport:[]
  const employeeFiltered=employeeOptions.filter(employee=>(selectedEmployee==='Todos'||String(employee.cod_usu)===selectedEmployee)&&[employee?.funcionario_nome,employee?.cod_usu,employee?.caixas].map(value=>String(value??'')).join(' ').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))
  const [receipts,setReceipts]=useState<FinanceReceipt[]|null>(null)
  const [receiptError,setReceiptError]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const controller=new AbortController()
    fetch(apiBaseUrl+'/financeiro/receitas?cod_emp='+encodeURIComponent(empresa),{signal:controller.signal,credentials:'include',cache:'no-store'})
      .then(async response=>{
        const result=await response.json()
        if(!response.ok||!Array.isArray(result.receitas))throw Error()
        if(!controller.signal.aborted)setReceipts(result.receitas)
      }).catch(()=>{if(!controller.signal.aborted)setReceiptError(true)})
    return ()=>controller.abort()
  },[empresa])
  const paid=movements.filter(movement=>movement.status==='PAGO')
  const rows=financeRows(receipts||[],paid)
  const entries=rows.reduce((sum,row)=>sum+row.cents,0)/100
  const ready=receipts!==null&&!loading&&!error
  const exits=paid.filter(movement=>movement.tipo==='SAIDA').reduce((sum,movement)=>sum+Number(movement.valor),0),pending=movements.filter(movement=>movement.status==='PENDENTE').reduce((sum,movement)=>sum+Number(movement.valor),0),openCashbox=cashboxes.find(cashbox=>cashbox.status==='ABERTO')
  return <><Title title="Caixa e financeiro" sub="Entradas, saídas, caixas e vendas por funcionário consultados diretamente no banco." add={addMovement} addLabel="Movimentação" secondary={add} secondaryLabel="Abrir caixa" extraAction={reset&&<ResetSalesButton action={reset} label="Apagar todos os caixas e movimentações desta empresa"/>}/><section className="panel employee-filter-bar"><label>Filtrar funcionário<select value={selectedEmployee} onChange={event=>setSelectedEmployee(event.target.value)}><option value="Todos">Todos os funcionários</option>{employeeOptions.map(employee=><option key={String(employee.cod_usu)} value={String(employee.cod_usu)}>{employee.funcionario_nome} · Código #{employee.cod_usu}</option>)}</select></label><span>{selectedEmployee==='Todos'?'Exibindo toda a equipe':'Exibindo somente o funcionário selecionado'}</span></section><div className="finance-metrics"><Metric icon="↗" c="green" label="Entradas pagas" value={ready?currency(entries):'—'} detail={receiptError||error?'Consulta indisponível':ready?'Ver vendas, pedidos e entradas':'Consultando…'} onClick={ready?()=>dialog.current?.showModal():undefined}/>
  <dialog className="income-dialog" ref={dialog} aria-label="Detalhes das entradas pagas">
    <header><div><small>Entradas pagas · Todo o período</small><h2>{currency(entries)}</h2></div><button type="button" aria-label="Fechar" onClick={()=>dialog.current?.close()}>×</button></header>
    <section>
      <p>Vendas confirmadas, pedidos concluídos e entradas pagas. Uma venda com pagamentos registrados soma apenas o valor recebido.</p>
      {['Venda','Pedido','Entrada'].map(origin=>{
        const group=rows.filter(r=>r.origem===origin)
        return <div key={origin}>
          <h3>{origin==='Entrada'?'Outras entradas':origin+'s'} ({group.length}) <b>{currency(group.reduce((n,r)=>n+r.cents,0)/100)}</b></h3>
          {group.map(r=><details key={r.id}><summary>
            <span>#{r.numero} · {r.cliente||'Consumidor final'}<small>{new Date(r.criado_em).toLocaleString('pt-BR').replace(',',' -')} · {r.meio||'Forma não informada'}</small></span>
            <span>{currency(r.valor)}<small>{r.status.replaceAll('_',' ')}{!r.included?' · Fora do total':''}</small></span>
          </summary>
          {r.itens?.map((item,i)=><p key={i}>{Number(item.quantidade)} × {item.nome} · {currency(item.valor)} un.</p>)}
          <p>Incluído no total <b>{currency(r.cents/100)}</b></p>
          </details>)}
        </div>
      })}
    </section>
  </dialog><Metric icon="↘" c="orange" label="Saídas pagas" value={currency(exits)} detail="Despesas confirmadas"/><Metric icon="▱" c="blue" label="Resultado" value={ready?currency(entries-exits):'—'} detail={openCashbox?`${openCashbox.nome} · caixa aberto`:'Nenhum caixa aberto'}/><Metric icon="◷" c="purple" label="Pendente" value={currency(pending)} detail="A receber ou pagar"/></div>{error&&<section className="panel empty-state error-state">{error}</section>}<CashboxOverview cashboxes={cashboxes} loading={loading} addMovement={addMovement} closeCashbox={closeCashbox} reopenCashbox={reopenCashbox} deleteCashbox={deleteCashbox}/><section className="panel employee-sales-report"><div className="sales-section-head"><span><h2>Vendas por funcionário</h2><p>Quantidade, faturamento confirmado e comissão agrupados pelo usuário que registrou a venda.</p></span><b>{employeeFiltered.length} {employeeFiltered.length===1?'funcionário':'funcionários'}</b></div><div className="employee-report-head"><span>FUNCIONÁRIO</span><span>VENDAS</span><span>CAIXA</span><span>CONFIRMADO</span><span>COMISSÃO</span></div>{loading?<div className="empty-state">Carregando relatório dos funcionários...</div>:employeeFiltered.map(employee=><div className="employee-report-row" key={String(employee.cod_usu)}><span><i>{initials(employee.funcionario_nome)}</i><b>{employee.funcionario_nome}<small>Código de usuário #{employee.cod_usu}</small></b></span><span><b>{employee.quantidade_vendas}</b><small>{employee.vendas_confirmadas} confirmadas · {employee.vendas_pendentes} pendentes</small></span><span><b>{employee.caixas}</b><small>{employee.caixas_utilizados} caixas vinculados</small></span><strong>{currency(employee.valor_confirmado)}</strong><strong className="employee-commission">{currency(employee.comissao_confirmada)}</strong></div>)}{!loading&&!employeeFiltered.length&&<div className="empty-state">Nenhuma venda encontrada para o funcionário selecionado.</div>}</section><section className="panel list finance-list"><div className="list-head"><span>MOVIMENTAÇÃO</span><span>DETALHES</span><span>SITUAÇÃO</span><span>VALOR</span></div>{loading?<div className="empty-state">Carregando movimentações financeiras...</div>:filtered.map((movement,index)=>{const date=new Date(movement.pago_em||movement.criado_em),detail=[movement.categoria,movement.caixa_nome,movement.forma_pagamento,date.toLocaleDateString('pt-BR')].filter(Boolean).join(' · ');return <Row key={String(movement.id)} i={index} x={{id:Number(movement.id),name:movement.descricao,detail:detail||'Sem detalhes',value:`${movement.tipo==='ENTRADA'?'+':'−'} ${currency(movement.valor)}`,status:movement.status==='PAGO'?'Pago':movement.status==='CANCELADO'?'Cancelado':'Pendente'}} onEdit={edit?()=>edit(movement):undefined} onDelete={remove?()=>remove(movement):undefined}/>})}{!loading&&!error&&!filtered.length&&<div className="empty-state">Nenhuma movimentação financeira encontrada.</div>}</section></>
}
function CashboxOverview({cashboxes,loading,addMovement,closeCashbox,reopenCashbox,deleteCashbox}:{cashboxes:ApiCashbox[];loading:boolean;addMovement?:()=>void;closeCashbox?:(cashbox:ApiCashbox)=>void;reopenCashbox?:(cashbox:ApiCashbox)=>void;deleteCashbox?:(cashbox:ApiCashbox)=>void}){
  return <section className="panel cashbox-overview"><div className="sales-section-head"><span><h2>Controle do caixa</h2><p>Acompanhe o saldo em dinheiro e confira os valores de abertura e fechamento.</p></span>{addMovement&&<button type="button" className="cashbox-movement" onClick={addMovement}>＋ Movimentação</button>}</div>{loading?<div className="empty-state">Carregando caixas...</div>:<div className="cashbox-grid">{cashboxes.map(cashbox=>{const expected=Number(cashbox.saldo_esperado??cashbox.saldo_dinheiro??cashbox.saldo_inicial),difference=cashbox.diferenca_fechamento==null?null:Number(cashbox.diferenca_fechamento),changeTotal=Number(cashbox.total_trocos??0),initialAfterChange=Number(cashbox.saldo_inicial)-changeTotal;return <article key={String(cashbox.id)} className={cashbox.status==='ABERTO'?'open':''}><header><span><small>CAIXA #{cashbox.id}</small><b>{cashbox.nome}</b></span><em>{cashbox.status==='ABERTO'?'Aberto':'Fechado'}</em></header><dl><div className="cash-highlight"><dt>Saldo esperado em dinheiro</dt><dd>{currency(expected)}</dd></div><div><dt>Abertura · {cashbox.saldo_inicial_pix!=null?'Pix':'Dinheiro'}</dt><dd>{currency(cashbox.saldo_inicial_pix??cashbox.saldo_inicial)}</dd></div><div><dt>Trocos entregues</dt><dd>− {currency(changeTotal)}</dd></div>{cashbox.saldo_inicial_pix==null&&<div><dt>Inicial após trocos</dt><dd>{currency(initialAfterChange)}</dd></div>}<div><dt>Vendas em dinheiro</dt><dd>{currency(cashbox.total_vendas_dinheiro??0)}</dd></div>{cashbox.status==='FECHADO'&&<><div><dt>Final informado</dt><dd>{currency(cashbox.saldo_final_informado??0)}</dd></div><div><dt>Diferença</dt><dd className={difference===0?'balanced':difference!=null&&difference<0?'negative':'positive'}>{currency(difference??0)}</dd></div></>}</dl><footer><small>Aberto por {cashbox.usuario_abertura_nome||`usuário #${cashbox.cod_usu||'—'}`}</small><div className="cashbox-actions">{cashbox.status==='ABERTO'&&closeCashbox&&<button type="button" title="Fechar caixa" aria-label="Fechar caixa" onClick={()=>closeCashbox(cashbox)}><ActionIcon action="Fechar caixa"/></button>}{cashbox.status==='FECHADO'&&reopenCashbox&&<button type="button" className="reopen" onClick={()=>reopenCashbox(cashbox)}>Reabrir caixa</button>}{deleteCashbox&&<button type="button" className="delete" title="Excluir caixa" aria-label="Excluir caixa" onClick={()=>deleteCashbox(cashbox)}><ActionIcon action="Excluir"/></button>}</div></footer></article>})}{!cashboxes.length&&<div className="empty-state">Nenhum caixa cadastrado. Use “Abrir caixa” para registrar o saldo inicial.</div>}</div>}</section>
}
function CashboxModal({state,close,save}:{state:{mode:'open'|'close';cashbox?:ApiCashbox};close:()=>void;save:(event:React.FormEvent<HTMLFormElement>)=>void}){
  const [method,setMethod]=useState('DINHEIRO')
  const closing=state.mode==='close',cashbox=state.cashbox,expected=Number(cashbox?.saldo_esperado??cashbox?.saldo_dinheiro??cashbox?.saldo_inicial??0)
  return <div className="modal-bg"><div className="modal cashbox-modal"><header><span><h2>{closing?'Fechar caixa':'Abrir caixa'}</h2><p>{closing?`Confira o dinheiro contado. Saldo esperado: ${currency(expected)}.`:'Informe o valor inicial e como ele foi recebido.'}</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="form-grid">{closing?<label className="span-2">Saldo final informado<input name="saldo_final_informado" type="number" required min="0" step="0.01" defaultValue={expected.toFixed(2)} autoFocus/><small>Digite o valor realmente contado no caixa.</small></label>:<><label className="span-2">Nome do caixa<input name="nome" required maxLength={100} defaultValue="Caixa principal" placeholder="Ex.: Caixa principal" autoFocus/></label><label className="span-2">Forma de abertura<select name="forma_abertura" value={method} onChange={e=>setMethod(e.target.value)}><option value="DINHEIRO">Dinheiro</option><option value="PIX">Pix</option></select></label><label className="span-2">Saldo inicial (R$)<input name="saldo_inicial" type="number" required min="0" step="0.01" defaultValue="0.00" placeholder="0,00"/><small>{method==='PIX'?'O Pix fica separado do dinheiro para troco.':'Dinheiro disponível para troco.'}</small></label><label className="span-2">Observações<textarea name="observacoes" placeholder="Informações sobre a abertura do caixa"/></label></>}</div><footer><button type="button" onClick={close}>Cancelar</button><button className="primary">{closing?'Confirmar fechamento':'Abrir caixa'}</button></footer></form></div></div>
}
function ServicesPage({services,additionals,search,servicesLoading,additionalsLoading,servicesError,additionalsError,canInsert,canEdit,canEditAdditional,canDelete,addService,addAdditional,editService,editAdditional,removeService,removeAdditional}:{services:ApiService[];additionals:ApiAdditional[];search:string;servicesLoading:boolean;additionalsLoading:boolean;servicesError:string;additionalsError:string;canInsert:boolean;canEdit:boolean;canEditAdditional:boolean;canDelete:boolean;addService:()=>void;addAdditional:()=>void;editService:(item:Item)=>void;editAdditional:(item:Item)=>void;removeService:(item:Item)=>void;removeAdditional:(item:Item)=>void}){
  const[tab,setTab]=useState<'services'|'additional'>('services')
  const isServices=tab==='services',current=isServices?services:additionals
  const visible=(isServices?services.map(serviceItem):additionals.map(additionalItem)).filter(item=>(item.name+item.detail).toLowerCase().includes(search.toLowerCase()))
  const active=current.filter(item=>item.ativo).length,loading=isServices?servicesLoading:additionalsLoading,error=isServices?servicesError:additionalsError
  return <><Title title="Serviços" sub="Organize o catálogo principal e os adicionais oferecidos no atendimento."/><div className="service-tabs-bar"><div className="service-tabs" role="tablist" aria-label="Categorias de serviços"><button type="button" role="tab" aria-selected={isServices} className={isServices?'active':''} onClick={()=>setTab('services')}><span>Serviços</span><b>{services.length}</b></button><button type="button" role="tab" aria-selected={!isServices} className={!isServices?'active':''} onClick={()=>setTab('additional')}><span>Adicionais</span><b>{additionals.length}</b></button></div>{canInsert&&<button type="button" className="service-add" onClick={isServices?addService:addAdditional}>＋ {isServices?'Novo serviço':'Novo adicional'}</button>}</div><div className="summary service-summary"><Metric icon={isServices?'✂':'＋'} c="purple" label={isServices?'Serviços cadastrados':'Adicionais cadastrados'} value={String(current.length)} detail={isServices?'Rota GET /servicos':'Rota GET /adicionais'}/><Metric icon="✓" c="green" label="Ativos" value={String(active)} detail={isServices?'Disponíveis para venda':'Opções disponíveis no atendimento'}/></div><section className="panel list service-list" data-services={isServices}><div className="list-head"><span>{isServices?'SERVIÇO':'ADICIONAL'}</span><span>{isServices?'DETALHES':'CÓDIGO'}</span>{isServices?<><span>SITUAÇÃO</span><span>VALOR</span></>:<><span>VALOR</span><span>AÇÕES</span></>}</div>{loading?<div className="empty-state">Carregando {isServices?'serviços':'adicionais'}...</div>:error?<div className="empty-state error-state">{error}</div>:visible.length?visible.map((item,index)=>{const openEditor=(isServices?canEdit:canEditAdditional)?()=>isServices?editService(item):editAdditional(item):undefined;return <Row inlineActions statusControl={!isServices||item.status==='Ativo'?false:undefined} key={item.id} x={item} i={index} onEdit={openEditor} onActivate={openEditor} onDelete={canDelete?()=>isServices?removeService(item):removeAdditional(item):undefined}/>}):<div className="empty-state">{isServices?'Nenhum serviço encontrado.':'Nenhum adicional cadastrado. Use “Novo adicional” para começar.'}</div>}</section></>
}
function CompanyManagement({companies,currentCompanyId,create,edit,select,remove,toggle,changing}:{toggle:(store:ApiCompanyAccess)=>void;changing:string|null;companies:ApiCompanyAccess[];currentCompanyId:string|null;create:()=>void;edit:(id:string)=>void;select:(company:ApiCompanyAccess)=>void;remove:(company:ApiCompanyAccess)=>void}){
  return <><Title title="Empresas" sub="Selecione a empresa de trabalho ou gerencie os cadastros disponíveis." add={create} addLabel="Nova empresa"/><section className="company-management-grid">{companies.map(item=>{const active=String(item.id_empresa)===currentCompanyId,name=item.nome_fantasia||item.razao_social;return <article className={'panel company-management-card '+(active?'current':'')} key={String(item.id_empresa)}><div className="company-management-logo">{item.imagem||item.logo_url?<img src={item.imagem||item.logo_url||''} alt={'Imagem da empresa '+name}/>:initials(name)}</div><span><small>EMPRESA #{item.id_empresa}</small><h2>{name}</h2><p>{item.razao_social}</p>{active&&<em>Empresa atual</em>}</span><div className="company-management-actions"><label className="store-activation"><input type="checkbox" role="switch" aria-label={'Loja ativa · '+name} checked={item.ativo!==false} disabled={changing!==null} onChange={()=>toggle(item)}/>{item.ativo===false?'Inativa':'Ativa'}</label>{!active&&item.ativo!==false&&<button type="button" className="select-company" onClick={()=>select(item)}>Usar empresa</button>}<button type="button" onClick={()=>edit(String(item.id_empresa))}>Editar</button><button type="button" className="danger" disabled={active} onClick={()=>remove(item)}>Excluir</button></div></article>})}{companies.length===0&&<section className="panel empty-state">Nenhuma empresa cadastrada. Use “Nova empresa” para começar.</section>}</section></>
}
type UserManagementAction='ativar'|'desativar'|'excluir'
const userManagementLabels={ativar:'Ativar usuário',desativar:'Desativar usuário',excluir:'Excluir usuário'}

function Users({users,companies,currentCompanyId,filterTarget,search,add,edit,manage,canRemove,currentUserId,loading,error,isAdmin,revision}:{isAdmin:boolean;revision:number;users:UserAccount[];companies:ApiCompanyAccess[];filterTarget:HTMLElement|null;currentCompanyId:string|null;search:string;add?:()=>void;edit?:((user:UserAccount,companyId:string)=>void);manage?:(user:UserAccount,action:UserManagementAction)=>Promise<void>;canRemove:boolean;currentUserId:number;loading:boolean;error:string}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [pending,setPending]=useState<{user:UserAccount;action:UserManagementAction}|null>(null)
  const [saving,setSaving]=useState(false)
  const [failure,setFailure]=useState('')
  useEffect(()=>{
    if(pending&&dialog.current&&!dialog.current.open)dialog.current.showModal()
  },[pending])
  const openAction=(event:React.MouseEvent<HTMLButtonElement>,user:UserAccount,action:UserManagementAction)=>{
    const menu=event.currentTarget.closest('details')
    setFailure('')
    setPending({user,action})
    // Preserve the menu trigger as the focus return point for the dialog.
    menu?.querySelector('summary')?.focus()
    if(menu)menu.open=false
  }
  const confirmAction=async(event:React.FormEvent)=>{
    event.preventDefault()
    if(!pending||!manage||saving)return
    setSaving(true)
    try{
      await manage(pending.user,pending.action)
      setOtherUsers(current=>pending.action==='excluir'?current.filter(user=>user.id!==pending.user.id):current.map(user=>user.id===pending.user.id?{...user,status:pending.action==='ativar'?'Ativo':'Inativo'}:user))
      dialog.current?.close()
    }catch(reason){setFailure(reason instanceof Error?reason.message:'Não foi possível atualizar a conta.')}
    finally{setSaving(false)}
  }
  const [selectedCompany,setSelectedCompany]=useState(currentCompanyId||'')
  const [otherUsers,setOtherUsers]=useState<UserAccount[]>([])
  const [otherLoading,setOtherLoading]=useState(false)
  const [otherError,setOtherError]=useState('')
  useEffect(()=>{
    if(!selectedCompany||selectedCompany===currentCompanyId)return
    let active=true
    setOtherLoading(true);setOtherError('')
    fetch(`${apiBaseUrl}/usuarios?cod_emp=${encodeURIComponent(selectedCompany)}`,{credentials:'include',cache:'no-store'}).then(async response=>{
      const result=await response.json() as {usuarios?:ApiUser[];mensagem?:string}
      if(!response.ok||!Array.isArray(result.usuarios))throw new Error(result.mensagem||'Não foi possível consultar os usuários.')
      return result.usuarios.map(userFromApi)
    }).then(result=>{if(active)setOtherUsers(result)}).catch(reason=>{if(active){setOtherUsers([]);setOtherError(reason instanceof Error?reason.message:'Erro ao consultar usuários.')}}).finally(()=>{if(active)setOtherLoading(false)})
    return()=>{active=false}
  },[selectedCompany,currentCompanyId,revision])
  useEffect(()=>{setSelectedCompany(currentCompanyId||'')},[currentCompanyId])
  const showingCurrent=!selectedCompany||selectedCompany===currentCompanyId
  const companyUsers=showingCurrent?users:otherUsers
  const filtered=companyUsers.filter(user=>(user.name+' '+user.email+' '+user.linkedTo+' '+user.access).toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))
  const listLoading=showingCurrent?loading:otherLoading,listError=showingCurrent?error:otherError
  return <><Title title="Usuários" sub="Contas do banco vinculadas aos funcionários e funções de acesso." add={add}/>
    <TopStoreSelect target={filterTarget} value={selectedCompany} onChange={setSelectedCompany}
      options={companies.map(company=>({id:String(company.id_empresa),name:company.nome_fantasia||company.razao_social,active:company.ativo}))}/>
    <div className="summary users-summary"><Metric icon="♙" c="purple" label="Usuários cadastrados" value={String(companyUsers.length)} detail="Na empresa selecionada"/><Metric icon="✓" c="green" label="Usuários ativos" value={String(companyUsers.filter(user=>user.status==='Ativo').length)} detail="Na empresa selecionada"/></div>
    <section className="panel list users-list"><div className="list-head"><span>USUÁRIO</span><span>E-MAIL E FUNCIONÁRIO</span><span>SITUAÇÃO</span><span>FUNÇÃO</span></div>{listLoading?<div className="empty-state">Carregando usuários...</div>:listError?<div className="empty-state error-state">{listError}</div>:filtered.map((user,i)=><Row key={user.id} i={i} x={{id:user.id,name:user.name,contact:{email:user.email,employee:user.linkedTo},detail:`Empresa: ${user.companyIds.map(id=>{const company=companies.find(item=>String(item.id_empresa)===id);return company?.nome_fantasia||company?.razao_social||`#${id}`}).join(', ')||'Não vinculada'}`,value:user.access,status:user.status}} onEdit={(showingCurrent||isAdmin)&&edit?()=>edit(user,selectedCompany):undefined} statusControl={manage&&user.id!==currentUserId?
      <button type="button" className="user-access-switch" role="switch" aria-checked={user.status==='Ativo'}
        aria-label={`Acesso de ${user.name}`} aria-haspopup="dialog"
        onClick={event=>openAction(event,user,user.status==='Ativo'?'desativar':'ativar')}>
        <i aria-hidden="true"/><span>{user.status}</span>
      </button>:undefined}
    extraActions={manage&&canRemove&&user.id!==currentUserId&&<button type="button" className="danger" title="Excluir" aria-label={'Excluir '+user.name} onClick={event=>openAction(event,user,'excluir')}><ActionIcon action="Excluir"/></button>}/>)}{!listLoading&&!listError&&filtered.length===0&&<div className="empty-state">Nenhum usuário encontrado nesta empresa.</div>}</section>
    <dialog ref={dialog} className="user-profile-dialog user-management-dialog" aria-labelledby="user-management-title"
      onCancel={event=>{if(saving)event.preventDefault()}} onClose={()=>{setPending(null);setFailure('')}}>
      {pending&&<form onSubmit={confirmAction}>
        <header><h2 id="user-management-title">{userManagementLabels[pending.action]}</h2><button type="button" aria-label="Fechar" disabled={saving} onClick={()=>dialog.current?.close()}>×</button></header>
        <div className="user-management-body">
          <div className="user-management-person"><strong>{pending.user.name}</strong><span>{pending.user.email}</span></div>
          <p>{pending.action==='excluir'?'A conta será removida permanentemente.':pending.action==='ativar'?'O usuário poderá entrar novamente no sistema.':'O usuário perderá o acesso e precisará entrar novamente se a conta for reativada.'}</p>
          {failure&&<p role="alert" className="user-management-error">{failure}</p>}
        </div>
        <footer><button type="button" disabled={saving} onClick={()=>dialog.current?.close()}>Cancelar</button><button type="submit" className={pending.action==='excluir'?'user-management-danger':'primary'} disabled={saving}>{saving?'Salvando…':userManagementLabels[pending.action]}</button></footer>
      </form>}
    </dialog>
  </>
}
function CommissionRequestsPage({operator,requests,balance,loading,error,add,adjust,resetAll,isAdmin,companies,companyFilter,activeCompanyId}:{operator:Operator;requests:CommissionRequest[];isAdmin:boolean;balance:CommissionBalance|null;loading:boolean;error:string;add?:()=>void;adjust?:()=>void;resetAll?:()=>void;companies:ApiCompanyAccess[];companyFilter:string;activeCompanyId:string|null}){
  const [selectedRequestUser,setSelectedRequestUser]=useState('')
  const [filterUsers,setFilterUsers]=useState<Array<[string,string]>>([])
  const [userCompanies,setUserCompanies]=useState<Record<string,string[]>>({})
  const [filterUsersError,setFilterUsersError]=useState('')
  const companyIdsKey=(companyFilter==='todas'?(companies.length?companies.map(company=>String(company.id_empresa)):(activeCompanyId?[activeCompanyId]:[])):[companyFilter]).sort().join(',')
  useEffect(()=>{
    if(!isAdmin)return
    let active=true
    const ids=companyIdsKey?companyIdsKey.split(','):[]
    setSelectedRequestUser('')
    setFilterUsers([])
    setUserCompanies({})
    setFilterUsersError('')
    void Promise.allSettled(ids.map(async companyId=>{
      const response=await fetch(`${apiBaseUrl}/usuarios?cod_emp=${encodeURIComponent(companyId)}`,{credentials:'include',cache:'no-store'})
      const result=await response.json() as {usuarios?:ApiUser[];mensagem?:string}
      if(!response.ok||!Array.isArray(result.usuarios))throw new Error(result.mensagem||'Erro ao consultar usuários')
      return result.usuarios.filter(user=>user.cod_usu!=null&&(user.empresas?.length?user.empresas.some(company=>String(company.id_empresa)===companyId):String(user.cod_emp)===companyId))
    })).then(results=>{
      if(!active)return
      const users=new Map<string,string>(),links:Record<string,string[]>={}
      results.forEach((result,index)=>{if(result.status==='fulfilled')result.value.forEach(user=>{const code=String(user.cod_usu);users.set(code,user.nome);(links[code]||=[]).push(ids[index])})})
      setFilterUsers(Array.from(users.entries()))
      setUserCompanies(links)
      if(results.some(result=>result.status==='rejected'))setFilterUsersError('Não foi possível carregar todos os usuários. Atualize a tela para tentar novamente.')
    })
    return()=>{active=false}
  },[isAdmin,companyIdsKey])
  const requestUserOptions=Array.from(new Map([...requests.map(request=>[String(request.cod_usu),request.funcionario_nome||`Usuário #${request.cod_usu}`] as [string,string]),...filterUsers]).entries()).sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'))
  const visibleRequests=requests.filter(request=>!selectedRequestUser||String(request.cod_usu)===selectedRequestUser)
  const [selectedBalances,setSelectedBalances]=useState<Array<{companyId:string;balance:CommissionBalance}>>([])
  const [selectedBalanceLoading,setSelectedBalanceLoading]=useState(false),[selectedBalanceError,setSelectedBalanceError]=useState('')
  const selectedCompaniesKey=selectedRequestUser?(companyFilter==='todas'?Array.from(new Set([...(userCompanies[selectedRequestUser]||[]),...visibleRequests.map(request=>String(request.cod_emp))])).sort().join(','):companyFilter):''
  const balanceRevision=visibleRequests.map(request=>`${request.id}:${request.status}:${request.atualizado_em||''}`).join('|')
  useEffect(()=>{
    if(!isAdmin||!selectedRequestUser||!selectedCompaniesKey){setSelectedBalances([]);setSelectedBalanceLoading(false);setSelectedBalanceError('');return}
    let active=true,requesting=false
    const load=async()=>{if(requesting)return;requesting=true
      try{const results=await Promise.all(selectedCompaniesKey.split(',').map(async companyId=>{
        const response=await fetch(`${apiBaseUrl}/solicitacoes-comissao?cod_emp=${encodeURIComponent(companyId)}&cod_usu=${encodeURIComponent(selectedRequestUser)}&saldo_cod_usu=${encodeURIComponent(selectedRequestUser)}`,{credentials:'include',cache:'no-store'})
        const data=await response.json() as {saldo?:CommissionBalance|null;mensagem?:string}
        if(!response.ok||!data.saldo)throw new Error(data.mensagem||'Não foi possível consultar o saldo.')
        return {companyId,balance:data.saldo}
      }));if(active){setSelectedBalances(results);setSelectedBalanceError('')}}
      catch(error){if(active){setSelectedBalances([]);setSelectedBalanceError(error instanceof Error?error.message:'Não foi possível consultar o saldo.')}}
      finally{requesting=false;if(active)setSelectedBalanceLoading(false)}
    }
    setSelectedBalances([]);setSelectedBalanceError('');setSelectedBalanceLoading(true);void load()
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void load()},10000)
    return()=>{active=false;window.clearInterval(timer)}
  },[isAdmin,selectedRequestUser,selectedCompaniesKey,balanceRevision])
  const selectedAvailable=selectedRequestUser!==''&&selectedCompaniesKey!==''&&!selectedBalanceLoading&&!selectedBalanceError&&selectedBalances.length>0
  const totals=selectedBalances.reduce((sum,item)=>({total_comissoes:sum.total_comissoes+Number(item.balance.total_comissoes||0),total_aprovado:sum.total_aprovado+Number(item.balance.total_aprovado||0),saldo_disponivel:sum.saldo_disponivel+Number(item.balance.saldo_disponivel||0),quantidade_saques_semana:sum.quantidade_saques_semana+Number(item.balance.quantidade_saques_semana||0)}),{total_comissoes:0,total_aprovado:0,saldo_disponivel:0,quantidade_saques_semana:0})
  const source=selectedRequestUser?totals:balance||requests[0],earned=Number(source?.total_comissoes||0),approved=Number(source?.total_aprovado||0),available=Number(source?.saldo_disponivel||0),pending=visibleRequests.filter(request=>request.status==='PENDENTE').reduce((sum,request)=>sum+Number(request.valor),0)
  const[showBalance,setShowBalance]=useState(()=>localStorage.getItem('nexelo-hide-balance')!=='true')
  const toggleBalance=()=>setShowBalance(value=>{const next=!value;localStorage.setItem('nexelo-hide-balance',String(!next));return next})
  const weeklyWithdrawals=Number(source?.quantidade_saques_semana||0)
  useEffect(()=>{const card=document.querySelector<HTMLElement>('.commission-request-metrics .metric:last-child');if(!card)return;const text=card.querySelector('span'),value=card.querySelector('span>b'),detail=card.querySelector('span>small');if(text&&value&&detail){text.childNodes[0].textContent='Saques esta semana';value.textContent=!showBalance?'••••••':selectedRequestUser&&!selectedAvailable?'—':String(weeklyWithdrawals);detail.textContent=`${visibleRequests.filter(request=>request.status==='PENDENTE').length} solicitações em análise`}},[weeklyWithdrawals,requests,showBalance,selectedRequestUser,selectedAvailable])
  const periodStorageKey=`nexelo-withdrawal-period-${sessionStorage.getItem('nexelo-user-code')||'default'}`
  const periodMenu=useRef<HTMLDetailsElement>(null)
  useEffect(()=>{
    function outside(event:PointerEvent){
      const menu=periodMenu.current
      if(menu&&!menu.contains(event.target as Node))menu.open=false
    }
    document.addEventListener('pointerdown',outside)
    return ()=>document.removeEventListener('pointerdown',outside)
  },[])
  const periodOptions=[['today','Hoje'],['week','Esta semana'],['month','Últimos 30 dias'],['all','Todo período']] as const
  const [period,setPeriod]=useState<'today'|'week'|'month'|'all'>(()=>{const saved=sessionStorage.getItem(periodStorageKey);return saved==='today'||saved==='week'||saved==='month'?saved:'all'})
  const changePeriod=(value:'today'|'week'|'month'|'all')=>{setPeriod(value);sessionStorage.setItem(periodStorageKey,value)}
  const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),weekStart=new Date(today),monthStart=new Date(today)
  weekStart.setDate(weekStart.getDate()-((weekStart.getDay()||7)-1));monthStart.setDate(monthStart.getDate()-29)
  const periodRequests=visibleRequests.filter(request=>{const date=new Date(request.criado_em).getTime();return period==='all'||(period==='today'&&date>=today.getTime())||(period==='week'&&date>=weekStart.getTime())||(period==='month'&&date>=monthStart.getTime())})
  return <><Title title="Saques" sub="Solicite o recebimento das suas comissões confirmadas." add={add} addLabel="Novo saque" secondary={adjust} secondaryLabel="Ajustar saldo" operator={operator} extraAction={resetAll&&<ResetSalesButton action={resetAll} label="Zerar saques de todos os usuários"/>}/><div className="withdrawal-filter-bar">{isAdmin&&<label className="commission-user-filter"><span className="management-filter-caption">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/></svg>
      Filtrar usuário
    </span><select value={selectedRequestUser} onChange={event=>setSelectedRequestUser(event.target.value)}><option value="">Todos os usuários</option>{requestUserOptions.map(([code,name])=><option key={code} value={code}>{name} · Código #{code}</option>)}</select>{filterUsersError&&<small role="status">{filterUsersError}</small>}</label>}{selectedRequestUser&&<div className="withdrawal-filter-context"><small>Dados de</small><strong>{requestUserOptions.find(([code])=>code===selectedRequestUser)?.[1]||`Usuário #${selectedRequestUser}`}</strong><span>{selectedBalanceLoading?'Consultando saldos...':selectedBalanceError||(!selectedCompaniesKey?'Nenhuma empresa encontrada.':selectedBalances.length>1?'Valores somados das empresas selecionadas':selectedBalances.length===1?(companies.find(company=>String(company.id_empresa)===selectedBalances[0].companyId)?.nome_fantasia||companies.find(company=>String(company.id_empresa)===selectedBalances[0].companyId)?.razao_social||`Empresa #${selectedBalances[0].companyId}`):'')}</span></div>}</div><div className="metrics commission-request-metrics"><div className="balance-metric"><Metric icon="▱" c="green" label="Saldo disponível" value={!showBalance?'••••••':selectedRequestUser&&!selectedAvailable?'—':currency(available)} detail={selectedBalanceError||"Comissões confirmadas menos valores aprovados"}/><button type="button" className="balance-visibility-toggle" onClick={toggleBalance} aria-label={showBalance?'Ocultar saldo':'Mostrar saldo'} title={showBalance?'Ocultar saldo':'Mostrar saldo'}><svg className="balance-eye-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="3"/>{!showBalance&&<path d="M4 4l16 16"/>}</svg></button></div><Metric icon="⌁" c="blue" label="Total conquistado" value={!showBalance?'••••••':selectedRequestUser&&!selectedAvailable?'—':currency(earned)} detail="Somente itens confirmados nas vendas"/><Metric icon="✓" c="purple" label="Já aprovado" value={!showBalance?'••••••':selectedRequestUser&&!selectedAvailable?'—':currency(approved)} detail="Valores descontados do saldo"/><Metric icon="◷" c="orange" label="Em análise" value={showBalance?currency(pending):'••••••'} detail={`${requests.filter(request=>request.status==='PENDENTE').length} solicitações pendentes`}/></div>{selectedRequestUser&&selectedAvailable&&selectedBalances.length>1&&<div className="withdrawal-company-balances">{selectedBalances.map(item=><div key={item.companyId}><span>{companies.find(company=>String(company.id_empresa)===item.companyId)?.nome_fantasia||companies.find(company=>String(company.id_empresa)===item.companyId)?.razao_social||`Empresa #${item.companyId}`}</span><strong>{showBalance?currency(item.balance.saldo_disponivel):'••••••'}</strong></div>)}</div>}{!loading&&!error&&<details className="withdrawal-picker" ref={periodMenu}
      onPointerEnter={e=>{if(e.pointerType==='mouse')e.currentTarget.open=true}}
      onPointerLeave={e=>{if(e.pointerType==='mouse'&&!e.currentTarget.contains(document.activeElement))e.currentTarget.open=false}}
      onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}
      onKeyDown={e=>{if(e.key==='Escape'){e.currentTarget.open=false;e.currentTarget.querySelector('summary')?.focus()}}}>
      <summary aria-label={'Filtrar saques por período. '+periodOptions.find(([key])=>key===period)?.[1]} data-filtered={period!=='all'}>
        <svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h18l-7 9v6l-4 2v-8z"/></svg>
      </summary>
      <div><strong>Período dos saques</strong>{periodOptions.map(([value,label])=><button type="button" key={value} aria-pressed={period===value} onClick={()=>{changePeriod(value);if(periodMenu.current){periodMenu.current.open=false;periodMenu.current.querySelector('summary')?.focus()}}}>{label}{period===value&&<span aria-hidden="true">✓</span>}</button>)}</div>
    </details>}{loading?<section className="panel empty-state">Carregando saques...</section>:error?<section className="panel empty-state error-state">{error}</section>:<section className="panel commission-request-list"><div className="sales-section-head"><span><h2>{isAdmin?'Saques dos usuários':'Meus saques'}</h2><p>A aprovação do administrador desconta o valor do seu saldo.</p></span><b>{periodRequests.length}</b></div>{periodRequests.map(request=><CommissionRequestCard key={String(request.id)} request={request}/>)}{!periodRequests.length&&<div className="empty-state">{visibleRequests.length?'Nenhum saque encontrado neste período.':'Nenhum saque encontrado.'}</div>}</section>}</>
}
function CommissionRequestCard({request,review}:{request:CommissionRequest;review?:(request:CommissionRequest,approved:boolean)=>void}){
  const date=new Date(request.criado_em),statusLabel=request.status==='APROVADA'?'Aprovada':request.status==='RECUSADA'?'Recusada':'Pendente'
  return <article className={'commission-request-card request-card-'+request.status.toLowerCase()}><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/>{request.status==='APROVADA'?<path d="m8 12 2.5 2.5L16 9"/>:request.status==='RECUSADA'?<path d="m9 9 6 6m0-6-6 6"/>:<path d="M12 7v5l3 2"/>}</svg></i><span><small>SOLICITAÇÃO #{request.id}</small><b>{request.funcionario_nome||`Usuário #${request.cod_usu}`}</b><p>{date.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})} · Código #{request.cod_usu} · {request.empresa_nome||`Empresa #${request.cod_emp}`}</p>{request.forma_pagamento&&<em>Recebimento: {request.forma_pagamento.replaceAll('_',' ')}</em>}</span><strong>{currency(request.valor)}<small className={'request-status '+request.status.toLowerCase()}>{statusLabel}</small></strong>{review&&request.status==='PENDENTE'&&<div><button type="button" className="reject review-icon" title="Recusar saque" aria-label={'Recusar saque #'+request.id} onClick={()=>review(request,false)}><ActionIcon action="Recusar"/></button><button type="button" className="confirm review-icon" title="Aprovar saque" aria-label={'Aprovar saque #'+request.id} onClick={()=>review(request,true)}><ActionIcon action="Aprovar"/></button></div>}{request.status==='APROVADA'&&<div className="request-receipt-action"><button type="button" className="receipt" title="Baixar comprovante" aria-label={'Baixar comprovante da solicitação #'+request.id} onClick={()=>void downloadCommissionReceipt(request)}><ActionIcon action="Baixar"/></button></div>}</article>
}
function hasPendingReview(sale:SaleRecord){return sale.productStatus==='Pendente'||sale.serviceStatus==='Pendente'}
function saleItemEditor(canReviewRequests:boolean,reviewerId:string){
  const editItem=async(sale:SaleRecord,item:SaleLine,quantity:string,price:string,commission:string)=>{if(!item.apiId||!canReviewRequests)return;const parsedQuantity=Number(quantity.replace(',','.')),parsedPrice=Number(price.replace(',','.')),parsedCommission=Number(commission.replace(',','.'));if(!Number.isFinite(parsedQuantity)||parsedQuantity<=0||!Number.isFinite(parsedPrice)||parsedPrice<0||!Number.isFinite(parsedCommission)||parsedCommission<0)return;const codEmp=sale.companyId;if(!codEmp)return;const response=await fetch(`${apiBaseUrl}/vendas/${encodeURIComponent(sale.id)}/itens/${encodeURIComponent(item.apiId)}?cod_emp=${encodeURIComponent(codEmp)}&cod_usu=${encodeURIComponent(String(sale.sellerId))}`,{method:'PUT',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({editor_id:reviewerId,tipo_item:item.kind==='Produto'?'PRODUTO':'SERVICO',produto_id:item.kind==='Produto'?item.sourceId:null,servico_id:item.kind==='Serviço'?item.sourceId:null,descricao:item.name.replace(/ · Desconto [^·]+$/,''),desconto:Number(item.discount||0).toFixed(2),quantidade:String(parsedQuantity),valor_unitario:parsedPrice.toFixed(2),comissao_percentual:'0',comissao_valor:parsedCommission.toFixed(2),status_verificacao:'PENDENTE'})});if(response.ok)window.location.reload();else {const result=await response.json() as {mensagem?:string};window.alert(result.mensagem||'Não foi possível salvar a alteração.')}}
  const openEditDialog=(sale:SaleRecord,item:SaleLine)=>{if(!canReviewRequests)return;const dialog=document.createElement('dialog');dialog.className='sale-item-edit-dialog';dialog.innerHTML=`<form method="dialog"><header><h2>Editar item da venda</h2><button type="button" value="cancel">×</button></header><p></p><label>Quantidade<input name="quantity" type="number" min="0.01" step="0.01" value="${item.quantity}" required></label><label>Valor unitário (R$)<input name="price" type="number" min="0" step="0.01" value="${item.price.toFixed(2)}" required></label><label>Comissão total (R$)<input name="commission" type="number" min="0" step="0.01" value="${(item.commissionValue*item.quantity).toFixed(2)}" required></label><footer><button type="button" value="cancel">Cancelar</button><button value="save" class="primary">Salvar alterações</button></footer></form>`;dialog.querySelector('p')!.textContent=item.name;dialog.querySelectorAll('button[value="cancel"]').forEach(button=>button.addEventListener('click',()=>dialog.close()));document.body.append(dialog);const form=dialog.querySelector('form')!;form.addEventListener('submit',event=>{event.preventDefault();const formData=new FormData(form);void editItem(sale,item,String(formData.get('quantity')),String(formData.get('price')),String(formData.get('commission')));dialog.close();dialog.remove()});dialog.addEventListener('close',()=>dialog.remove());dialog.showModal()}
  return openEditDialog
}

function SalesVerification({reset,companyName,sales,requests,review,reviewRequest,remove,canReviewRequests,reviewerId,loading,error:rawError,requestsLoading=loading,requestsError=rawError}:{companyName:(companyId:string)=>string;sales:SaleRecord[];requests:CommissionRequest[];review:(saleId:string,kind:'Produto'|'Serviço',approved:boolean)=>Promise<void>;reviewRequest:(request:CommissionRequest,approved:boolean)=>void;remove?:(sale:SaleRecord)=>void;reset?:()=>void;canReviewRequests:boolean;reviewerId:string;loading:boolean;error:string;requestsLoading?:boolean;requestsError?:string}){
  const[tab,setTab]=useState<'sales'|'requests'>('sales')
  const error=/solicitaç|tabela de solicitações/i.test(rawError)?'':rawError
  const pending=sales.filter(hasPendingReview).length,confirmed=sales.filter(sale=>sale.productStatus==='Confirmada'||sale.serviceStatus==='Confirmada').length,rejected=sales.filter(sale=>sale.productStatus==='Recusada'||sale.serviceStatus==='Recusada').length,pendingRequests=requests.filter(request=>request.status==='PENDENTE')
  useEffect(()=>{const requestTab=[...document.querySelectorAll<HTMLButtonElement>('.verification-tabs button')].find(button=>button.textContent?.includes('Solicitações de comissão'));if(requestTab&&requestTab.firstChild)requestTab.firstChild.textContent='↗ Solicitações de saque '},[tab,pendingRequests.length])
  const openEditDialog=saleItemEditor(canReviewRequests,reviewerId)
  const deleteItem=async(sale:SaleRecord,item:SaleLine)=>{if(!item.apiId||!window.confirm(`Excluir somente “${item.name}” desta venda?`))return;const codEmp=sale.companyId;if(!codEmp)return;const response=await fetch(`${apiBaseUrl}/vendas/${encodeURIComponent(sale.id)}/itens/${encodeURIComponent(item.apiId)}?cod_emp=${encodeURIComponent(codEmp)}&cod_usu=${encodeURIComponent(String(sale.sellerId))}`,{method:'DELETE',credentials:'include'});if(response.ok)window.location.reload();else {const result=await response.json() as {mensagem?:string};window.alert(result.mensagem||'Não foi possível excluir o item.')}}

  const openAddItemDialog=async(sale:SaleRecord)=>{const codEmp=sale.companyId;if(!codEmp)return;const [productResult,serviceResult]=await Promise.all([fetch(`${apiBaseUrl}/produtos?cod_emp=${encodeURIComponent(codEmp)}`,{credentials:'include'}).then(response=>response.json()),fetch(`${apiBaseUrl}/servicos?cod_emp=${encodeURIComponent(codEmp)}`,{credentials:'include'}).then(response=>response.json())]);const products=(productResult.produtos||[]).filter((item:ApiProduct)=>item.ativo),services=(serviceResult.servicos||[]).filter((item:ApiService)=>item.ativo),dialog=document.createElement('dialog');dialog.className='sale-item-edit-dialog';dialog.innerHTML=`<form><header><h2>Adicionar item à venda</h2><button type="button" value="cancel">×</button></header><label>Item<select name="item">${[...products.map((item:ApiProduct)=>`<option value="P:${item.id}:${item.preco_venda}:${item.comissao||0}">${item.nome} · Produto</option>`),...services.map((item:ApiService)=>`<option value="S:${item.id}:${item.valor}:${item.comissao||0}">${item.nome} · Serviço</option>`)].join('')}</select></label><label>Quantidade<input name="quantity" type="number" min="0.01" step="0.01" value="1" required></label><label>Comissão total (R$)<input name="commission" type="number" min="0" step="0.01" value="0" required></label><footer><button type="button" value="cancel">Cancelar</button><button class="primary">Adicionar item</button></footer></form>`;document.body.append(dialog);const form=dialog.querySelector('form')!;dialog.querySelectorAll('[value="cancel"]').forEach(button=>button.addEventListener('click',()=>{dialog.close();dialog.remove()}));form.addEventListener('submit',async event=>{event.preventDefault();const data=new FormData(form),[kind,id,price]=String(data.get('item')).split(':'),quantity=String(data.get('quantity')),commission=String(data.get('commission')),option=(form.elements.namedItem('item') as HTMLSelectElement).selectedOptions[0];const response=await fetch(`${apiBaseUrl}/vendas/${encodeURIComponent(sale.id)}/itens?cod_emp=${encodeURIComponent(codEmp)}&cod_usu=${encodeURIComponent(String(sale.sellerId))}`,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify({tipo_item:kind==='P'?'PRODUTO':'SERVICO',produto_id:kind==='P'?id:null,servico_id:kind==='S'?id:null,descricao:option.textContent?.replace(/ · (Produto|Serviço)$/,'')||'Item',quantidade:quantity,valor_unitario:price,comissao_percentual:'0',comissao_valor:commission,status_verificacao:'PENDENTE'})});if(response.ok){dialog.close();window.location.reload()}});dialog.showModal()}
  return <><Title title="Verificações" sub="Confirme vendas realizadas e analise solicitações de comissão." extraAction={reset&&<ResetSalesButton action={reset}/>}/><div className="verification-tabs" role="tablist"><button type="button" className={tab==='sales'?'active':''} onClick={()=>setTab('sales')}>✓ Vendas <b>{pending}</b></button><button type="button" className={tab==='requests'?'active':''} onClick={()=>setTab('requests')}>↗ Solicitações de comissão <b>{pendingRequests.length}</b></button></div>{tab==='requests'?<>{requestsLoading?<section className="panel empty-state">Carregando solicitações...</section>:requestsError?<section className="panel empty-state error-state">{requestsError}</section>:<section className="panel commission-request-list admin"><div className="sales-section-head"><span><h2>Solicitações dos funcionários</h2><p>Ao aprovar, o valor é descontado do saldo de comissão do funcionário.</p></span><b>{pendingRequests.length} pendentes</b></div>{requests.map(request=><CommissionRequestCard key={String(request.id)} request={request} review={canReviewRequests?reviewRequest:undefined}/>)}{!requests.length&&<div className="empty-state">Nenhuma solicitação de comissão encontrada.</div>}</section>}</>:<><div className="sales-metrics review-metrics"><Metric icon="◷" c="orange" label="Aguardando verificação" value={String(pending)} detail="Precisam de uma decisão"/><Metric icon="✓" c="green" label="Com confirmação" value={String(confirmed)} detail="Total ou parcialmente aprovadas"/><Metric icon="×" c="purple" label="Com recusa" value={String(rejected)} detail="Total ou parcialmente recusadas"/></div>{loading?<section className="panel empty-state">Carregando vendas...</section>:error?<section className="panel empty-state error-state">{error}</section>:<div className="review-list">{sales.map(sale=>{const productItems=sale.items.filter(item=>item.kind==='Produto'),serviceItems=sale.items.filter(item=>item.kind==='Serviço'),productTotal=productItems.reduce((sum,item)=>sum+item.price*item.quantity,0),serviceTotal=serviceItems.reduce((sum,item)=>sum+item.price*item.quantity,0),awaiting=sale.items.some(item=>item.verificationStatus==='Pendente');return <article className="panel review-card" key={`${sale.sellerId}-${sale.id}`}><div className="sale-seller"><i>{initials(sale.sellerName)}</i><span><small>USUÁRIO RESPONSÁVEL</small><b>{sale.sellerName}</b><small>Empresa: {companyName(sale.companyId)}</small></span><strong>Código #{sale.sellerId}</strong></div><header><span><small>VENDA #{String(sale.id).slice(-6)}</small><h2>{sale.client}</h2><p>{sale.createdAt.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})} · {sale.payment}</p>{sale.payment.toLocaleLowerCase('pt-BR').includes('dinheiro')&&<em className="review-change">Troco informado: <b>{currency(sale.change)}</b></em>}</span><div className="review-card-actions"><strong>{currency(sale.total)}</strong><small>Comissão ao confirmar: <b>{currency(sale.commission)}</b></small></div></header>
    {awaiting&&(canReviewRequests||remove)&&<div className="review-toolbar">
      {canReviewRequests&&<button type="button" className="review-add-item" onClick={()=>void openAddItemDialog(sale)}>＋ Adicionar item</button>}
      <div className="verification-icons">
        {canReviewRequests&&<button type="button" title="Editar itens da venda" aria-label={'Editar venda '+sale.id} onClick={event=>{
          const pendingItems=sale.items.filter(item=>item.verificationStatus==='Pendente')
          if(pendingItems.length===1){openEditDialog(sale,pendingItems[0]);return}
          const details=event.currentTarget.closest('article')?.querySelector<HTMLDetailsElement>('.review-items-details')
          if(details){details.open=true;details.querySelector<HTMLButtonElement>('.verification-icons button')?.focus()}
        }}><ActionIcon action="Editar"/></button>}
        {remove&&<button type="button" className="danger" title="Excluir venda inteira" aria-label={'Excluir venda inteira '+sale.id} onClick={()=>remove(sale)}><ActionIcon action="Excluir"/></button>}
      </div>
    </div>}{sale.notes&&<div className="review-observation"><b>Observação da venda</b><p>{sale.notes}</p></div>}<details className="review-items-details"><summary>Ver itens <span>({sale.itemCount})</span></summary><div className="review-items">{sale.items.map(item=><div key={item.key} className="verification-line">
      <span><b>{item.name}</b><small>{item.kind} · {item.quantity} × {currency(item.price)}</small>
        <small>Comissão {currency(item.commissionValue*item.quantity)}{item.kind==='Produto'?' · Estoque −'+item.quantity:''}</small>
      </span>
      <strong>{currency(item.price*item.quantity)}</strong>
      <small className="verification-state">{item.verificationStatus}</small>
      {item.verificationStatus==='Pendente'&&item.apiId&&(canReviewRequests||remove)&&<div className="verification-icons">
        {canReviewRequests&&<button type="button" title="Editar item" aria-label={'Editar '+item.name} onClick={()=>openEditDialog(sale,item)}><ActionIcon action="Editar"/></button>}
        {remove&&<button type="button" className="danger" title="Excluir item" aria-label={'Excluir '+item.name} onClick={()=>void deleteItem(sale,item)}><ActionIcon action="Excluir"/></button>}
      </div>}
    </div>)}</div></details><div className="review-decisions">{productItems.length>0&&<ReviewDecision title="Venda de produtos" detail={`${productItems.reduce((sum,item)=>sum+item.quantity,0)} itens · ${currency(productTotal)}`} status={sale.productStatus||'Pendente'} confirm={()=>void review(sale.id,'Produto',true)} reject={()=>void review(sale.id,'Produto',false)}/>} {serviceItems.length>0&&<ReviewDecision title="Corte / serviço" detail={`${serviceItems.reduce((sum,item)=>sum+item.quantity,0)} serviços · ${currency(serviceTotal)}`} status={sale.serviceStatus||'Pendente'} confirm={()=>void review(sale.id,'Serviço',true)} reject={()=>void review(sale.id,'Serviço',false)}/>}</div></article>})}{sales.length===0&&<section className="panel empty-state">Nenhuma venda encontrada.</section>}</div>}</>}</>
}
function ReviewDecision({title,detail,status,confirm,reject}:{title:string;detail:string;status:SaleDecision;confirm:()=>void;reject:()=>void}){return <section className="review-decision"><span><small>{title}</small><b>{detail}</b></span><em className={'decision-status '+status.toLowerCase()}>{status}</em>{status==='Pendente'&&<div><button type="button" className="reject" onClick={reject}>Não confirmar</button><button type="button" className="confirm" onClick={confirm}>Confirmar</button></div>}</section>}
type PdvItem = SaleLine & {codes:string[]}
type PdvCartLine = SaleLine & {note?:string}

function PdvPage({companyId,products,services,clients,additionals,canSell,finish,notify,companyName,sellerName,onExit,onOrderCreated}:{
  products:ApiProduct[];services:ApiService[];clients:ApiClient[];additionals:ApiAdditional[];canSell:boolean
  finish:(sale:NewSale,reportError?:(message:string)=>void)=>Promise<boolean>;notify:(message:string)=>void
  companyId:string;companyName:string;sellerName:string;onExit:()=>void;onOrderCreated?:(id:string)=>void
}){
  const [query,setQuery]=useState('')
  const [cart,setCart]=useState<PdvCartLine[]>([]),[client,setClient]=useState('')
  const [cartOptionsKey,setCartOptionsKey]=useState<string|null>(null)
  const [identifyClient,setIdentifyClient]=useState(false)
  const [clientSearch,setClientSearch]=useState(''),[payment,setPayment]=useState('Pix'),[cash,setCash]=useState('')
  const [saving,setSaving]=useState(false)
  const [fulfillment,setFulfillment]=useState<''|'Retirada'|'Entrega'>('')
  const [bairroId,setBairroId]=useState(''),[street,setStreet]=useState(''),[number,setNumber]=useState(''),[complement,setComplement]=useState('')
  const [bairros,setBairros]=useState<{id:string|number;nome:string;taxa:string|number}[]>([])
  const [bairroStatus,setBairroStatus]=useState<'loading'|'ready'|'error'>('loading')
  const [couponOptions,setCouponOptions]=useState<SaleCoupon[]>([]),[couponCode,setCouponCode]=useState('')
  const [couponStatus,setCouponStatus]=useState<'loading'|'ready'|'error'>('loading'),[checkoutRevision,setCheckoutRevision]=useState(0)
  const [checkoutError,setCheckoutError]=useState('')
  const checkoutLock=useRef(false)
  const checkoutDialog=useRef<HTMLDialogElement>(null)
  const shortcutDialog=useRef<HTMLDialogElement>(null)
  const searchField=useRef<HTMLInputElement>(null)
  const clientField=useRef<HTMLInputElement>(null)
  const focusClientAfterShowing=useRef(false)
  const paymentField=useRef<HTMLSelectElement>(null)
  const finishButton=useRef<HTMLButtonElement>(null)
  const [mobilePanel,setMobilePanel]=useState<'products'|'cart'>('products')
  const exitButton=useRef<HTMLButtonElement>(null)
  const normalize=(value:string)=>value.trim().toLocaleLowerCase('pt-BR')

  const catalog:PdvItem[]=[
    ...products.filter(product=>product.ativo&&product.id!=null).map(product=>({
      key:`produto-${product.id}`,sourceId:String(product.id),name:product.nome,kind:'Produto' as const,
      price:Number(product.preco_venda)||0,quantity:1,commissionValue:Number(product.comissao)||0,
      verificationStatus:'Pendente' as const,stock:Number(product.estoque)||0,image:product.imagem,
      codes:[product.codigo_barras,product.cod_prod].filter((code):code is string=>Boolean(code?.trim())),
    })),
    ...services.filter(service=>service.ativo&&service.id!=null).map(service=>({
      key:`servico-${service.id}`,sourceId:String(service.id),name:service.nome,kind:'Serviço' as const,
      price:Number(service.valor)||0,quantity:1,commissionValue:Number(service.comissao)||0,verificationStatus:'Pendente' as const,
      codes:service.codigo?.trim()?[service.codigo]:[],
    })),
  ]
  const term=normalize(query)
  const visible=catalog.filter(item=>[item.name,...item.codes].some(value=>normalize(value).includes(term)))
  const clientTerm=normalize(clientSearch)
  const visibleClients=clients.filter(item=>item.ativo!==false&&clientId(item)!=null&&
    (String(clientId(item))===client||[item.nome,item.cpf_cnpj||'',item.telefone||''].some(value=>normalize(value).includes(clientTerm))))
  const availableAdditionals=additionals.filter(additional=>additional.ativo&&additional.id!=null)
  const subtotal=cart.reduce((sum,item)=>sum+saleLineUnitPrice(item)*item.quantity,0)
  const eligibleCoupons=couponOptions.filter(coupon=>coupon.codigo&&cart.some(item=>saleCouponMatches(coupon,item)))
  const couponCodes=[...new Set(eligibleCoupons.map(coupon=>coupon.codigo!))]
  const saleItems=cart.map(item=>{
    const percent=couponCode?Math.max(0,...eligibleCoupons.filter(coupon=>coupon.codigo===couponCode&&saleCouponMatches(coupon,item)).map(coupon=>Number(coupon.percentual))):0
    return {...item,discount:Math.round(item.price*100*percent/100)*item.quantity/100}
  })
  const desconto=saleItems.reduce((sum,item)=>sum+item.discount,0)
  const bairro=fulfillment==='Entrega'?bairros.find(item=>String(item.id)===bairroId):undefined
  const fee=Number(bairro?.taxa||0)
  const total=Math.max(0,Math.round((subtotal-desconto+fee)*100)/100)
  const received=Number(cash.replace(',','.'))||0
  const quantity=cart.reduce((sum,item)=>sum+item.quantity,0)
  const deliveryMissing=fulfillment==='Entrega'&&(bairroStatus!=='ready'||!bairro||!street.trim()||!number.trim())
  const cannotSubmit=!canSell||saving||!cart.length||!fulfillment||deliveryMissing||(identifyClient&&!client)||
    (Boolean(couponCode)&&(couponStatus!=='ready'||!couponCodes.includes(couponCode)))||(payment==='Dinheiro'&&received<total)

  useEffect(()=>{
    if(identifyClient&&focusClientAfterShowing.current){
      focusClientAfterShowing.current=false
      clientField.current?.focus()
    }
  },[identifyClient])

  useEffect(()=>{
    if(!companyId)return
    const controller=new AbortController()
    const base=`${apiBaseUrl}/app-web/vender/${encodeURIComponent(companyId)}`
    const load=async(path:string)=>{
      const response=await fetch(`${base}/${path}`,{credentials:'include',cache:'no-store',signal:controller.signal})
      if(!response.ok)throw new Error()
      return response.json()
    }
    setBairroStatus('loading')
    setCouponStatus('loading')
    void load('bairros').then(data=>{
      if(!Array.isArray(data.bairros))throw new Error()
      if(!controller.signal.aborted){setBairros(data.bairros);setBairroStatus('ready')}
    }).catch(()=>{if(!controller.signal.aborted)setBairroStatus('error')})
    void load('cupons?canal=pdv').then(data=>{
      if(!Array.isArray(data.cupons))throw new Error()
      if(!controller.signal.aborted){setCouponOptions(data.cupons);setCouponStatus('ready')}
    }).catch(()=>{if(!controller.signal.aborted)setCouponStatus('error')})
    return ()=>controller.abort()
  },[companyId,checkoutRevision])

  useEffect(()=>{
    const focusCheckoutField=(field:HTMLInputElement|HTMLSelectElement|null)=>{
      if(!checkoutDialog.current?.open)finishButton.current?.click()
      if(checkoutDialog.current?.open)field?.focus()
    }
    const shortcuts:Record<string,()=>void>={
      F2:()=>searchField.current?.focus(),
      F5:()=>finishButton.current?.click(),
      F8:()=>focusCheckoutField(paymentField.current),
      F9:()=>{
        if(!checkoutDialog.current?.open)finishButton.current?.click()
        if(!checkoutDialog.current?.open||checkoutLock.current)return
        if(clientField.current)clientField.current.focus()
        else{focusClientAfterShowing.current=true;setIdentifyClient(true)}
      },
      F10:()=>exitButton.current?.click(),
    }
    const shortcut=(event:KeyboardEvent)=>{
      if(event.defaultPrevented||event.isComposing||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return
      if(!Object.hasOwn(shortcuts,event.key))return
      event.preventDefault()
      if(event.repeat||(shortcutDialog.current?.open&&event.key!=='F10')||
        (checkoutDialog.current?.open&&!['F8','F9'].includes(event.key)))return
      shortcuts[event.key]()
    }
    window.addEventListener('keydown',shortcut)
    return()=>window.removeEventListener('keydown',shortcut)
  },[])

  const change=(item:SaleLine,delta:number)=>{
    if(saving)return false
    const current=cart.find(row=>row.key===item.key)?.quantity||0
    const next=current+delta
    const available=catalog.find(entry=>entry.key===item.key)
    if(delta>0&&available?.kind==='Produto'&&(available.stock??0)<=0){
      notify('Sem estoque: '+item.name)
      return false
    }
    if(delta>0&&(!available||(available.kind==='Produto'&&next>(available.stock??0)))){
      notify('Estoque insuficiente ou item indisponível: '+item.name)
      return false
    }
    setCart(rows=>next<=0?rows.filter(row=>row.key!==item.key):current
      ?rows.map(row=>row.key===item.key?{...row,quantity:next}:row):[...rows,{...item,quantity:1}])
    if(next<=0)setCartOptionsKey(key=>key===item.key?null:key)
    return true
  }

  const addByCode=(event:React.FormEvent)=>{
    event.preventDefault()
    if(!term||saving)return
    const matches=catalog.filter(item=>item.codes.some(value=>normalize(value)===term))
    if(matches.length!==1){
      notify(matches.length?'Mais de um item usa esse código. Selecione o item no catálogo.':'Nenhum item encontrado para esse código.')
      searchField.current?.select()
      return
    }
    if(change(matches[0],1))setQuery('')
  }

  const setAdditionalQuantity=(item:PdvCartLine,additional:ApiAdditional,quantity:number)=>{
    if(!Number.isSafeInteger(quantity)||quantity<0)return
    const id=String(additional.id)
    const selected=item.additionals||[]
    const entry={id,name:additional.nome,price:Number(additional.preco)||0,quantity}
    const updated=quantity===0?selected.filter(saved=>saved.id!==id)
      :selected.some(saved=>saved.id===id)?selected.map(saved=>saved.id===id?entry:saved):[...selected,entry]
    if(quantity>0&&saleLineDescription({...item,additionals:updated}).length>200){
      notify('Os nomes dos adicionais ficaram longos demais para este item.')
      return
    }
    setCart(rows=>rows.map(row=>row.key===item.key?{...row,additionals:updated}:row))
  }

  const submit=async(event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault()
    const creatingOrder=(event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='pedido'
    if(cannotSubmit||checkoutLock.current||creatingOrder&&!onOrderCreated)return
    checkoutLock.current=true
    setSaving(true)
    setCheckoutError('')
    try{
      const address=[street.trim(),number.trim(),complement.trim()].filter(Boolean).join(', ')
      if(creatingOrder&&onOrderCreated){
        const response=await fetch(`${apiBaseUrl}/app-web/admin/${encodeURIComponent(companyId)}/pedidos/pdv`,{
          method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            cliente_id:identifyClient?client:null,tipo_entrega:fulfillment==='Entrega'?'ENTREGA':'RETIRADA',
            bairro_id:bairro?.id,endereco_entrega:bairro?address:undefined,cupom:couponCode,forma_pagamento:paymentCode(payment),
            total_esperado:total,troco_para:payment==='Dinheiro'&&received>total?received.toFixed(2):undefined,
            itens:cart.map(item=>({
              id:item.sourceId,tipo:item.kind==='Produto'?'produto':'servico',quantidade:item.quantity,observacao:item.note||'',
              adicionais:(item.additionals||[]).map(additional=>({id:additional.id,quantidade:additional.quantity??1})),
            })),
          }),
        })
        const data=await response.json()
        if(!response.ok||!data.id)throw new Error(data.mensagem||'Não foi possível criar o pedido.')
        checkoutDialog.current?.close()
        onOrderCreated(String(data.id))
        return
      }
      const receiving=fulfillment==='Entrega'?'Recebimento por entrega':'Retirada na loja'
      const itemNotes=cart.filter(item=>item.note?.trim()).map(item=>`${item.name} — ${item.note?.trim()}`)
      if(await finish({channel:'pdv',coupon:couponCode,clientId:identifyClient?client:null,payment,items:saleItems,discount:0,
        delivery:bairro?{bairro_id:String(bairro.id),endereco:address,taxa_centavos:Math.round(fee*100)}:undefined,
        change:payment==='Dinheiro'?received-total:0,
        observation:[receiving,...(couponCode?[`Cupom ${couponCode}`]:[]),...itemNotes].join('\n')},setCheckoutError)){
        checkoutDialog.current?.close()
        setCart([]);setCartOptionsKey(null);setClient('');setIdentifyClient(false);setClientSearch('');setCash('');setCouponCode('');setFulfillment('')
        setBairroId('');setStreet('');setNumber('');setComplement('')
        searchField.current?.focus()
      }else setCheckoutRevision(value=>value+1)
    }catch(error){setCheckoutError(error instanceof Error?error.message:'Não foi possível concluir a operação.')}
    finally{checkoutLock.current=false;setSaving(false)}
  }

  return <div className="pdv-page">
    <PageHeading className="pdv-heading" actionClassName="pdv-heading-actions" title="PDV Web" description={companyName}
      leading={<span className="pdv-heading-icon"><img src={`${import.meta.env.BASE_URL}favicon.png`} alt="Nexelo" width="26" height="26"/></span>}
      toolbar={<form className="pdv-search" onSubmit={addByCode}>
          <label htmlFor="pdv-catalog-search">Buscar no catálogo</label>
          <div className="pdv-search-field">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <circle cx="10.8" cy="10.8" r="5.8"/><path d="m15 15 4 4"/>
              </svg>
              <input id="pdv-catalog-search" ref={searchField} aria-keyshortcuts="F2" type="search" autoComplete="off"
                placeholder="Buscar produto, serviço ou código de barras" value={query} onChange={event=>setQuery(event.target.value)}/>
              <kbd aria-hidden="true">F2</kbd>
          </div>
        </form>}
      actions={<>
        <div className="pdv-seller">
          <span className="pdv-seller-avatar" aria-hidden="true">{initials(sellerName)}</span>
          <span><small>Vendedor</small><strong>{sellerName}</strong></span>
        </div>
        <button type="button" className="pdv-dialog-close pdv-shortcuts-trigger" aria-label="Ver atalhos do teclado"
          title="Atalhos do teclado" aria-haspopup="dialog" onClick={()=>shortcutDialog.current?.showModal()}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 8H5.5A2.5 2.5 0 1 1 8 5.5V18.5a2.5 2.5 0 1 1-2.5-2.5h13a2.5 2.5 0 1 1-2.5 2.5v-13A2.5 2.5 0 1 1 18.5 8H8Z"/>
          </svg>
        </button>
      </>}/>
    <div className="pdv-layout" data-mobile-panel={mobilePanel}>
      <section className="pdv-panel pdv-products">
        <header>
          <div className="pdv-section-heading">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10"/></svg>
            <h2>Produtos e serviços</h2>
          </div>
          <span>{visible.length} {visible.length===1?'item':'itens'}</span>
        </header>

        <div className="pdv-catalog">
          {visible.map(item=>{
            const inCart=cart.find(entry=>entry.key===item.key)?.quantity??0
            const stock=Math.max(0,item.stock??0)
            return <article className="pdv-product-card" key={item.key} data-in-cart={inCart>0}>
            <button type="button" className="pdv-item" disabled={saving} onClick={()=>change(item,1)}
              aria-label={`Adicionar ${item.name} · ${currency(item.price)}${item.kind==='Produto'?` · Estoque: ${stock}`:''}`}>
            <span className="pdv-item-image">{item.image?<img src={item.image} alt="" loading="lazy"/>:
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {item.kind==='Produto'?<path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10"/>:<><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8 8 12 12m-12-4L20 4"/></>}
              </svg>}</span>
            <span className="pdv-item-name">
              <b>{item.name}</b>
              {item.kind==='Produto'
                ?<small className="pdv-item-stock" data-empty={stock===0}>ESTOQUE: <strong>{stock.toLocaleString('pt-BR')}</strong></small>
                :<small>Serviço</small>}
            </span>
            <span className="pdv-item-price">
              <strong>{currency(item.price)}</strong>
            </span>
            </button>
          </article>})}
          {!visible.length&&<p className="pdv-empty">Nenhum item encontrado.</p>}
        </div>
      </section>
      <section className="pdv-panel pdv-checkout">
        <header>
          <div className="pdv-section-heading">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h2l2.5 11h10L21 7H6m2 12h.01m9 0h.01"/></svg>
            <h2>Venda atual</h2>
          </div>
          <span>{quantity} {quantity===1?'item':'itens'}</span>
        </header>
        <div className="pdv-cart">
          {cart.length?cart.map(item=><article className="pdv-cart-item" key={item.key}>
            <span className="pdv-cart-item-name"><b>{item.name}</b><small>{currency(saleLineUnitPrice(item))} por unidade</small></span>
            <div className="pdv-cart-quantity" role="group" aria-label={`Quantidade de ${item.name}`}><button type="button" aria-label={'Diminuir '+item.name} disabled={saving} onClick={()=>change(item,-1)}>−</button>
              <b>{item.quantity}</b><button type="button" aria-label={'Adicionar '+item.name} disabled={saving} onClick={()=>change(item,1)}>+</button></div>
            <strong className="pdv-cart-line-total">{currency(saleLineUnitPrice(item)*item.quantity)}</strong>
            <div className="pdv-cart-actions">
            <button type="button" className="pdv-edit-line" title={availableAdditionals.length?'Adicionais e observação':'Observação'}
              aria-label={`${availableAdditionals.length?'Adicionais e observação':'Observação'} de ${item.name}`}
              aria-expanded={cartOptionsKey===item.key} aria-controls={`pdv-options-${item.key}`}
              data-filled={Boolean(item.additionals?.length||item.note?.trim())} disabled={saving}
              onClick={()=>setCartOptionsKey(key=>key===item.key?null:item.key)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h5"/>
              </svg>
            </button>
            <button type="button" className="pdv-remove-line" aria-label={`Remover todas as unidades de ${item.name}`}
              title="Remover item da venda" disabled={saving} onClick={()=>change(item,-item.quantity)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>
              </svg>
            </button>
            </div>
            <div className="pdv-item-options" id={`pdv-options-${item.key}`} hidden={cartOptionsKey!==item.key}>
              {availableAdditionals.length>0&&<fieldset>
                <legend>Adicionais por unidade</legend>
                {availableAdditionals.map(additional=>{
                  const quantity=item.additionals?.find(entry=>entry.id===String(additional.id))?.quantity??0
                  return <label key={String(additional.id)} className="pdv-additional-option">
                    <span>{additional.nome}<small>{currency(additional.preco)} un.</small></span>
                    <input type="number" inputMode="numeric" min="0" step="1" value={quantity||''} placeholder="0"
                      aria-label={`Quantidade de ${additional.nome} por unidade de ${item.name}`}
                      onChange={event=>setAdditionalQuantity(item,additional,Number(event.target.value))}/>
                    <strong>+ {currency(Number(additional.preco)*quantity)}</strong>
                  </label>
                })}
              </fieldset>}
              <label className="pdv-item-note">Observação do item
                <textarea maxLength={300} rows={2} placeholder="Escreva uma instrução para este item"
                  value={item.note||''} onChange={event=>{
                    const note=event.target.value
                    setCart(rows=>rows.map(row=>row.key===item.key?{...row,note}:row))
                  }}/>
              </label>
            </div>
          </article>):<div className="pdv-empty pdv-cart-empty">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h2l2.5 11h10L21 7H6"/><circle cx="8" cy="19" r="1"/><circle cx="17" cy="19" r="1"/></svg>
            <strong>Carrinho vazio</strong>
            <span>Selecione itens no catálogo para começar.</span>
          </div>}
        </div>
        <div className="pdv-checkout-footer">
          <div className="pdv-totals">
            {desconto>0&&<div><span>Desconto</span><strong>{currency(desconto)}</strong></div>}
            <div className="pdv-total"><span>Total a pagar</span><strong>{currency(total)}</strong></div>
          </div>
          <button ref={finishButton} type="button" className="primary pdv-finish" aria-keyshortcuts="F5"
            disabled={!canSell||saving||!cart.length} onClick={()=>{
              setCheckoutError('')
              if(!checkoutDialog.current?.open){
                setCheckoutRevision(value=>value+1)
                checkoutDialog.current?.showModal()
              }
            }}>
            <span className="pdv-finish-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m-14 5h4"/></svg>Finalizar venda</span>
            <kbd aria-hidden="true">F5</kbd>
          </button>
          {!canSell&&<small>Você não tem permissão para registrar vendas.</small>}
        </div>
      </section>
    </div>
    <nav className="pdv-mobile-nav" aria-label="Navegação do PDV">
      <button type="button" aria-pressed={mobilePanel==='products'} onClick={()=>setMobilePanel('products')}>Produtos</button>
      <button type="button" aria-pressed={mobilePanel==='cart'} onClick={()=>setMobilePanel('cart')}>Carrinho{quantity>0&&<b>{quantity}</b>}</button>
      <button type="button" disabled={!canSell||saving||!cart.length} onClick={()=>finishButton.current?.click()}>Finalizar</button>
    </nav>
    <dialog ref={checkoutDialog} className="pdv-confirm-dialog" aria-labelledby="pdv-confirm-title"
      onCancel={event=>{if(checkoutLock.current)event.preventDefault()}}>
      <form onSubmit={submit}>
        <header>
          <div className="pdv-dialog-title">
            <span className="pdv-dialog-symbol" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-14 5h4"/></svg>
            </span>
            <h2 id="pdv-confirm-title">Finalizar venda</h2>
          </div>
          <button type="button" className="pdv-dialog-close" aria-label="Fechar finalização" disabled={saving} onClick={()=>checkoutDialog.current?.close()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          </button>
        </header>
        <fieldset className="pdv-sale-fields" disabled={saving}>
          <label className="pdv-identify-client">
            <span className="pdv-client-option-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                <circle cx="11" cy="8" r="3.5"/><path d="M4 20v-1a7 7 0 0 1 10-6.3M16 17h5"/>
              </svg>
            </span>
            <span className="pdv-client-option-copy"><strong>Sem informar cliente</strong><small>Registrar como consumidor final</small></span>
            <span className="pdv-client-option-actions">
              <kbd aria-hidden="true" title="Buscar cliente">F9</kbd>
              <span className="pdv-client-switch">
                <input type="checkbox" role="switch" checked={!identifyClient} onChange={event=>{
                  const anonymous=event.target.checked
                  focusClientAfterShowing.current=!anonymous
                  setIdentifyClient(!anonymous)
                  if(anonymous){setClient('');setClientSearch('')}
                }}/>
                <span aria-hidden="true"/>
              </span>
            </span>
          </label>
          {identifyClient&&<>
          <label><span className="pdv-shortcut-label">Buscar cliente <kbd aria-hidden="true">F9</kbd></span>
            <input ref={clientField} aria-keyshortcuts="F9" type="search" placeholder="Nome, CPF ou telefone" value={clientSearch} onChange={event=>setClientSearch(event.target.value)}
              onKeyDown={event=>{if(event.key==='Enter'&&!event.nativeEvent.isComposing)event.preventDefault()}}/></label>
          <label>Cliente<select required value={client} onChange={event=>setClient(event.target.value)}>
            <option value="">Selecione um cliente</option>
            {visibleClients.map(item=><option key={String(clientId(item))} value={String(clientId(item))}>{item.nome}</option>)}
          </select></label>
          </>}
          <label className="pdv-fulfillment">Recebimento
            <select required value={fulfillment} onChange={event=>setFulfillment(event.target.value as typeof fulfillment)}>
              <option value="" disabled>Selecione a forma de recebimento</option>
              <option value="Retirada">Retirada na loja</option>
              <option value="Entrega">Entrega</option>
            </select>
          </label>
          {fulfillment==='Entrega'&&<>
            <label className="pdv-fulfillment">Bairro
              <select required value={bairroId} disabled={bairroStatus!=='ready'} onChange={event=>setBairroId(event.target.value)}>
                <option value="">{bairroStatus==='loading'?'Carregando bairros...':'Selecione um bairro'}</option>
                {bairros.map(item=><option key={String(item.id)} value={String(item.id)}>{item.nome} · {currency(item.taxa)}</option>)}
              </select>
              {bairroStatus==='ready'&&!bairros.length&&<small>Nenhum bairro ativo cadastrado.</small>}
            </label>
            <label>Rua ou avenida<input required maxLength={220} value={street} onChange={event=>setStreet(event.target.value)}/></label>
            <label>Número<input required maxLength={30} value={number} onChange={event=>setNumber(event.target.value)}/></label>
            <label className="pdv-fulfillment">Complemento (opcional)<input maxLength={180} value={complement} onChange={event=>setComplement(event.target.value)}/></label>
          </>}
          <label><span className="pdv-shortcut-label">Pagamento <kbd aria-hidden="true">F8</kbd></span>
            <select ref={paymentField} aria-keyshortcuts="F8" value={payment} onChange={event=>{setPayment(event.target.value);setCash('')}}>
            <option>Pix</option><option>Dinheiro</option><option>Cartão de débito</option><option>Cartão de crédito</option>
          </select></label>
          <label>Cupons disponíveis
            <select value={couponCode} onChange={event=>setCouponCode(event.target.value)}>
              <option value="">Sem cupom</option>
              {couponCode&&!couponCodes.includes(couponCode)&&<option value={couponCode}>Cupom indisponível ({couponCode})</option>}
              {couponCodes.map(code=><option key={code} value={code}>{code} · {Number(eligibleCoupons.find(coupon=>coupon.codigo===code)?.percentual)}%</option>)}
            </select>
            {couponStatus==='loading'&&<small>Carregando cupons...</small>}
            {couponStatus==='ready'&&!couponCodes.length&&<small>Nenhum cupom para estes itens.</small>}
          </label>
          {payment==='Dinheiro'&&<label>Valor recebido (R$)<input type="number" min={total.toFixed(2)} step="0.01"
            required value={cash} onChange={event=>setCash(event.target.value)}/><small>Troco: {currency(Math.max(0,received-total))}</small></label>}
        </fieldset>
        {(couponStatus==='error'||fulfillment==='Entrega'&&bairroStatus==='error')&&<p className="pdv-checkout-error" role="status">
          {couponStatus==='error'?'Falha ao carregar os cupons. ':'Falha ao carregar os bairros. '}
          <button type="button" className="pdv-exit" onClick={()=>setCheckoutRevision(value=>value+1)}>Tentar novamente</button>
        </p>}
        <div className="pdv-totals">
          <div><span>Subtotal</span><strong>{currency(subtotal)}</strong></div>
          {desconto>0&&<div><span>Desconto</span><strong>{currency(desconto)}</strong></div>}
          {fulfillment==='Entrega'&&<div><span>Taxa de entrega</span><strong>{bairro?currency(fee):'Selecione o bairro'}</strong></div>}
          <div className="pdv-total"><span>Total</span><strong>{fulfillment==='Entrega'&&!bairro?'—':currency(total)}</strong></div>
        </div>
        {checkoutError&&<p className="pdv-checkout-error" role="alert">{checkoutError}</p>}
        <footer>
          <button type="submit" value="venda" className={onOrderCreated?'pdv-exit':'primary pdv-finish'} disabled={cannotSubmit}>
            {saving?'Registrando...':'Confirmar venda'}
          </button>
          {onOrderCreated&&<button type="submit" value="pedido" className="primary pdv-finish" disabled={cannotSubmit}>
            {saving?'Registrando...':'Criar pedido'}
          </button>}
        </footer>
      </form>
    </dialog>
    <dialog ref={shortcutDialog} className="pdv-confirm-dialog pdv-shortcuts-dialog" aria-labelledby="pdv-shortcuts-title">
      <header>
        <div className="pdv-dialog-title">
          <span className="pdv-dialog-symbol" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h.01M10.3 9h.01M13.7 9h.01M17 9h.01M7 13h.01M10.3 13h.01M13.7 13h.01M17 13h.01M9 16h6"/></svg>
          </span>
          <h2 id="pdv-shortcuts-title">Atalhos do teclado</h2>
        </div>
        <button type="button" className="pdv-dialog-close" aria-label="Fechar atalhos" onClick={()=>shortcutDialog.current?.close()}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </header>
      <dl>
        <div><dt>Buscar no catálogo</dt><dd><kbd>F2</kbd></dd></div>
        <div><dt>Adicionar pelo código de barras</dt><dd><kbd>Enter</kbd></dd></div>
        <div><dt>Abrir a finalização</dt><dd><kbd>F5</kbd></dd></div>
        <div><dt>Ir para pagamento</dt><dd><kbd>F8</kbd></dd></div>
        <div><dt>Buscar cliente</dt><dd><kbd>F9</kbd></dd></div>
        <div><dt>Voltar à gestão</dt><dd><kbd>F10</kbd></dd></div>
      </dl>
      <button ref={exitButton} type="button" className="pdv-exit" aria-keyshortcuts="F10" disabled={saving} onClick={()=>{
        if(!cart.length||window.confirm('Sair do PDV e descartar a venda em andamento?'))onExit()
      }}>Voltar à gestão</button>
    </dialog>
  </div>
}

function Sales({operator,company,companyId,products,services,additionals,clients,sales,userId,search,canSell,finish,quickCreateClient,notify}:{operator:Operator;company:Company;companyId:string;products:ApiProduct[];services:ApiService[];additionals:ApiAdditional[];clients:ApiClient[];sales:SaleRecord[];userId:number;search:string;canSell:boolean;finish:(sale:NewSale)=>Promise<boolean>;quickCreateClient:(name:string)=>Promise<ApiClient|null>;notify:(message:string)=>void}){
  const [rules,setRules]=useState({cupom:false,desconto:false})
  const [couponOptions,setCouponOptions]=useState<SaleCoupon[]>([]),[saleCouponInput,setSaleCouponInput]=useState(''),[saleCoupon,setSaleCoupon]=useState('')
  useEffect(()=>{let active=true;setCouponOptions([]);setSaleCoupon('');if(companyId)fetch(`${apiBaseUrl}/app-web/vender/${encodeURIComponent(companyId)}/cupons`,{credentials:'include'}).then(r=>{if(!r.ok)throw new Error();return r.json()}).then(data=>{if(active){setRules(data.permissoes);setCouponOptions(data.cupons||[])}}).catch(()=>{if(active)notify('Não foi possível carregar os descontos.')});return()=>{active=false}},[companyId])
  const [catalogSearch,setCatalogSearch]=useState('')
  const [saleFeedback,setSaleFeedback]=useState<{kind:'added'|'sent';name:string;id:number}|null>(null)
  const feedbackId=useRef(0)
  const showSaleFeedback=(kind:'added'|'sent',name:string)=>setSaleFeedback({kind,name,id:++feedbackId.current})
  useEffect(()=>{if(!saleFeedback)return;const timer=window.setTimeout(()=>setSaleFeedback(null),2000);return()=>window.clearTimeout(timer)},[saleFeedback])
  const[workspace,setWorkspace]=useState<'catalog'|'current'|'checkout'>('catalog'),[tab,setTab]=useState<'Todos'|'Produtos'|'Serviços'|'Adicionais'>('Todos'),[rawCart,setCart]=useState<SaleLine[]>([]),[selectedClientId,setSelectedClientId]=useState(''),[clientSearch,setClientSearch]=useState(''),[payment,setPayment]=useState('Pix'),[discountInput,setDiscountInput]=useState(''),[cashReceived,setCashReceived]=useState(''),[submitting,setSubmitting]=useState(false),[reviewOpen,setReviewOpen]=useState(false),[additionalServiceKey,setAdditionalServiceKey]=useState(''),[creatingClient,setCreatingClient]=useState(false),[draftReady,setDraftReady]=useState(false),[draftCode,setDraftCode]=useState('')
  const cart=useMemo(()=>rawCart.map(item=>{const percentual=Math.max(0,...couponOptions.filter(c=>saleCouponMatches(c,item)&&(!c.codigo||c.codigo===saleCoupon)).map(c=>Number(c.percentual)));const desconto=Math.round(item.price*100*percentual/100)*item.quantity/100;return {...item,manualDiscount:rules.desconto?item.discount:0,discount:Math.max(rules.desconto?Number(item.discount)||0:0,desconto)}}),[rawCart,couponOptions,saleCoupon,rules.desconto])
  const checkedDraftKey=useRef(''),activeDraftKey=useRef('')
  const suggestedDraftCode=String(sales.filter(record=>record.sellerId===userId).reduce((largest,record)=>Math.max(largest,Number(record.id)||0),0)+1)
  useEffect(()=>{const notice=document.querySelector<HTMLElement>('.sales-notice');if(notice)notice.textContent=cart.length?`Venda #${draftCode||suggestedDraftCode} · salva automaticamente neste dispositivo`:'Use os botões − e + no catálogo. Na aba Adicionais, vincule opções diretamente aos serviços selecionados.'},[cart.length,draftCode])
  useEffect(()=>{const heading=document.querySelector<HTMLElement>('.sale-cart .sales-section-head h2');if(heading)heading.textContent=cart.length?`Carrinho · Venda #${draftCode||suggestedDraftCode}`:'Carrinho'},[cart.length,draftCode,suggestedDraftCode])
  const draftKey=`nexelo-sale-draft-${company.cod_emp||company.id_empresa||'empresa'}-${userId}`
  useEffect(()=>{if(activeDraftKey.current&&activeDraftKey.current!==draftKey){setCart([]);setSelectedClientId('');setClientSearch('');setPayment('Pix');setDiscountInput('');setCashReceived('');setDraftCode('');setWorkspace('catalog')}activeDraftKey.current=draftKey},[draftKey])
  useEffect(()=>{if(checkedDraftKey.current===draftKey)return;checkedDraftKey.current=draftKey;setDraftReady(false);try{const stored=localStorage.getItem(draftKey);if(stored){const draft=JSON.parse(stored) as SaleDraft;if(draft.status==='NAO_ENVIADA'&&Array.isArray(draft.cart)&&draft.cart.length){const code=draft.codigo||suggestedDraftCode,savedAt=new Date(draft.savedAt).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});if(window.confirm(`Existe a venda #${code} não enviada salva em ${savedAt}.\n\nPressione OK para continuar e finalizar essa venda.\nPressione Cancelar para apagar o rascunho e criar uma nova venda.`)){setDraftCode(code);setCart(draft.cart);setSelectedClientId(draft.selectedClientId||'');setClientSearch(draft.clientSearch||'');setPayment(draft.payment||'Pix');setDiscountInput(draft.discountInput||'');setCashReceived(draft.cashReceived||'');setWorkspace('current')}else clearSaleDraft(draftKey)}}}catch{clearSaleDraft(draftKey)}finally{setDraftReady(true)}},[draftKey,suggestedDraftCode])
  useEffect(()=>{if(!draftReady)return;if(!cart.length){clearSaleDraft(draftKey);return}const code=draftCode||suggestedDraftCode;if(!draftCode)setDraftCode(code);const safeCart=rawCart.map(item=>({...item,image:undefined}));const draft:SaleDraft={status:'NAO_ENVIADA',codigo:code,savedAt:new Date().toISOString(),cart:safeCart,selectedClientId,clientSearch,payment,discountInput,cashReceived};try{localStorage.setItem(draftKey,JSON.stringify(draft));window.dispatchEvent(new Event('sale-draft-change'))}catch{/* O carrinho continua disponível em memória quando o armazenamento do navegador estiver indisponível. */}},[draftReady,draftKey,cart,selectedClientId,clientSearch,payment,discountInput,cashReceived,draftCode,suggestedDraftCode])
  const catalog:SaleLine[]=[...products.filter(product=>product.ativo&&product.id!=null).map(product=>({key:`produto-${product.id}`,sourceId:String(product.id),name:product.nome,kind:'Produto' as const,price:Number(product.preco_venda)||0,quantity:1,commissionValue:Number(product.comissao)||0,verificationStatus:'Pendente' as const,image:product.imagem,stock:Math.max(0,Number(product.estoque)||0)})),...services.filter(service=>service.ativo&&service.id!=null).map(service=>({key:`servico-${service.id}`,sourceId:String(service.id),name:service.nome,kind:'Serviço' as const,price:Number(service.valor)||0,quantity:1,commissionValue:Number(service.comissao)||0,verificationStatus:'Pendente' as const,additionals:[]}))]
  const catalogTerm=catalogSearch.trim().toLocaleLowerCase('pt-BR')
  const relevance=(name:string)=>{const value=name.toLocaleLowerCase('pt-BR');return value===catalogTerm?0:value.startsWith(catalogTerm)?1:2}
  const visible=tab==='Adicionais'?[]:catalog.filter(item=>(tab==='Todos'||tab===`${item.kind}s`)&&item.name.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))&&item.name.toLocaleLowerCase('pt-BR').includes(catalogTerm)).sort((a,b)=>catalogTerm?relevance(a.name)-relevance(b.name):0)
  const normalizedClientSearch=clientSearch.trim().toLocaleLowerCase('pt-BR'),visibleClients=clients.filter(client=>client.ativo!==false&&clientId(client)!=null&&(!normalizedClientSearch||[client.nome,client.email,client.telefone,client.cpf_cnpj].some(value=>String(value||'').toLocaleLowerCase('pt-BR').includes(normalizedClientSearch))))
  const subtotal=cart.reduce((sum,item)=>sum+saleLineUnitPrice(item)*item.quantity,0),itemDiscountTotal=cart.reduce((sum,item)=>sum+Math.max(0,Number(item.discount)||0),0),discount=rules.desconto?Math.max(0,Number(discountInput.replace(',','.'))||0):0,discountInvalid=discount+itemDiscountTotal>subtotal,total=Math.max(0,subtotal-discount-itemDiscountTotal),totalCommission=cart.reduce((sum,item)=>sum+item.commissionValue*item.quantity,0),itemCount=cart.reduce((sum,item)=>sum+item.quantity,0)
  const received=Number(cashReceived.replace(',','.'))||0,changeAmount=payment==='Dinheiro'?Math.max(0,received-total):0,cashInvalid=payment==='Dinheiro'&&(!cashReceived||received<total)
  const add=(item:SaleLine)=>{const quantity=cart.find(saved=>saved.key===item.key)?.quantity||0;if(item.kind==='Produto'&&quantity>=Number(item.stock||0)){notify(`Estoque insuficiente para ${item.name}`);return}setCart(current=>current.some(saved=>saved.key===item.key)?current.map(saved=>saved.key===item.key?{...saved,quantity:saved.quantity+1}:saved):[...current,item]);showSaleFeedback('added',item.name)}
  const change=(key:string,amount:number)=>setCart(current=>current.map(item=>{if(item.key!==key)return item;const quantity=item.quantity+amount;if(item.kind==='Produto'&&quantity>Number(item.stock||0)){notify(`Estoque insuficiente para ${item.name}`);return item}return {...item,quantity}}).filter(item=>item.quantity>0))
  const quantityPicker=(line:SaleLine|undefined,additional:ApiAdditional)=>{
    const id=String(additional.id)
    const entry=line?.additionals?.find(value=>value.id===id)
    const quantity=entry?(entry.quantity??1):0
    const disabled=!line||!canSell||submitting
    const changeQuantity=(next:number)=>{
      if(!line||disabled||!Number.isSafeInteger(next)||next<0)return
      setCart(rows=>rows.map(row=>{
        if(row.key!==line.key)return row
        const rest=(row.additionals||[]).filter(value=>value.id!==id)
        return {...row,additionals:next?[...rest,{id,name:additional.nome,price:Number(additional.preco)||0,quantity:next}]:rest}
      }))
    }
    return <div className="extra-stepper" role="group" aria-label={additional.nome+' por unidade'}>
      <button type="button" disabled={disabled||!quantity} aria-label={'Diminuir '+additional.nome} onClick={()=>changeQuantity(quantity-1)}>−</button>
      <input type="number" inputMode="numeric" min="0" step="1" disabled={disabled} aria-label={'Quantidade de '+additional.nome+' por unidade'} value={quantity||''} placeholder="0"
        onFocus={event=>event.currentTarget.select()} onChange={event=>changeQuantity(Number(event.target.value))}
        onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur()}}}/>
      <button type="button" disabled={disabled} aria-label={'Adicionar '+additional.nome} onClick={()=>changeQuantity(quantity+1)}>+</button>
    </div>
  }
  const serviceCartItems=cart.filter(item=>item.kind==='Serviço'),selectedAdditionalService=serviceCartItems.find(item=>item.key===additionalServiceKey)||serviceCartItems[0]
  const createSearchedClient=async(event:React.KeyboardEvent<HTMLInputElement>)=>{if(event.key!=='Enter'||event.nativeEvent.isComposing||creatingClient)return;event.preventDefault();const name=clientSearch.trim();if(!name||visibleClients.length)return;if(!window.confirm(`O cliente “${name}” não foi encontrado. Deseja cadastrá-lo agora?`))return;setCreatingClient(true);const created=await quickCreateClient(name);setCreatingClient(false);const createdId=created?clientId(created):null;if(created&&createdId!=null){setSelectedClientId(String(createdId));setClientSearch(created.nome)}}
  const openReview=()=>{if(!cart.length||!canSell||submitting)return;if(discountInvalid){window.alert('O desconto não pode ser maior que o subtotal da venda.');return}if(cashInvalid){window.alert(`O valor recebido deve ser igual ou maior que ${currency(total)}.`);return}if(payment==='Pix'){const keyError=validatePixKey(company.chave_pix);if(keyError){window.alert(keyError);return}}setReviewOpen(true)}
  const complete=async(event:React.FormEvent<HTMLFormElement>)=>{event.preventDefault();const formElement=event.currentTarget;if(submitting)return;try{const response=await fetch(`${apiBaseUrl}/app-web/vender/${encodeURIComponent(companyId)}/cupons`,{credentials:'include',cache:'no-store'});if(!response.ok)throw new Error();const data=await response.json();const signature=(list:typeof couponOptions)=>JSON.stringify(list.map(c=>[String(c.produto_id),String(c.servico_id??""),Boolean(c.geral),c.codigo,Number(c.percentual)]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));if(data.permissoes.cupom!==rules.cupom||data.permissoes.desconto!==rules.desconto||signature(data.cupons||[])!==signature(couponOptions)){setRules(data.permissoes);setDiscountInput('');setCouponOptions(data.cupons||[]);setSaleCoupon('');setReviewOpen(false);notify('Os descontos foram alterados. Confira os valores antes de finalizar.');return}}catch{notify('Não foi possível conferir os descontos. Tente novamente.');return}if(payment==='Pix'){const paid=window.confirm(`O pagamento Pix de ${currency(total)} já foi realizado?\n\nA venda somente será enviada para verificação se você confirmar o recebimento.`);if(!paid)return}const form=new FormData(formElement),observation=String(form.get('observacoes')||'').trim()||null;setSubmitting(true);const saved=await finish({coupon:saleCoupon,clientId:selectedClientId||null,payment,items:cart,discount,change:changeAmount,observation,pixConfirmed:payment==='Pix'});setSubmitting(false);if(saved){clearSaleDraft(draftKey);setReviewOpen(false);setCart([]);setSelectedClientId('');setClientSearch('');setPayment('Pix');setDiscountInput('');setCashReceived('');setSaleCoupon('');setSaleCouponInput('');setWorkspace('catalog');showSaleFeedback('sent','Venda enviada para verificação')}}
  return <><Title title="Vendas" sub="Venda produtos e serviços no mesmo atendimento." operator={operator} operatorLabel="Vendedor"/>{saleFeedback&&<div key={saleFeedback.id} className={`sale-feedback sale-feedback-${saleFeedback.kind}`} role="status"><span aria-hidden="true">{saleFeedback.kind==='added'?(
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h3l2.6 12a2 2 0 0 0 2 1.5H18a2 2 0 0 0 2-1.6L21.5 7H18M6 7h3M13.5 4v6m-3-3h6"/>
      <circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>
    </svg>
  ):'✓'}</span><div><strong>{saleFeedback.kind==='added'?'Item adicionado':'Enviado com sucesso'}</strong><small>{saleFeedback.name}</small></div></div>}<nav className="sales-workspace-nav" aria-label="Etapas da venda"><button type="button" className={workspace==='catalog'?'active':''} aria-current={workspace==='catalog'?'page':undefined} onClick={()=>setWorkspace('catalog')}><span className="sales-nav-icon"><MenuIcon page="Visão geral"/></span><small>Catálogo</small></button><button type="button" className={workspace==='current'?'active':''} aria-current={workspace==='current'?'page':undefined} onClick={()=>setWorkspace('current')}><span className="sales-nav-icon"><MenuIcon page="Vendas"/>{itemCount>0&&<b>{itemCount}</b>}</span><small>Carrinho</small></button><button type="button" className={workspace==='checkout'?'active':''} aria-current={workspace==='checkout'?'page':undefined} onClick={()=>setWorkspace('checkout')}><span className="sales-nav-icon"><MenuIcon page="Caixa e financeiro"/></span><small>Finalizar</small></button></nav>{workspace==='catalog'&&<div className="sales-notice">Use os botões − e + no catálogo. Na aba Adicionais, vincule opções diretamente aos serviços selecionados.</div>}<div className={`sales-layout workspace-${workspace}`}><section className="panel sales-catalog"><div className="sales-section-head"><span><h2>Catálogo</h2><p>Selecione produtos e serviços; os adicionais são vinculados depois.</p></span><label className="catalog-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input type="search" aria-label="Pesquisar no catálogo" placeholder="Buscar produto ou serviço" value={catalogSearch} onChange={event=>setCatalogSearch(event.target.value)}/></label><div className="catalog-filters" role="tablist" aria-label="Filtrar catálogo">{(['Todos','Produtos','Serviços','Adicionais'] as const).map(option=><button type="button" role="tab" aria-selected={tab===option} key={option} className={tab===option?'active':''} onClick={()=>setTab(option)}>{option}</button>)}</div></div><div className="catalog-grid">{tab==='Adicionais'?<div className="catalog-additionals"><div className="additional-service-picker"><span><b>Adicionar ao serviço</b><small>Escolha em qual serviço do carrinho o adicional será aplicado.</small></span><select value={selectedAdditionalService?.key||''} onChange={event=>setAdditionalServiceKey(event.target.value)} disabled={!serviceCartItems.length}><option value="">{serviceCartItems.length?'Selecione o serviço':'Adicione um serviço primeiro'}</option>{serviceCartItems.map(item=><option key={item.key} value={item.key}>{item.name} · {item.quantity}x</option>)}</select></div>{additionals.filter(additional=>additional.ativo&&additional.id!=null&&additional.nome.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))&&additional.nome.toLocaleLowerCase('pt-BR').includes(catalogTerm)).sort((a,b)=>catalogTerm?relevance(a.nome)-relevance(b.nome):0).map(additional=>{const additionalId=String(additional.id),selected=Boolean(selectedAdditionalService?.additionals?.some(saved=>saved.id===additionalId));return <article className={'catalog-card additional-catalog-card '+(selected?'selected':'')} key={additionalId}><i>＋</i><span><small>Adicional</small><b>{additional.nome}</b><strong>+ {currency(additional.preco)}</strong></span>{quantityPicker(selectedAdditionalService,additional)}</article>})}{!serviceCartItems.length&&<div className="empty-state catalog-empty">Adicione um serviço no catálogo para escolher seus adicionais.</div>}{serviceCartItems.length>0&&!additionals.some(additional=>additional.ativo)&&<div className="empty-state catalog-empty">Nenhum adicional ativo cadastrado.</div>}</div>:visible.map(item=>{const quantity=cart.find(saved=>saved.key===item.key)?.quantity||0;return <article className="catalog-card" key={item.key}>{item.image?<img src={item.image} alt={'Imagem de '+item.name}/>:<i>{item.kind==='Produto'?<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d="m12 2 9 5v10l-9 5-9-5V7z" fill="currentColor" fillOpacity=".08"/><path d="m3 7 9 5 9-5M12 12v10M7.5 4.5l9 5v4"/></svg>:'✂'}</i>}<span>{item.kind!=='Produto'&&<small>{item.kind}</small>}<b>{item.name}</b>{item.kind==='Produto'&&<span className="catalog-stock">ESTOQUE: {Math.max(0,Number(item.stock||0)-quantity).toLocaleString('pt-BR',{maximumFractionDigits:2})}</span>}<strong>{currency(item.price*(1-Math.max(0,...couponOptions.filter(c=>saleCouponMatches(c,item)&&!c.codigo).map(c=>Number(c.percentual)))/100))}</strong>{couponOptions.some(c=>saleCouponMatches(c,item)&&!c.codigo)&&<small>Promoção · de {currency(item.price)}</small>}</span><div className="catalog-card-actions"><button type="button" disabled={!canSell||quantity===0} onClick={()=>change(item.key,-1)} aria-label={'Diminuir '+item.name}>−</button><b>{quantity}</b><button type="button" disabled={!canSell} onClick={()=>add(item)} aria-label={'Adicionar '+item.name}>＋</button></div></article>})}{tab!=='Adicionais'&&visible.length===0&&<div className="empty-state catalog-empty">Nenhum item disponível.</div>}</div></section><aside className="panel sale-cart"><div className="sales-section-head"><span><h2>{workspace==='checkout'?'Finalizar venda':'Carrinho'}</h2><p>{itemCount} {itemCount===1?'item selecionado':'itens selecionados'}</p></span></div>{workspace==='current'&&<div className="cart-items">{cart.map(item=><div className="cart-row" key={item.key}><span><small>{item.kind}</small><b>{item.name}</b>{item.kind==='Produto'&&<strong className="cart-stock">ESTOQUE: {Math.max(0,Number(catalog.find(product=>product.key===item.key)?.stock??item.stock??0)-item.quantity).toLocaleString('pt-BR',{maximumFractionDigits:3})}</strong>}<em className="cart-unit-price">{currency(saleLineUnitPrice(item))} / un.</em>{item.kind==='Serviço'&&additionals.some(additional=>additional.ativo)&&<details className="cart-additionals"><summary>Adicionais por un. {(item.additionals?.length||0)>0&&<b>{item.additionals?.reduce((total,a)=>total+(a.quantity??1),0)}</b>}</summary><div>{additionals.filter(additional=>additional.ativo&&additional.id!=null).map(additional=>{return <div className="extra-option" key={additional.id}>
    <b>{additional.nome} · {currency(additional.preco)} un.</b>{quantityPicker(item,additional)}
  </div>})}</div></details>}</span><div><button type="button" aria-label={'Diminuir quantidade de '+item.name} onClick={()=>change(item.key,-1)}>−</button><b>{item.quantity}</b><button type="button" aria-label={'Aumentar quantidade de '+item.name} onClick={()=>change(item.key,1)}>＋</button>
  <button type="button" className="cart-remove-line" title="Remover item" aria-label={'Remover '+item.name+' do carrinho'} onClick={()=>setCart(rows=>rows.filter(row=>row.key!==item.key))}>
    <ActionIcon action="Excluir"/>
  </button>
</div>{rules.desconto&&<section className="item-discount-panel" aria-label="Desconto do item"><label className="item-discount-input">
    <span>Desconto do item</span>
    <span className="item-discount-field">
      <span aria-hidden="true">R$</span>
      <input type="number" inputMode="decimal" aria-label={`Desconto do item ${item.name} em reais`} min="0" step="0.01"
        max={(saleLineUnitPrice(item)*item.quantity).toFixed(2)} value={item.manualDiscount||''} placeholder="0,00"
        onChange={event=>{
          const value = Math.max(0,Number(event.target.value)||0)
          if(value>saleLineUnitPrice(item)*item.quantity)return
          setCart(current=>current.map(saved=>saved.key===item.key?{...saved,discount:value}:saved))
        }}/>
    </span>
  </label></section>}</div>)}{!cart.length&&<div className="cart-empty"><i>▧</i><b>Carrinho vazio</b><small>Adicione um produto ou serviço.</small></div>}</div>}
{workspace==='checkout'&&<><div className="sale-fields"><label className="client-search">Pesquisar ou criar cliente<input type="search" value={clientSearch} onChange={event=>setClientSearch(event.target.value)} onKeyDown={event=>void createSearchedClient(event)} placeholder="Nome, e-mail, telefone ou CPF/CNPJ" disabled={creatingClient}/></label><label>Cliente<select value={selectedClientId} onChange={event=>setSelectedClientId(event.target.value)}><option value="">Consumidor final</option>{visibleClients.map(client=><option key={String(clientId(client))} value={String(clientId(client))}>{client.nome}</option>)}</select><small className="client-search-result">{normalizedClientSearch?(visibleClients.length?`${visibleClients.length} ${visibleClients.length===1?'cliente encontrado':'clientes encontrados'}`:creatingClient?'Cadastrando cliente...':'Nenhum cliente encontrado · pressione Enter para cadastrar'):`${visibleClients.length} clientes disponíveis`}</small></label><label>Forma de pagamento<select value={payment} onChange={event=>{setPayment(event.target.value);setCashReceived('')}}><option>Pix</option><option>Dinheiro</option><option>Cartão de débito</option><option>Cartão de crédito</option></select></label>{rules.desconto&&<label className="sale-discount">Desconto (R$)<input type="number" inputMode="decimal" min="0" max={subtotal.toFixed(2)} step="0.01" value={discountInput} onChange={event=>setDiscountInput(event.target.value)} placeholder="0,00"/><small className={discountInvalid?'invalid':''}>{discountInvalid?'O desconto supera o subtotal':`Total após desconto: ${currency(total)}`}</small></label>}{payment==='Dinheiro'&&<label className="cash-received">Valor recebido<span className="cash-received-controls"><input type="number" inputMode="decimal" min={total.toFixed(2)} step="0.01" value={cashReceived} onChange={event=>setCashReceived(event.target.value)} placeholder={total.toFixed(2)}/><button type="button" onClick={()=>setCashReceived(total.toFixed(2))}>Valor inteiro</button></span><small className={cashInvalid?'invalid':''}>{cashReceived?cashInvalid?`Faltam ${currency(total-received)}`:`Troco: ${currency(changeAmount)}`:'Informe quanto o cliente entregou'}</small></label>}</div>{payment==='Pix'&&cart.length>0&&(company.chave_pix.trim()?<PixQrCode company={company} total={total}/>:<div className="pix-missing"><b>Chave Pix não cadastrada</b><small>O administrador deve cadastrar a chave nas configurações da empresa.</small></div>)}{rules.cupom&&<div className="sale-fields sale-summary-coupon"><div className="sale-coupon-control">
  <div className="sale-coupon-heading">
    <label htmlFor="sale-coupon-code">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6Zm12 0v2m0 3v2m0 3v2"/></svg>
      Cupom de desconto
    </label>
    {saleCoupon&&<span className="sale-coupon-applied" role="status">Aplicado</span>}
  </div>
  <div className="sale-coupon-entry">
    <input id="sale-coupon-code" value={saleCouponInput} autoComplete="off" maxLength={50}
      onChange={event=>{setSaleCouponInput(event.target.value.toUpperCase());setSaleCoupon('')}} placeholder="Código do cupom"/>
    <button type="button" onClick={()=>{const code=saleCouponInput.trim().toUpperCase();if(couponOptions.some(c=>c.codigo===code&&cart.some(item=>saleCouponMatches(c,item)))){setSaleCoupon(code);notify('Cupom aplicado.')}else notify('Cupom inválido ou não aplicável aos itens do carrinho.')}}>Aplicar</button>
  </div>
</div></div>}<div className="sale-total"><span>Subtotal<b>{currency(subtotal)}</b></span><span className="discount-total">Desconto<b>− {currency(discount)}</b></span><span className="commission-total">Comissão prevista<b>{currency(totalCommission)}</b></span>{payment==='Dinheiro'&&<span className="change-total">Troco<b>{currency(changeAmount)}</b></span>}<strong>Total<b>{currency(total)}</b></strong><button type="button" disabled={!cart.length||!canSell||submitting||cashInvalid||discountInvalid} onClick={openReview}>{submitting?'Salvando venda...':canSell?'Enviar para verificação':'Somente visualização'}</button></div></>}</aside></div>{reviewOpen&&<div className="modal-bg"><div className="modal sale-review-modal"><header><span><h2>Enviar para verificação</h2><p>Revise a forma de pagamento e registre uma observação, se necessário.</p></span><button type="button" onClick={()=>setReviewOpen(false)}>×</button></header><form onSubmit={complete}><div className="sale-review-summary"><span>Forma de pagamento<b>{payment}</b></span><span>Total da venda<b>{currency(total)}</b></span>{payment==='Dinheiro'&&<span>Troco<b>{currency(changeAmount)}</b></span>}</div><label>Observação ou erro na venda<textarea name="observacoes" maxLength={5000} placeholder="Opcional: descreva uma observação, divergência ou erro para o administrador analisar."/></label><footer><button type="button" onClick={()=>setReviewOpen(false)} disabled={submitting}>Voltar</button><button className="primary" disabled={submitting}>{submitting?'Enviando...':'Confirmar envio'}</button></footer></form></div></div>}</>
}
function MySales({operator,sales,userId,search,loading,error}:{operator:Operator;sales:SaleRecord[];userId:number;search:string;loading:boolean;error:string}){
  const mine=sales.filter(sale=>sale.sellerId===userId)
  const filtered=mine.filter(sale=>[sale.client,sale.payment,String(sale.id),...sale.items.map(item=>item.name)].join(' ').toLowerCase().includes(search.toLowerCase()))
  const confirmedCommission=(sale:SaleRecord)=>sale.items.filter(item=>item.verificationStatus==='Confirmada').reduce((sum,item)=>sum+item.commissionValue*item.quantity,0)
  const registeredCommission=mine.reduce((sum,sale)=>sum+confirmedCommission(sale),0)
  const pending=mine.filter(sale=>sale.items.some(item=>item.verificationStatus==='Pendente')).length
  const registeredItems=mine.reduce((sum,sale)=>sum+sale.itemCount,0)
  return <><Title title="Minhas vendas" sub="Acompanhe as comissões confirmadas das vendas registradas pelo seu usuário." operator={operator} operatorLabel="Vendedor"/><div className="sales-metrics my-sales-metrics"><Metric icon="▧" c="purple" label="Vendas registradas" value={String(mine.length)} detail="Dados consultados na API"/><Metric icon="▱" c="green" label="Comissão confirmada" value={currency(registeredCommission)} detail="Somente itens aprovados na verificação"/><Metric icon="◷" c="orange" label="Aguardando confirmação" value={String(pending)} detail={registeredItems+' itens registrados'}/></div>{loading?<section className="panel empty-state">Carregando suas vendas...</section>:error?<section className="panel empty-state error-state">{error}</section>:<section className="panel session-sales my-sales-list"><div className="sales-section-head"><span><h2>Comissões das vendas</h2><p>A comissão aparece somente após a confirmação do item.</p></span><b>{filtered.length} {filtered.length===1?'registro':'registros'}</b></div>{filtered.map(sale=><div className="session-sale" key={`${sale.companyId}-${sale.sellerId}-${sale.id}`}><i>{sale.items.some(item=>item.verificationStatus==='Pendente')?'◷':'✓'}</i><span><b>{sale.client}</b><small>Venda #{sale.id} · Empresa #{sale.companyId} · {sale.createdAt.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'})}</small><small>{sale.itemCount} {sale.itemCount===1?'item':'itens'} · {sale.payment} · Produto: {sale.productStatus||'—'} · Serviço: {sale.serviceStatus||'—'}</small></span><strong title="Comissão dos itens confirmados">{currency(confirmedCommission(sale))}</strong></div>)}{filtered.length===0&&<div className="empty-state">{search?'Nenhuma venda encontrada para esta busca.':'Você ainda não registrou nenhuma venda.'}</div>}</section>}</>
}
function PixQrCode({company,total}:{company:Company;total:number}){
  const[image,setImage]=useState(''),[error,setError]=useState(''),[copied,setCopied]=useState(false)
  let payload='',payloadError=''
  try{payload=pixPayload(company,total);payloadError=validatePixPayload(payload)}catch(reason){payloadError=reason instanceof Error?reason.message:'Não foi possível montar o PIX Copia e Cola.'}
  useEffect(()=>{let active=true;if(!payload||payloadError){void Promise.resolve().then(()=>{if(active){setImage('');setError(payloadError)}});return()=>{active=false}}QRCode.toDataURL(payload,{width:260,margin:2,errorCorrectionLevel:'M',color:{dark:'#111111',light:'#FFFFFF'}}).then(value=>{if(active){setImage(value);setError('')}}).catch(()=>{if(active){setImage('');setError('Não foi possível gerar o QR Code Pix.')}});return()=>{active=false}},[payload,payloadError])
  const copy=async()=>{if(!payload||payloadError){setError(payloadError||'Payload PIX inválido.');return}try{await navigator.clipboard.writeText(payload);setCopied(true);window.setTimeout(()=>setCopied(false),1800)}catch{setError('Não foi possível copiar o código Pix.')}}
  return <section className="pix-payment"><div className="pix-heading"><span><small>PAGAMENTO PIX</small><b>{currency(total)}</b></span><em>BR Code validado</em></div>{error?<div className="pix-error"><b>PIX inválido</b><small>{error}</small></div>:image?<div className="pix-content"><img src={image} alt={`QR Code Pix de ${currency(total)}`}/><span><b>Escaneie para pagar</b><small>Chave: {company.chave_pix}</small><button type="button" onClick={()=>void copy()}>{copied?'Código copiado ✓':'Copiar Pix copia e cola'}</button></span></div>:<div className="pix-loading">Validando e gerando QR Code...</div>}<div className="pix-manual-confirm"><b>Confirmação manual</b><small>O código foi montado no padrão BR Code. Depois do pagamento, confirme manualmente o recebimento.</small></div></section>
}
function Reports({sales,users=[],loading,error}:{sales:SaleRecord[];users?:UserAccount[];loading:boolean;error:string}){
  const detailDialog=useRef<HTMLDialogElement>(null)
  const [detail,setDetail]=useState<'revenue'|'result'|'services'|'ticket'>('revenue')
  const openDetail=(type:typeof detail)=>{setDetail(type);detailDialog.current?.showModal()}
  const inputDate=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
  const today=new Date(),weekStartDate=startOfWeek(today)
  const[startDate,setStartDate]=useState(inputDate(weekStartDate)),[endDate,setEndDate]=useState(inputDate(today)),[selectedEmployee,setSelectedEmployee]=useState('Todos')
  const start=startDate?new Date(`${startDate}T00:00:00`):null,end=endDate?new Date(`${endDate}T23:59:59.999`):null
  const storedUsers=(()=>{try{const value=JSON.parse(sessionStorage.getItem('nexelo-company-users')||'[]');return Array.isArray(value)?value as UserAccount[]:[]}catch{return[]}})(),knownUsers=users.length?users:storedUsers
  const employeeOptions=Array.from(new Map([...sales.map(sale=>[String(sale.sellerId),sale.sellerName] as [string,string]),...knownUsers.filter(user=>user.userCode).map(user=>[String(user.userCode),user.name] as [string,string])]).entries())
  const employeeSales=sales.filter(sale=>selectedEmployee==='Todos'||String(sale.sellerId)===selectedEmployee)
  const periodSales=employeeSales.filter(sale=>(!start||sale.createdAt>=start)&&(!end||sale.createdAt<=end))
  const confirmedItems=periodSales.flatMap(sale=>sale.items.filter(item=>item.verificationStatus==='Confirmada').map(item=>({sale,item})))
  const itemRevenue=(item:SaleLine)=>item.price*item.quantity
  const itemCommission=(item:SaleLine)=>(item.commissionValue||0)*item.quantity
  const revenue=confirmedItems.reduce((sum,{item})=>sum+itemRevenue(item),0)
  const commissions=confirmedItems.reduce((sum,{item})=>sum+itemCommission(item),0)
  const netRevenue=Math.round((revenue-commissions)*100)/100
  const confirmedSales=new Set(confirmedItems.map(({sale})=>`${sale.sellerId}-${sale.id}`)).size
  const servicesDone=confirmedItems.filter(({item})=>item.kind==='Serviço').reduce((sum,{item})=>sum+item.quantity,0)
  const ticket=confirmedSales?revenue/confirmedSales:0
  const detailItems=detail==='services'?confirmedItems.filter(({item})=>item.kind==='Serviço'):confirmedItems
  const detailSales=detail==='services'?new Set(detailItems.map(({sale})=>sale.sellerId+'-'+sale.id)).size:confirmedSales
  const remainingShare=revenue?netRevenue/revenue*100:0
  const resultTone=netRevenue<0?'loss':netRevenue>0?'profit':'neutral'
  const resultLabel=confirmedItems.length?(netRevenue<0?'Saldo negativo':netRevenue>0?'Saldo positivo':'Saldo zero'):'Sem vendas confirmadas'
  const rangeStart=start||new Date(Math.min(...employeeSales.map(sale=>sale.createdAt.getTime()),today.getTime())),rangeEnd=end||today
  const dayNumber=(date:Date)=>Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000
  const totalDays=Math.max(1,dayNumber(rangeEnd)-dayNumber(rangeStart)+1),bucketCount=Math.min(6,totalDays)
  const dateLabel=(date:Date)=>date.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})
  const periods=Array.from({length:bucketCount},(_,index)=>{
    const firstOffset=Math.floor(index*totalDays/bucketCount)
    const lastOffset=Math.floor((index+1)*totalDays/bucketCount)-1
    const dateAt=(offset:number)=>new Date(rangeStart.getFullYear(),rangeStart.getMonth(),rangeStart.getDate()+offset)
    const bucketStart=dateAt(firstOffset),bucketEnd=dateAt(lastOffset+1)
    const entries=confirmedItems.filter(({sale})=>sale.createdAt>=bucketStart&&sale.createdAt<bucketEnd)
    const label=firstOffset===lastOffset?dateLabel(bucketStart):dateLabel(bucketStart)+'–'+dateLabel(dateAt(lastOffset))
    return {label,revenue:entries.reduce((sum,{item})=>sum+itemRevenue(item),0),commissions:entries.reduce((sum,{item})=>sum+itemCommission(item),0)}
  })
  const setPreset=(days:number|null)=>{const finish=new Date(),begin=days===null?null:new Date(finish.getFullYear(),finish.getMonth(),finish.getDate()-(days-1));setStartDate(begin?inputDate(begin):'');setEndDate(inputDate(finish))}
  const changeStart=(value:string)=>{setStartDate(value);if(value&&endDate&&value>endDate)setEndDate(value)}
  const periodLabel=start&&end?`${start.toLocaleDateString('pt-BR')} a ${end.toLocaleDateString('pt-BR')}`:'Todo o período disponível'
  return <><Title title="Relatórios" sub="Indicadores calculados com vendas confirmadas retornadas pela API."/><section className="panel report-filters"><label>Funcionário<select value={selectedEmployee} onChange={event=>setSelectedEmployee(event.target.value)}><option value="Todos">Todos os funcionários</option>{employeeOptions.map(([code,name])=><option key={code} value={code}>{name} · Código #{code}</option>)}</select></label><label>Data inicial<input type="date" value={startDate} onChange={event=>changeStart(event.target.value)}/></label><label>Data final<input type="date" value={endDate} min={startDate} onChange={event=>setEndDate(event.target.value)}/></label><div className="report-presets"><button type="button" onClick={()=>setPreset(1)}>Hoje</button><button type="button" onClick={()=>{setStartDate(inputDate(startOfWeek(today)));setEndDate(inputDate(today))}}>Esta semana</button><button type="button" onClick={()=>setPreset(30)}>Últimos 30 dias</button><button type="button" onClick={()=>setPreset(null)}>Todo período</button></div><strong>{periodLabel}</strong></section>{loading?<section className="panel empty-state">Carregando dados reais do relatório...</section>:error?<section className="panel empty-state error-state">{error}</section>:<><section className="report-summary" aria-label="Indicadores do período">
      <Metric icon="▱" c="green" label="Receita confirmada" value={currency(revenue)} detail={`${confirmedSales} ${confirmedSales===1?'venda confirmada':'vendas confirmadas'} no período`} onClick={()=>openDetail('revenue')}/>
      <button type="button" className="report-result" data-tone={resultTone} onClick={()=>openDetail('result')}>
        <div className="report-result-top">
          <div><h2>Resultado após comissões</h2><strong>{currency(netRevenue)}</strong></div>
          <span className="report-result-status">{resultLabel}</span>
        </div>
        <p>Receita menos {currency(commissions)} em comissões.{revenue>0&&<> <b>{remainingShare.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})}% da receita</b></>}</p>
      </button>
      <Metric icon="✂" c="blue" label="Serviços realizados" value={String(servicesDone)} detail="Itens de serviço confirmados" onClick={()=>openDetail('services')}/>
      <Metric icon="♙" c="orange" label="Ticket médio" value={currency(ticket)} detail="Receita média por venda confirmada" onClick={()=>openDetail('ticket')}/>
    </section><ReportChart periods={periods} hasData={confirmedItems.length>0}/></>}
    <dialog ref={detailDialog} className="report-detail-dialog" aria-labelledby="report-detail-title">
      <header>
        <div>
          <h2 id="report-detail-title">{{revenue:'Receita confirmada',result:'Resultado após comissões',services:'Serviços realizados',ticket:'Ticket médio'}[detail]}</h2>
          <p><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>{periodLabel}</p>
          {selectedEmployee!=='Todos'&&<p>{employeeOptions.find(([id])=>id===selectedEmployee)?.[1]}</p>}
        </div>
        <button type="button" onClick={()=>detailDialog.current?.close()} aria-label="Fechar detalhes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      </header>
      <div className="report-detail-body">
        <div className="report-overview" data-tone={detail==='result'?resultTone:'neutral'}>
          <div>
            <span>{{revenue:'Total em vendas',result:'Saldo do período',services:'Quantidade realizada',ticket:'Média por venda'}[detail]}</span>
            <strong>{{revenue:currency(revenue),result:currency(netRevenue),services:servicesDone,ticket:currency(ticket)}[detail]}</strong>
          </div>
          <dl>
            {detail!=='services'&&detail!=='revenue'&&<div><dt>Receita</dt><dd>{currency(revenue)}</dd></div>}
            {detail==='result'?<div><dt>Comissões</dt><dd>{commissions>0?'− ':''}{currency(commissions)}</dd></div>:<>
              <div><dt>Vendas confirmadas</dt><dd>{detailSales}</dd></div>
              {detail==='services'&&<div><dt>Receita de serviços</dt><dd>{currency(detailItems.reduce((sum,{item})=>sum+itemRevenue(item),0))}</dd></div>}
              {detail==='revenue'&&<div><dt>Ticket médio</dt><dd>{currency(ticket)}</dd></div>}
            </>}
          </dl>
        </div>
        {detailItems.length>0?<div className="report-detail-entries">
          <h3>Itens confirmados <span>{detailItems.length}</span></h3>
          {detailItems.map(({sale,item},index)=><div key={sale.id+'-'+index}>
            <span><strong>{item.name}</strong><small>{item.quantity} × {currency(item.price)} · Venda #{sale.id}</small>
            <small>{sale.sellerName} · {sale.createdAt.toLocaleDateString('pt-BR')}</small></span>
            <span><strong>{currency(itemRevenue(item))}</strong>{detail==='result'&&<small>Comissão {currency(itemCommission(item))}</small>}</span>
          </div>)}
        </div>:<div className="report-no-items">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3v17h17M9 15v-4m5 4V5m5 10V9"/></svg>
          <strong>{detail==='services'?'Nenhum serviço confirmado':'Nenhuma venda confirmada'}</strong>
          <p>Altere o período ou o filtro de funcionário para consultar outros registros.</p>
        </div>}
      </div>
    </dialog></>
}
function History({reviewerId,companyId,isAdmin,confirmCredential,companyName,sales,payments,users=[],loading,error,removeSale,reset}:{reviewerId:string;companyId:string;isAdmin:boolean;confirmCredential:(message:string)=>Promise<string|null>;companyName:(companyId:string)=>string;sales:SaleRecord[];payments:ApiPayment[];users?:UserAccount[];loading:boolean;error:string;removeSale?:(sale:SaleRecord)=>void;reset?:()=>void}){
  const openEditDialog=saleItemEditor(isAdmin,reviewerId)
  type HistoryEvent={id:string;type:'Venda'|'Pagamento'|'Pedido App Web';date:Date;title:string;detail:string;status:string;amount:number;sellerId?:number;items?:SaleLine[];payment?:string;paymentRecord?:ApiPayment;change?:number;sale?:SaleRecord}
  const [webOrders,setWebOrders]=useState<Array<{id:string|number;cliente_nome:string;telefone:string;status:string;criado_em:string;total:string|number}>>([]),[webError,setWebError]=useState(''),[webRevision,setWebRevision]=useState(0)
  useEffect(()=>{if(!isAdmin||!companyId)return;let active=true;fetch(`${apiBaseUrl}/app-web/admin/${encodeURIComponent(companyId)}/pedidos`,{credentials:'include'}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.mensagem);if(active){setWebOrders(data.pedidos||[]);setWebError('')}}).catch(error=>{if(active)setWebError(error.message||'Erro ao carregar pedidos.')});return()=>{active=false}},[isAdmin,companyId,webRevision])
  const clearWebHistory=async()=>{try{const message=await clearAppWebHistory(companyId,confirmCredential);if(message){setWebRevision(value=>value+1);setWebError(message)}}catch(error){setWebError(error instanceof Error?error.message:'Erro ao excluir pedidos.')}}
  const inputDate=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
  const now=new Date(),weekStartDate=startOfWeek(now)
  const[startDate,setStartDate]=useState(inputDate(weekStartDate)),[endDate,setEndDate]=useState(inputDate(now)),[type,setType]=useState('Todos'),[status,setStatus]=useState('Todos'),[selectedEmployee,setSelectedEmployee]=useState('Todos'),[query,setQuery]=useState('')
  const storedUsers=(()=>{try{const value=JSON.parse(sessionStorage.getItem('nexelo-company-users')||'[]');return Array.isArray(value)?value as UserAccount[]:[]}catch{return[]}})(),knownUsers=users.length?users:storedUsers
  const employeeOptions=Array.from(new Map([...sales.map(sale=>[String(sale.sellerId),sale.sellerName] as [string,string]),...knownUsers.filter(user=>user.userCode).map(user=>[String(user.userCode),user.name] as [string,string])]).entries())
  const saleEvents:HistoryEvent[]=sales.map(sale=>{const itemStatuses=sale.items.map(item=>item.verificationStatus),saleStatus=itemStatuses.length&&itemStatuses.every(value=>value==='Confirmada')?'Confirmada':itemStatuses.length&&itemStatuses.every(value=>value==='Recusada')?'Recusada':itemStatuses.some(value=>value!=='Pendente')?'Parcial':'Pendente',commissionDue=sale.items.filter(item=>item.verificationStatus==='Confirmada').reduce((sum,item)=>sum+item.commissionValue*item.quantity,0);return {id:`venda-${sale.sellerId}-${sale.id}`,type:'Venda',date:sale.createdAt,title:`Venda #${sale.id}`,detail:`${sale.client} · Empresa: ${companyName(sale.companyId)} · Responsável: ${sale.sellerName} · ${sale.itemCount} ${sale.itemCount===1?'item':'itens'} · Comissão a pagar: ${currency(commissionDue)}`,status:saleStatus,amount:sale.total,sellerId:sale.sellerId,items:sale.items,payment:sale.payment,change:sale.change,sale}})
  const paymentEvents:HistoryEvent[]=payments.map(payment=>{const normalizedStatus=payment.status.toUpperCase();return {id:`pagamento-${payment.id}`,type:'Pagamento',date:new Date(payment.pago_em||payment.criado_em),title:`Pagamento #${payment.id}`,detail:[payment.nome_funcionario||payment.nome||`Usuário #${payment.recebido_por}`,payment.forma_pagamento,payment.venda_id?`Venda #${payment.venda_id}`:null].filter(Boolean).join(' · '),status:['PAGO','CONFIRMADO'].includes(normalizedStatus)?'Pago':normalizedStatus==='CANCELADO'?'Cancelado':normalizedStatus==='ESTORNADO'?'Estornado':'Pendente',amount:Number(payment.valor)||0,paymentRecord:payment}})
  const webStatus:Record<string,string>={PENDENTE:'Pendente',APROVADO:'Aprovado',RECUSADO:'Recusado',PREPARO:'Em preparo',PRONTO:'Pronto',SAIU_ENTREGA:'Saiu para entrega',ENTREGUE:'Entregue',CANCELADO:'Cancelado'}
  const webEvents:HistoryEvent[]=webOrders.map(order=>({id:'pedido-web-'+order.id,type:'Pedido App Web',date:new Date(order.criado_em),title:'Pedido #'+order.id,detail:order.cliente_nome+' · '+order.telefone+' · '+companyName(companyId),status:webStatus[order.status]||order.status,amount:Number(order.total)||0}))
  const events=[...saleEvents,...paymentEvents,...webEvents].filter(event=>!Number.isNaN(event.date.getTime())).sort((a,b)=>b.date.getTime()-a.date.getTime())
  useEffect(()=>{document.querySelectorAll<HTMLElement>('.history-event p').forEach(element=>{if(element.textContent?.includes('Comissão a pagar:'))element.classList.add('history-commission-due')})},[events.length,startDate,endDate,type,status,selectedEmployee,query])
  const start=startDate?new Date(`${startDate}T00:00:00`):null,end=endDate?new Date(`${endDate}T23:59:59.999`):null
  const filtered=events.filter(event=>(!start||event.date>=start)&&(!end||event.date<=end)&&(type==='Todos'||event.type===type)&&(status==='Todos'||event.status===status)&&(selectedEmployee==='Todos'||(event.type==='Venda'&&String(event.sellerId)===selectedEmployee))&&(event.title+' '+event.detail+' '+event.status).toLowerCase().includes(query.toLowerCase()))
  const deleteHistoryItem=async(sale:SaleRecord,item:SaleLine)=>{if(!item.apiId||!window.confirm(`Excluir somente “${item.name}” desta venda?`))return;const codEmp=sale.companyId;if(!codEmp)return;const response=await fetch(`${apiBaseUrl}/vendas/${encodeURIComponent(sale.id)}/itens/${encodeURIComponent(item.apiId)}?cod_emp=${encodeURIComponent(codEmp)}&cod_usu=${encodeURIComponent(String(sale.sellerId))}`,{method:'DELETE',credentials:'include'});if(response.ok)window.location.reload()}
  useEffect(()=>{document.querySelectorAll<HTMLElement>('.history-event').forEach((article,index)=>{const event=filtered[index];if(!event?.paymentRecord||article.querySelector('.history-payment-receipt'))return;const button=document.createElement('button');button.type='button';button.className='payment-receipt history-payment-receipt';button.textContent='⇩ Comprovante';button.onclick=()=>void downloadPaymentReceipt(event.paymentRecord as ApiPayment);article.querySelector(':scope>div')?.append(button)})},[filtered])
  const statuses=Array.from(new Set(events.map(event=>event.status))).sort(),saleCount=filtered.filter(event=>event.type==='Venda').length,paymentCount=filtered.filter(event=>event.type==='Pagamento').length,total=filtered.reduce((sum,event)=>sum+event.amount,0)
  return <><Title title="Histórico" sub="Consulte vendas e pagamentos reais em qualquer período."
    extraAction={(type==='Pedido App Web'?isAdmin:Boolean(reset))&&<ResetSalesButton action={type==='Pedido App Web'?()=>void clearWebHistory():()=>reset?.()} label={type==='Pedido App Web'?'Apagar todos os pedidos do App Web desta empresa':undefined}/>}/><section className="panel history-filters"><label>Data inicial<input type="date" value={startDate} onChange={event=>setStartDate(event.target.value)}/></label><label>Data final<input type="date" value={endDate} min={startDate} onChange={event=>setEndDate(event.target.value)}/></label><label>Tipo<select value={type} onChange={event=>setType(event.target.value)}><option>Todos</option><option>Venda</option><option>Pagamento</option>{isAdmin&&<option>Pedido App Web</option>}</select></label><label>Situação<select value={status} onChange={event=>setStatus(event.target.value)}><option>Todos</option>{statuses.map(option=><option key={option}>{option}</option>)}</select></label><label>Funcionário<select value={selectedEmployee} onChange={event=>setSelectedEmployee(event.target.value)}><option value="Todos">Todos os funcionários</option>{employeeOptions.map(([code,name])=><option key={code} value={code}>{name} · Código #{code}</option>)}</select></label><label className="history-search">Buscar<input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Cliente, responsável, venda..."/></label></section>{webError&&<p className="history-web-message" role="status">{webError}</p>}<div className="history-metrics"><Metric icon="▧" c="green" label="Vendas no período" value={String(saleCount)} detail="Registros encontrados"/><Metric icon="▭" c="blue" label="Pagamentos no período" value={String(paymentCount)} detail="Movimentações encontradas"/><Metric icon="▱" c="orange" label="Valor dos eventos" value={currency(total)} detail="Vendas e pagamentos exibidos"/></div>{loading?<section className="panel empty-state">Carregando histórico...</section>:error?<section className="panel empty-state error-state">{error}</section>:<section className="panel history-timeline">{filtered.map(event=><article key={event.id} className="history-event"><time dateTime={event.date.toISOString()}><b>{event.date.toLocaleDateString('pt-BR',{day:'2-digit',month:'short'})}</b><small>{event.date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</small></time><i className={event.type.toLowerCase()}>{event.type==='Venda'?'▧':'▭'}</i><div><span><small>{event.type.toUpperCase()}</small><h3>{event.title}</h3><p>{event.detail}</p>{event.type==='Venda'&&<p className="history-change"><b>Pagamento: {event.payment||'Não informado'}</b><span>Troco: {currency(event.change||0)}</span></p>}</span>{event.items&&<details><summary>Ver itens da venda</summary><div>{event.items.map(item=><p key={item.key}><b>{item.name}</b><span>{item.quantity} × {currency(item.price)}{item.kind==='Produto'?` · Baixa no estoque: −${item.quantity}`:''} · {item.verificationStatus}</span>
  {event.sale&&item.apiId&&<span className="history-icons">
    {isAdmin&&item.verificationStatus==='Pendente'&&<button type="button" title="Editar item" aria-label={'Editar '+item.name} onClick={()=>openEditDialog(event.sale!,item)}><ActionIcon action="Editar"/></button>}
    {removeSale&&<button type="button" className="danger-icon" title="Excluir item" aria-label={'Excluir '+item.name} onClick={()=>void deleteHistoryItem(event.sale!,item)}><ActionIcon action="Excluir"/></button>}
  </span>}</p>)}</div></details>}
  {event.sale&&<div className="history-icons">
    {isAdmin&&event.sale.items.some(i=>i.apiId&&i.verificationStatus==='Pendente')&&<button type="button" title="Editar itens da venda" aria-label="Editar itens da venda" onClick={e=>{
      const pending=event.sale!.items.filter(i=>i.apiId&&i.verificationStatus==='Pendente')
      if(pending.length===1)return openEditDialog(event.sale!,pending[0])
      const details=e.currentTarget.closest('article')?.querySelector('details')
      if(details){details.open=true;details.querySelector('button')?.focus()}
    }}><ActionIcon action="Editar"/></button>}
    {removeSale&&<button type="button" className="danger-icon" title="Excluir venda" aria-label="Excluir venda" onClick={()=>removeSale(event.sale!)}><ActionIcon action="Excluir"/></button>}
    <button type="button" className="download-icon" title="Baixar comprovante" aria-label="Baixar comprovante" onClick={()=>void shareSaleReceipt(event.sale!,companyName(event.sale!.companyId),false)}><ActionIcon action="Baixar"/></button>
  </div>}</div><em className={'history-status '+event.status.toLowerCase()}>{event.status}</em><strong>{currency(event.amount)}</strong></article>)}{filtered.length===0&&<div className="empty-state">Nenhuma venda encontrada para o funcionário e filtros selecionados.</div>}</section>}</>
}
function EmployeeModal({employee,roles,profiles,close,save}:{employee:ApiEmployee|null;roles:ApiRole[];profiles:ApiProfile[];close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  const[availableUsers,setAvailableUsers]=useState<ApiUser[]>(()=>{try{const saved=JSON.parse(sessionStorage.getItem('nexelo-company-users')||'[]');return Array.isArray(saved)?saved:[]}catch{return[]}})
  useEffect(()=>{const codEmp=sessionStorage.getItem('nexelo-active-company');if(!codEmp)return;let active=true;fetch(`${apiBaseUrl}/usuarios?cod_emp=${encodeURIComponent(codEmp)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {usuarios?:ApiUser[]};return response.ok&&Array.isArray(result.usuarios)?result.usuarios:[]}).then(users=>{if(active&&users.length)setAvailableUsers(users)}).catch(()=>{});return()=>{active=false}},[])
  useEffect(()=>{const grid=document.querySelector<HTMLElement>('.employee-modal .form-grid'),anchor=[...grid?.querySelectorAll('label')||[]].find(label=>label.textContent?.startsWith('Cargo'));if(!grid||!anchor||grid.querySelector('[name="cod_usu"]'))return;const label=document.createElement('label'),select=document.createElement('select'),help=document.createElement('small');label.append('Usuário vinculado');select.name='cod_usu';select.innerHTML='<option value="">Sem usuário vinculado</option>';availableUsers.forEach(user=>{const code=String(user.cod_usu??user.codigo??user.id),option=document.createElement('option');option.value=code;option.textContent=`${user.nome} · ${user.email} · Código #${code}`;option.selected=String(employee?.cod_usu??'')===code;select.append(option)});help.className='field-help';help.textContent='O usuário será vinculado a este funcionário.';label.append(select,help);grid.insertBefore(label,anchor)},[availableUsers,employee?.cod_usu])
  useEffect(()=>{const select=document.querySelector<HTMLSelectElement>('.employee-modal select[name="cod_usu"]');if(!select)return;const fill=()=>{const user=availableUsers.find(item=>String(item.cod_usu??item.codigo??item.id)===select.value);if(!user)return;const name=document.querySelector<HTMLInputElement>('.employee-modal input[name="nome"]'),email=document.querySelector<HTMLInputElement>('.employee-modal input[name="email"]');if(name&&!name.value)name.value=user.nome||'';if(email&&!email.value)email.value=user.email||''};select.addEventListener('change',fill);return()=>select.removeEventListener('change',fill)},[availableUsers])
  return <div className="modal-bg"><div className="modal employee-modal"><header><span><h2>{employee?'Editar funcionário':'Novo funcionário'}</h2><p>{employee?'Atualize os dados profissionais e pessoais.':'Cadastre um novo funcionário no sistema.'}</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="form-grid">{employee?.id!=null&&<label>ID<input value={String(employee.id)} readOnly/></label>}<label>Nome<input name="nome" required maxLength={150} defaultValue={employee?.nome||''} placeholder="Nome completo"/></label><label>CPF<input name="cpf" maxLength={14} defaultValue={employee?.cpf||''} placeholder="000.000.000-00"/></label><label>E-mail<input name="email" type="email" maxLength={150} defaultValue={employee?.email||''} placeholder="funcionario@empresa.com.br"/></label><label>Telefone<input name="telefone" maxLength={20} defaultValue={employee?.telefone||''} placeholder="(85) 99999-9999"/></label><label>Cargo<select name="cargo_id" defaultValue={employee?.cargo_id??''}><option value="">Sem cargo definido</option>{roles.filter(role=>role.id!=null&&(role.ativo!==false||String(role.id)===String(employee?.cargo_id??''))).map(role=><option key={String(role.id)} value={String(role.id)}>{role.nome}{role.cod_cargo?` · ${role.cod_cargo}`:''}</option>)}</select>{!roles.length&&<small className="field-help">Nenhum cargo cadastrado nesta empresa.</small>}</label><label>Função<select name="cod_perfil" defaultValue={employee?.cod_perfil??''}><option value="">Sem função definida</option>{profiles.filter(profile=>profile.ativo!==false||String(profile.id)===String(employee?.cod_perfil??'')).map(profile=><option key={String(profile.id)} value={String(profile.id)}>{profile.nome}{profile.cod_fun?` · ${profile.cod_fun}`:''}</option>)}</select>{!profiles.length&&<small className="field-help">Nenhuma função cadastrada nesta empresa.</small>}</label><label>Data de nascimento<input name="data_nascimento" type="date" defaultValue={employee?.data_nascimento?.slice(0,10)||''}/></label><label>Data de admissão<input name="data_admissao" type="date" defaultValue={employee?.data_admissao?.slice(0,10)||''}/></label><label>Salário<input name="salario" type="number" min="0" step="0.01" defaultValue={employee?.salario??''} placeholder="0,00"/></label><label>Situação<select name="ativo" defaultValue={String(employee?.ativo??true)}><option value="true">Ativo</option><option value="false">Inativo</option></select></label><label className="span-2">Endereço<textarea name="endereco" defaultValue={employee?.endereco||''} placeholder="Endereço completo"/></label></div><footer><button type="button" onClick={close}>Cancelar</button><button className="primary">{employee?'Salvar alterações':'Criar funcionário'}</button></footer></form></div></div>
}
function RoleModal({role,close,save}:{role:ApiRole|null;close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  return <div className="modal-bg"><div className="modal role-modal"><header><span><h2>{role?'Editar cargo':'Novo cargo'}</h2><p>{role?'Atualize os dados do cargo.':'Cadastre uma função para vincular aos funcionários.'}</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="form-grid">{role?.id!==undefined&&<label>ID<input value={String(role.id)} readOnly/></label>}<label>Código do cargo<input name="cod_cargo" maxLength={20} defaultValue={role?.cod_cargo||''} placeholder="BARB"/></label><label>Nome<input name="nome" required maxLength={100} defaultValue={role?.nome||''} placeholder="Barbeiro"/></label><label>Salário base<input name="salario_base" type="number" min="0" step="0.01" defaultValue={role?.salario_base??'0'} placeholder="0,00"/></label><label>Situação<select name="ativo" defaultValue={String(role?.ativo??true)}><option value="true">Ativo</option><option value="false">Inativo</option></select></label><label className="span-2">Descrição<textarea name="descricao" defaultValue={role?.descricao||''} placeholder="Responsabilidades e informações sobre o cargo"/></label></div><footer><button type="button" onClick={close}>Cancelar</button><button className="primary">{role?'Salvar alterações':'Criar cargo'}</button></footer></form></div></div>
}
function FunctionModal({profile,close,save}:{profile:ApiProfile|null;close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  return <div className="modal-bg"><div className="modal role-modal"><header><span><h2>{profile?'Editar função':'Nova função'}</h2><p>{profile?'Atualize os dados e a situação desta função.':'Cadastre uma função para vincular aos usuários e funcionários.'}</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="form-grid">{profile?.id!==undefined&&<label>ID<input value={String(profile.id)} readOnly/></label>}<label>Código da função<input name="cod_fun" maxLength={100} defaultValue={profile?.cod_fun||''} placeholder="Ex.: ADMIN"/></label><label>Nome<input name="nome" required maxLength={150} defaultValue={profile?.nome||''} placeholder="Ex.: Administrador"/></label><label>Situação<select name="ativo" defaultValue={String(profile?.ativo??true)}><option value="true">Ativa</option><option value="false">Inativa</option></select></label><label className="span-2">Descrição<textarea name="descricao" maxLength={2000} defaultValue={profile?.descricao||''} placeholder="Informe as responsabilidades e o nível de acesso desta função"/></label></div><footer><button type="button" onClick={close}>Cancelar</button><button className="primary">{profile?'Salvar alterações':'Criar função'}</button></footer></form></div></div>
}
function FinancialMovementModal({movement,cashboxes,sales,close,save}:{movement:ApiFinancialMovement|null;cashboxes:ApiCashbox[];sales:SaleRecord[];close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  useEffect(()=>{const field=document.querySelector<HTMLInputElement>('.finance-modal input[name="vencimento"]'),label=field?.closest('label');if(label&&field){for(const node of [...label.childNodes])if(node.nodeType===Node.TEXT_NODE&&node.textContent?.includes('Vencimento'))node.textContent='Data da movimentação';if(!movement&&!field.value){const today=new Date();field.value=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`}}},[movement])
  return <div className="modal-bg"><div className="modal finance-modal"><header><span><h2>{movement?'Editar movimentação':'Nova movimentação'}</h2><p>Registre uma entrada ou saída no controle financeiro.</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="form-grid"><label>Tipo<select name="tipo" defaultValue={movement?.tipo||'SAIDA'}><option value="ENTRADA">Entrada</option><option value="SAIDA">Saída</option></select></label><label>Situação<select name="status" defaultValue={movement?.status||'PAGO'}><option value="PAGO">Pago</option><option value="PENDENTE">Pendente</option><option value="CANCELADO">Cancelado</option></select></label><label className="span-2">Descrição<input name="descricao" required maxLength={200} defaultValue={movement?.descricao||''} placeholder="Ex.: Compra de materiais"/></label><label>Categoria<input name="categoria" maxLength={50} defaultValue={movement?.categoria||''} placeholder="Venda, fornecedor, despesa..."/></label><label>Valor<input name="valor" type="number" required min="0.01" step="0.01" defaultValue={movement?.valor??''} placeholder="0,00"/></label><label>Forma de pagamento<select name="forma_pagamento" defaultValue={movement?.forma_pagamento||'PIX'}><option value="PIX">Pix</option><option value="DINHEIRO">Dinheiro</option><option value="CARTAO_CREDITO">Cartão de crédito</option><option value="CARTAO_DEBITO">Cartão de débito</option><option value="BOLETO">Boleto</option><option value="TRANSFERENCIA">Transferência</option><option value="OUTRO">Outro</option></select></label><label>Vencimento<input name="vencimento" type="date" defaultValue={movement?.vencimento?.slice(0,10)||''}/></label><label>Caixa<select name="caixa_id" defaultValue={movement?.caixa_id==null?'':String(movement.caixa_id)}><option value="">Sem vínculo com caixa</option>{cashboxes.map(cashbox=><option key={String(cashbox.id)} value={String(cashbox.id)}>{cashbox.nome} · {cashbox.status==='ABERTO'?'Aberto':'Fechado'}</option>)}</select></label><label>Venda vinculada<select name="venda_id" defaultValue={movement?.venda_id==null?'':String(movement.venda_id)}><option value="">Sem venda vinculada</option>{sales.filter(sale=>sale.databaseId).map(sale=><option key={`${sale.sellerId}-${sale.id}`} value={sale.databaseId}>{`Venda #${sale.id} · ${currency(sale.total)}`}</option>)}</select></label><label className="span-2">Observações<textarea name="observacoes" defaultValue={movement?.observacoes||''} placeholder="Informações adicionais"/></label></div><footer><button type="button" onClick={close}>Cancelar</button><button className="primary">{movement?'Salvar alterações':'Registrar movimentação'}</button></footer></form></div></div>
}
function PaymentsPage({employees,payments,sales,search,loading,error,add,clear}:{clear?:()=>void;employees:PaymentEmployee[];payments:ApiPayment[];sales:SaleRecord[];search:string;loading:boolean;error:string;add?:()=>void}){
  const paid=(payment:ApiPayment)=>['PAGO','CONFIRMADO'].includes(payment.status.toUpperCase())
  const rows=employees.filter(employee=>employee.ativo!==false).map(employee=>{
    const employeeSales=sales.filter(sale=>String(sale.sellerId)===String(employee.cod_usu))
    const due=employeeSales.reduce((saleSum,sale)=>saleSum+sale.items.filter(item=>item.verificationStatus==='Confirmada').reduce((itemSum,item)=>itemSum+item.commissionValue*item.quantity,0),0)
    const employeePayments=payments.filter(payment=>String(payment.recebido_por)===String(employee.usuario_id))
    const paidValue=employeePayments.filter(paid).reduce((sum,payment)=>sum+(Number(payment.valor)||0),0)
    return {...employee,due:Number(employee.total_comissoes??due),paidValue,balance:Number(employee.saldo_disponivel??Math.max(0,due-paidValue)),payments:employeePayments}
  })
  useEffect(()=>{document.querySelectorAll<HTMLElement>('.employee-payment-row').forEach(row=>{const code=row.querySelector('small')?.textContent?.match(/Código #(\d+)/)?.[1],salesByUser=sales.filter(sale=>String(sale.sellerId)===String(code));const target=row.querySelector('span>b');if(!target||!code||target.querySelector('.payment-sales-count'))return;const detail=document.createElement('small');detail.className='payment-sales-count';detail.textContent=`${salesByUser.length} vendas registradas · ${currency(salesByUser.reduce((sum,sale)=>sum+sale.total-sale.discount,0))}`;target.append(detail)})},[sales,rows.length])
  const normalizedSearch=search.trim().toLocaleLowerCase('pt-BR')
  const visibleRows=rows.filter(row=>!normalizedSearch||[row.nome,row.email,row.nome_perfil,row.cod_usu].some(value=>String(value||'').toLocaleLowerCase('pt-BR').includes(normalizedSearch)))
  const totalDue=rows.reduce((sum,row)=>sum+row.due,0),totalPaid=rows.reduce((sum,row)=>sum+row.paidValue,0),totalBalance=rows.reduce((sum,row)=>sum+row.balance,0)
  useEffect(()=>{document.querySelectorAll<HTMLElement>('.payment-history .row').forEach((row,index)=>{const payment=payments[index];if(!payment||row.querySelector('.payment-receipt'))return;const button=document.createElement('button');button.type='button';button.className='payment-receipt';button.textContent='⇩ Comprovante';button.onclick=()=>void downloadPaymentReceipt(payment);row.append(button)})},[payments])
  return <><Title title="Pagamentos" sub="Acompanhe as comissões devidas e os pagamentos realizados para cada funcionário." add={add} addLabel="Registrar pagamento" extraAction={clear&&<button type="button" className="heading-button heading-danger" aria-label="Apagar todos os pagamentos desta empresa" title="Apagar todos os pagamentos desta empresa" onClick={clear}><ActionIcon action="Excluir"/></button>}/><div className="payments-summary"><Metric icon="⌛" c="orange" label="Total devido" value={currency(totalDue)} detail="Comissões de vendas confirmadas"/><Metric icon="✓" c="green" label="Total pago" value={currency(totalPaid)} detail="Pagamentos confirmados"/><Metric icon="▱" c="blue" label="Restante" value={currency(totalBalance)} detail="Valor ainda pendente"/></div>{error&&<section className="panel empty-state error-state">{error}</section>}<section className="panel employee-payment-summary"><div className="sales-section-head"><span><h2>Valores por funcionário</h2><p>Comissão confirmada menos os pagamentos já realizados.</p></span><b>{visibleRows.length} {visibleRows.length===1?'funcionário':'funcionários'}</b></div><div className="employee-payment-head"><span>FUNCIONÁRIO</span><span>DEVIDO</span><span>PAGO</span><span>RESTANTE</span></div>{loading?<div className="empty-state">Carregando pagamentos...</div>:visibleRows.map(row=><article className="employee-payment-row" key={String(row.usuario_id)}><span><i>{initials(row.nome)}</i><b>{row.nome}<small>Código #{row.cod_usu} · {row.nome_perfil||'Sem função'}</small></b></span><strong>{currency(row.due)}</strong><strong className="paid">{currency(row.paidValue)}<small>{row.payments.filter(paid).length} realizados</small></strong><strong className={row.balance>0?'pending':'settled'}>{currency(row.balance)}</strong></article>)}{!loading&&!visibleRows.length&&<div className="empty-state">Nenhum funcionário encontrado.</div>}</section><section className="panel payment-history"><div className="sales-section-head"><span><h2>Pagamentos realizados</h2><p>Histórico dos valores enviados aos funcionários.</p></span><b>{payments.length}</b></div>{payments.length?payments.map((payment,index)=><Row key={String(payment.id)} i={index} x={paymentItem(payment,index)}/>):<div className="empty-state">Nenhum pagamento registrado.</div>}</section></>
}
function PaymentModal({employees,close,save}:{employees:PaymentEmployee[];close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  const[selectedUser,setSelectedUser]=useState('')
  const selected=employees.find(employee=>String(employee.usuario_id)===selectedUser)
  const available=Number(selected?.saldo_disponivel||0)
  return <div className="modal-bg"><div className="modal payment-modal"><header><span><h2>Novo pagamento</h2><p>Informe o valor a pagar e desconte-o do saldo disponível do usuário.</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="form-grid"><label>Usuário / funcionário<select name="usuario_id" required value={selectedUser} onChange={event=>setSelectedUser(event.target.value)} disabled={!employees.length}><option value="" disabled>{employees.length?'Selecione o usuário':'Nenhum usuário disponível'}</option>{employees.filter(employee=>employee.ativo!==false).map(employee=><option key={String(employee.usuario_id)} value={String(employee.usuario_id)}>{employee.nome} · Saldo {currency(employee.saldo_disponivel||0)}</option>)}</select></label>{selected&&<div className="payment-balance-preview"><small>SALDO DISPONÍVEL</small><strong>{currency(available)}</strong><span>O pagamento será descontado deste saldo.</span></div>}<label>Forma de pagamento<select name="forma_pagamento" required defaultValue="PIX"><option value="PIX">Pix</option><option value="DINHEIRO">Dinheiro</option><option value="CARTAO_DEBITO">Cartão de débito</option><option value="CARTAO_CREDITO">Cartão de crédito</option><option value="OUTRO">Outro</option></select></label><label>Valor<input name="valor" type="number" min="0.01" step="0.01" required placeholder="0,00"/><small className="field-help">O valor será abatido do saldo disponível do usuário.</small></label><label>Situação<select name="status" defaultValue="CONFIRMADO"><option value="CONFIRMADO">Pago / confirmado</option><option value="PENDENTE">Pendente</option></select></label><label>Referência externa<input name="referencia_externa" maxLength={120} placeholder="Código da transação"/></label><label className="span-2">Observações<textarea name="observacoes" placeholder="Informações adicionais sobre o pagamento"/></label></div>{!employees.length&&<div className="login-error">Nenhum usuário com saldo ou vendas disponível para pagamento.</div>}<footer><button type="button" onClick={close}>Cancelar</button><button className="primary" disabled={!employees.length}>Registrar pagamento</button></footer></form></div></div>
}
function CommissionRequestModal({balance,canAssignUser,close,save}:{balance:CommissionBalance|null;canAssignUser:boolean;close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  const[targetUserCode,setTargetUserCode]=useState(''),[targetBalance,setTargetBalance]=useState<CommissionBalance|null>(null),[targetBalanceLoading,setTargetBalanceLoading]=useState(false),[availableUsers,setAvailableUsers]=useState<ApiUser[]>([])
  useEffect(()=>{if(!canAssignUser){setAvailableUsers([]);setTargetUserCode('');return}const codEmp=sessionStorage.getItem('nexelo-active-company');if(!codEmp)return;let active=true;fetch(`${apiBaseUrl}/usuarios?cod_emp=${encodeURIComponent(codEmp)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {usuarios?:ApiUser[]};return response.ok&&Array.isArray(result.usuarios)?result.usuarios:[]}).then(users=>{if(active)setAvailableUsers(users)}).catch(()=>{if(active)setAvailableUsers([])});return()=>{active=false}},[canAssignUser])
  useEffect(()=>{const codUsu=targetUserCode.trim(),codEmp=sessionStorage.getItem('nexelo-active-company');if(!codUsu||!codEmp){setTargetBalance(null);return}let active=true;setTargetBalanceLoading(true);fetch(`${apiBaseUrl}/solicitacoes-comissao?cod_emp=${encodeURIComponent(codEmp)}&saldo_cod_usu=${encodeURIComponent(codUsu)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {saldo?:CommissionBalance;mensagem?:string};if(!response.ok)throw new Error(result.mensagem||'Não foi possível consultar o saldo');return result.saldo||null}).then(value=>{if(active)setTargetBalance(value)}).catch(()=>{if(active)setTargetBalance(null)}).finally(()=>{if(active)setTargetBalanceLoading(false)});return()=>{active=false}},[targetUserCode])
  const selectedBalance=targetUserCode.trim()?targetBalance:balance,available=Number(selectedBalance?.saldo_disponivel||0)
  useEffect(()=>{const modal=document.querySelector<HTMLElement>('.commission-request-modal'),input=modal?.querySelector<HTMLInputElement>('input[name="valor"]'),help=input?.parentElement?.querySelector<HTMLElement>('.field-help');if(input){input.removeAttribute('max');input.disabled=targetBalanceLoading}if(help)help.textContent='Você pode solicitar qualquer valor. Se ultrapassar o saldo, a comissão ficará negativa e será compensada pelas próximas vendas aprovadas.'},[available,targetBalanceLoading,targetUserCode])
  return <div className="modal-bg"><div className="modal commission-request-modal"><header><span><h2>Solicitar saque</h2><p>Informe quanto deseja receber do saldo já confirmado.</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="commission-balance-preview"><small>{targetUserCode.trim()?'SALDO DO USUÁRIO VINCULADO':'SALDO DISPONÍVEL'}</small><strong>{targetBalanceLoading?'Consultando...':currency(available)}</strong><span>Total confirmado: {currency(selectedBalance?.total_comissoes||0)} · Já aprovado: {currency(selectedBalance?.total_aprovado||0)}</span></div>{canAssignUser&&<label>Usuário vinculado ao saque<select name="cod_usu" value={targetUserCode} onChange={event=>setTargetUserCode(event.target.value)}><option value="">Meu próprio usuário</option>{availableUsers.map(user=>{const code=user.cod_usu??user.codigo??user.id;return <option key={String(user.id)} value={String(code)}>{user.nome} · Código #{code}</option>})}</select><small className="field-help">Administrador: vincule o saque a outro usuário quando necessário.</small></label>}<label>Valor do saque<input name="valor" type="number" inputMode="decimal" required min="0.01" step="0.01" placeholder="0,00" disabled={targetBalanceLoading}/><small className="field-help">Você pode solicitar qualquer valor. Se ultrapassar o saldo, a comissão ficará negativa e será compensada pelas próximas vendas aprovadas.</small></label><label>Forma de recebimento<select name="forma_pagamento" defaultValue="PIX"><option value="PIX">Pix</option><option value="DINHEIRO">Dinheiro</option><option value="TRANSFERENCIA">Transferência</option><option value="OUTRO">Outro</option></select></label><footer><button type="button" onClick={close}>Cancelar</button><button className="primary" disabled={targetBalanceLoading}>Enviar solicitação</button></footer></form></div></div>
}
function CommissionBalanceAdjustmentModal({users,balance,close,save}:{users:UserAccount[];balance:CommissionBalance|null;close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  const ownCode=sessionStorage.getItem('nexelo-user-code')||'',[targetUserCode,setTargetUserCode]=useState(ownCode),[targetBalance,setTargetBalance]=useState<CommissionBalance|null>(null),[loading,setLoading]=useState(false)
  const selectableUsers=users.filter((user,index,all)=>user.userCode&&all.findIndex(candidate=>String(candidate.userCode)===String(user.userCode))===index)
  useEffect(()=>{const codEmp=sessionStorage.getItem('nexelo-active-company');if(!codEmp||!targetUserCode){setTargetBalance(null);return}let active=true;setLoading(true);fetch(`${apiBaseUrl}/solicitacoes-comissao?cod_emp=${encodeURIComponent(codEmp)}&saldo_cod_usu=${encodeURIComponent(targetUserCode)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {saldo?:CommissionBalance;mensagem?:string};if(!response.ok)throw new Error(result.mensagem||'Não foi possível consultar o saldo');return result.saldo||null}).then(result=>{if(active)setTargetBalance(result)}).catch(()=>{if(active)setTargetBalance(null)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[targetUserCode])
  const selectedBalance=targetUserCode===ownCode?targetBalance||balance:targetBalance,available=Number(selectedBalance?.saldo_disponivel||0)
  return <div className="modal-bg"><div className="modal commission-request-modal commission-adjustment-modal"><header><span><h2>Ajustar saldo disponível</h2><p>Crédito adiciona saldo; débito reduz o saldo do usuário selecionado.</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="commission-balance-preview"><small>SALDO ATUAL</small><strong>{loading?'Consultando...':currency(available)}</strong><span>Total confirmado: {currency(selectedBalance?.total_comissoes||0)} · Já aprovado: {currency(selectedBalance?.total_aprovado||0)}</span></div><label>Usuário<select name="cod_usu" value={targetUserCode} onChange={event=>setTargetUserCode(event.target.value)} required><option value="" disabled>Selecione o usuário</option>{selectableUsers.map(user=><option key={String(user.id)} value={String(user.userCode)}>{user.name} · Código #{user.userCode}</option>)}</select></label><label>Tipo de ajuste<select name="tipo" defaultValue="CREDITO"><option value="CREDITO">Adicionar saldo (crédito)</option><option value="DEBITO">Retirar saldo (débito)</option></select></label><label>Valor<input name="valor" type="number" inputMode="decimal" required min="0.01" step="0.01" placeholder="0,00" disabled={loading}/><small className="field-help">O ajuste é aplicado imediatamente e fica registrado na movimentação de saques.</small></label><footer><button type="button" onClick={close}>Cancelar</button><button className="primary" disabled={loading}>Salvar ajuste</button></footer></form></div></div>
}
function ServiceModal({service,companies=[],currentCompanyId,canManageWeb,close,save}:{service:ApiService|null;companies?:ApiCompanyAccess[];currentCompanyId?:string|null;canManageWeb:boolean;close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  const[categories,setCategories]=useState<ApiCategory[]>([])
  const [webState,setWebState]=useState<{loading:boolean;enabled:boolean;error:string}>({loading:true,enabled:false,error:''})
  useEffect(()=>{if(!canManageWeb||service?.id==null||!currentCompanyId)return;let active=true;setWebState({loading:true,enabled:false,error:''});fetch(`${apiBaseUrl}/app-web/admin/${encodeURIComponent(currentCompanyId)}`,{credentials:'include',cache:'no-store'}).then(async response=>{const result=await response.json() as {config?:{servicos?:Array<string|number>}|null;mensagem?:string};if(!response.ok)throw new Error(result.mensagem||'Não foi possível consultar o App Web.');return Boolean(result.config?.servicos?.some(id=>String(id)===String(service.id)))}).then(enabled=>{if(active)setWebState({loading:false,enabled,error:''})}).catch(error=>{if(active)setWebState({loading:false,enabled:false,error:error instanceof Error?error.message:'Não foi possível consultar o App Web.'})});return()=>{active=false}},[canManageWeb,currentCompanyId,service?.id])
  useEffect(()=>{const codEmp=currentCompanyId;if(!codEmp)return;let active=true;fetch(`${apiBaseUrl}/categorias?cod_emp=${encodeURIComponent(codEmp)}`,{credentials:'include'}).then(async response=>{const result=await response.json() as {categorias?:ApiCategory[]};return response.ok&&Array.isArray(result.categorias)?result.categorias:[]}).then(items=>{if(active)setCategories(items.filter(category=>String(category.cod_emp)===String(codEmp)))}).catch(()=>{if(active)setCategories([])});return()=>{active=false}},[])
  useEffect(()=>{const grid=document.querySelector<HTMLElement>('.service-modal .form-grid');if(!grid||grid.querySelector('.service-company-links')||companies.length<2)return;const section=document.createElement('section');section.className='service-company-links span-2';const title=document.createElement('b');title.textContent='Empresas com acesso ao serviço';section.append(title);companies.forEach(company=>{const label=document.createElement('label'),input=document.createElement('input'),name=document.createElement('span');input.type='checkbox';input.name='empresas';input.value=String(company.id_empresa);input.checked=String(company.id_empresa)===String(currentCompanyId)||Boolean(service?.empresa_ids?.some(id=>String(id)===String(company.id_empresa)));name.textContent=company.nome_fantasia||company.razao_social;label.append(input,name);section.append(label)});const anchor=[...grid.querySelectorAll('label')].find(label=>label.textContent?.trim().startsWith('Nome'));if(anchor)grid.insertBefore(section,anchor);else grid.append(section)},[companies,currentCompanyId,service?.id])
  return <div className="modal-bg"><div className="modal service-modal"><header><span><h2>{service?'Editar serviço':'Novo serviço'}</h2><p>{service?'Atualize os dados do serviço.':'Cadastre um novo serviço.'}</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="form-grid">{canManageWeb&&service?.id!=null&&<div className="span-2 product-app-web"><label><input type="checkbox" name="app_web" defaultChecked={webState.enabled} disabled={webState.loading||Boolean(webState.error)} key={String(webState.enabled)}/><span><b>Exibir no App Web</b><small>{webState.loading?'Consultando vitrine...':webState.error||'Disponibilizar este serviço na vitrine desta empresa.'}</small></span></label>{!webState.loading&&!webState.error&&<input type="hidden" name="app_web_original" value={String(webState.enabled)}/>}</div>}{service?.id!==undefined&&<label>ID<input value={String(service.id)} readOnly/></label>}{service&&<label>Código<input value={service.codigo||'Não informado'} readOnly/></label>}<label>Nome<input name="nome" required maxLength={150} defaultValue={service?.nome||''} placeholder="Nome do serviço"/></label><label>Categoria<select name="cod_categoria" defaultValue={service?.cod_categoria==null?'':String(service.cod_categoria)}><option value="">Sem categoria</option>{service?.cod_categoria!=null&&!categories.some(category=>String(category.cod_categoria)===String(service.cod_categoria))&&<option value={String(service.cod_categoria)}>{service.categoria_nome||`Categoria #${service.cod_categoria}`}</option>}{categories.map(category=><option key={String(category.cod_categoria)} value={String(category.cod_categoria)}>{category.nome}</option>)}</select></label><label>Valor<input name="valor" type="number" required min="0" step="0.01" defaultValue={service?.valor??'0'} placeholder="0,00"/></label><label>Comissão em valor (R$)<input name="comissao_valor" type="number" min="0" step="0.01" defaultValue={service?.comissao??'0'} placeholder="0,00"/></label><label>Comissão em porcentagem (%)<input name="comissao_percentual" type="number" min="0" max="100" step="0.01" defaultValue="0" placeholder="0,00"/></label><label>Duração em minutos<input name="duracao_minutos" type="number" min="0" step="1" defaultValue={service?.duracao_minutos??''} placeholder="30"/></label><label>Situação<select name="ativo" defaultValue={String(service?.ativo??true)}><option value="true">Ativo</option><option value="false">Inativo</option></select></label><label className="span-2">Descrição<textarea name="descricao" defaultValue={service?.descricao||''} placeholder="Descrição do serviço"/></label></div><footer><button type="button" onClick={close}>Cancelar</button><button className="primary">{service?'Confirmar alterações':'Criar serviço'}</button></footer></form></div></div>}
function AdditionalModal({additional,close,save}:{additional:ApiAdditional|null;close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){return <div className="modal-bg"><div className="modal service-modal"><header><span><h2>{additional?'Editar adicional':'Novo adicional'}</h2><p>{additional?'Atualize os dados do adicional.':'Cadastre uma opção que poderá ser incluída nos serviços durante a venda.'}</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="form-grid">{additional?.id!==undefined&&<label>ID<input value={String(additional.id)} readOnly/></label>}<label>Código<input name="cod_adicional" required maxLength={20} defaultValue={additional?.cod_adicional||''} placeholder="HIDRA"/></label><label>Nome<input name="nome" required maxLength={150} defaultValue={additional?.nome||''} placeholder="Hidratação premium"/></label><label>Preço<input name="preco" type="number" required min="0" step="0.01" defaultValue={additional?.preco??'0'} placeholder="0,00"/></label><label>Situação<select name="ativo" defaultValue={String(additional?.ativo??true)}><option value="true">Ativo</option><option value="false">Inativo</option></select></label></div><footer><button type="button" onClick={close}>Cancelar</button><button className="primary">{additional?'Salvar alterações':'Criar adicional'}</button></footer></form></div></div>}
function ClientModal({client,close,save}:{client:ApiClient|null;close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  const id=client?clientId(client):undefined
  return <div className="modal-bg"><div className="modal client-modal"><header><span><h2>{client?'Editar cliente':'Novo cliente'}</h2><p>{client?'Atualize o cadastro completo antes de salvar.':'Preencha os dados do novo cliente.'}</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="form-grid">{id!==undefined&&<label>ID<input value={String(id)} readOnly/></label>}<label>Nome<input name="nome" required maxLength={200} defaultValue={client?.nome||''} placeholder="Nome completo ou razão social"/></label><label>Tipo de pessoa<select name="tipo_pessoa" defaultValue={client?.tipo_pessoa||'F'}><option value="F">Pessoa física</option><option value="J">Pessoa jurídica</option></select></label><label>CPF/CNPJ<input name="cpf_cnpj" maxLength={18} defaultValue={client?.cpf_cnpj||''} placeholder="Aceita números ou formatação"/></label><label>E-mail<input name="email" type="email" maxLength={200} defaultValue={client?.email||''} placeholder="cliente@exemplo.com"/></label><label>Telefone<input name="telefone" type="tel" maxLength={20} defaultValue={client?.telefone||''} placeholder="(85) 99999-9999"/></label><label>CEP<input name="cep" maxLength={10} defaultValue={client?.cep||''} placeholder="60000-000"/></label><label>Endereço<input name="endereco" maxLength={200} defaultValue={client?.endereco||''} placeholder="Rua ou avenida"/></label><label>Número<input name="numero" maxLength={20} defaultValue={client?.numero||''} placeholder="100"/></label><label>Bairro<input name="bairro" maxLength={100} defaultValue={client?.bairro||''} placeholder="Centro"/></label><label>Cidade<input name="cidade" maxLength={100} defaultValue={client?.cidade||''} placeholder="Fortaleza"/></label><label>UF<input name="uf" maxLength={2} defaultValue={client?.uf||''} placeholder="CE"/></label><label>Situação<select name="ativo" defaultValue={String(client?.ativo??true)}><option value="true">Ativo</option><option value="false">Inativo</option></select></label><label className="span-2">Observações<textarea name="observacoes" defaultValue={client?.observacoes||''} placeholder="Informações adicionais sobre o cliente"/></label></div><footer><button type="button" onClick={close}>Cancelar</button><button className="primary">{client?'Salvar alterações':'Criar cliente'}</button></footer></form></div></div>
}
function ProductModal({product,categories,companies=[],currentCompanyId,canManageWeb,close,save}:{product:ApiProduct|null;categories:ApiCategory[];companies?:ApiCompanyAccess[];currentCompanyId?:string|null;canManageWeb:boolean;close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  const[preview,setPreview]=useState(product?.imagem||''),[imageFileName,setImageFileName]=useState('')
  const [webState,setWebState]=useState<{loading:boolean;enabled:boolean;error:string}>({loading:true,enabled:false,error:''})
  useEffect(()=>{if(!canManageWeb||product?.id==null||!currentCompanyId)return;let active=true;setWebState({loading:true,enabled:false,error:''});fetch(`${apiBaseUrl}/app-web/admin/${encodeURIComponent(currentCompanyId)}`,{credentials:'include',cache:'no-store'}).then(async response=>{const result=await response.json() as {config?:{produtos?:Array<string|number>}|null;mensagem?:string};if(!response.ok)throw new Error(result.mensagem||'Não foi possível consultar o App Web.');return Boolean(result.config?.produtos?.some(id=>String(id)===String(product.id)))}).then(enabled=>{if(active)setWebState({loading:false,enabled,error:''})}).catch(error=>{if(active)setWebState({loading:false,enabled:false,error:error instanceof Error?error.message:'Não foi possível consultar o App Web.'})});return()=>{active=false}},[canManageWeb,currentCompanyId,product?.id])
  const previewFile=(event:React.ChangeEvent<HTMLInputElement>)=>{const file=event.target.files?.[0];setImageFileName(file?.name||'');if(!file){setPreview(product?.imagem||'');return}const reader=new FileReader();reader.onload=()=>setPreview(String(reader.result));reader.readAsDataURL(file)}
  useEffect(()=>{const grid=document.querySelector<HTMLElement>('.product-modal .form-grid');if(!grid||grid.querySelector('.product-company-links')||companies.length<2)return;const section=document.createElement('section');section.className='product-company-links span-2';const title=document.createElement('b');title.textContent='Empresas com acesso e estoque separado';section.append(title);companies.forEach(company=>{const id=String(company.id_empresa),label=document.createElement('label'),input=document.createElement('input'),name=document.createElement('span'),stock=document.createElement('input');input.type='checkbox';input.name='empresas';input.value=id;input.checked=id===String(currentCompanyId)||id===String(product?.cod_emp)||Boolean(product?.empresa_ids?.some(value=>String(value)===id));name.textContent=company.nome_fantasia||company.razao_social;stock.type='number';stock.name=`estoque_empresa_${id}`;stock.min='0';stock.step='0.01';stock.className='company-stock-input';stock.value=String(product?.empresa_estoques?.[id]??(id===String(currentCompanyId)||id===String(product?.cod_emp)?product?.estoque??0:0));stock.disabled=!input.checked;input.addEventListener('change',()=>{stock.disabled=!input.checked});label.append(input,name,stock);section.append(label)});const anchor=[...grid.querySelectorAll('label')].find(label=>label.textContent?.trim().startsWith('Nome'));if(anchor)grid.insertBefore(section,anchor);else grid.append(section)},[companies,currentCompanyId,product?.id])
  return <div className="modal-bg"><div className="modal product-modal"><header><span><h2>{product?'Editar produto':'Novo produto'}</h2><p>{product?'Atualize todos os dados antes de salvar.':'Cadastre um novo item no estoque.'}</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="form-grid">{canManageWeb&&product?.id!=null&&<div className="span-2 product-app-web"><label><input type="checkbox" name="app_web" defaultChecked={webState.enabled} disabled={webState.loading||Boolean(webState.error)} key={String(webState.enabled)}/><span><b>Exibir no App Web</b><small>{webState.loading?'Consultando vitrine...':webState.error||'Disponibilizar este produto na vitrine desta empresa.'}</small></span></label>{!webState.loading&&!webState.error&&<input type="hidden" name="app_web_original" value={String(webState.enabled)}/>}</div>}{product?.id!==undefined&&<label>ID<input value={String(product.id)} readOnly/></label>}<label>Código do produto<input name="cod_prod" maxLength={30} defaultValue={product?.cod_prod||''} placeholder="P001"/></label><label>Código de barras<input name="codigo_barras" maxLength={50} defaultValue={product?.codigo_barras||''} placeholder="7891234567890"/></label><label>Nome<input name="nome" required maxLength={200} defaultValue={product?.nome||''} placeholder="Nome do produto"/></label><label>Unidade<input name="unidade" maxLength={10} defaultValue={product?.unidade||''} placeholder="UN"/></label><label>Categoria<select name="cod_categoria" defaultValue={product?.cod_categoria==null?'':String(product.cod_categoria)}><option value="">Sem categoria</option>{product?.cod_categoria!=null&&!categories.some(category=>String(category.cod_categoria)===String(product.cod_categoria))&&<option value={String(product.cod_categoria)}>{product.categoria_nome||`Categoria #${product.cod_categoria}`}</option>}{categories.map(category=><option key={String(category.cod_categoria)} value={String(category.cod_categoria)}>{category.nome}</option>)}</select></label><label>Preço de custo<input name="preco_custo" type="number" required min="0" step="0.01" defaultValue={product?.preco_custo??''} placeholder="0,00"/></label><label>Preço de venda<input name="preco_venda" type="number" required min="0" step="0.01" defaultValue={product?.preco_venda??''} placeholder="0,00"/></label><label>Estoque<input name="estoque" type="number" min="0" step="0.01" defaultValue={product?.estoque??''} placeholder="0"/></label><label>Comissão em valor (R$)<input name="comissao_valor" type="number" min="0" step="0.01" defaultValue={product?.comissao??'0'} placeholder="0,00"/></label><label>Comissão em porcentagem (%)<input name="comissao_percentual" type="number" min="0" max="100" step="0.01" defaultValue="0" placeholder="0,00"/></label><label>Situação<select name="ativo" defaultValue={String(product?.ativo??true)}><option value="true">Ativo</option><option value="false">Inativo</option></select></label><div className="span-2 product-image-field"><span className="product-image-title">Imagem do produto</span><div className="product-image-card"><div className="product-image-thumb">{preview?<img src={preview} alt="Prévia da imagem do produto"/>:<span>Sem imagem</span>}</div><div className="product-image-copy"><label className="product-image-upload" htmlFor="product-image-upload">{preview?'Alterar imagem':'Escolher imagem'}</label><input id="product-image-upload" name="imagem" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={previewFile}/><small>{imageFileName||'PNG, JPEG, WEBP ou GIF de até 5 MB.'}</small></div></div>{product?.imagem&&<label className="remove-product-image"><input name="remover_imagem" type="checkbox" onChange={event=>{if(event.target.checked)setPreview('');else setPreview(product.imagem||'')}}/> Remover imagem atual</label>}</div><label className="span-2">Descrição<textarea name="descricao" defaultValue={product?.descricao||''} placeholder="Descrição do produto"/></label></div><footer><button type="button" onClick={close}>Cancelar</button><button className="primary">{product?'Salvar alterações':'Criar produto'}</button></footer></form></div></div>
}
function CompanyModal({company,creating,close,save}:{company:Company;creating:boolean;close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  const[preview,setPreview]=useState(company.imagem||company.logo_url||'')
  const previewFile=(event:React.ChangeEvent<HTMLInputElement>)=>{const file=event.target.files?.[0];if(!file){setPreview(company.imagem||company.logo_url||'');return}const reader=new FileReader();reader.onload=()=>setPreview(String(reader.result));reader.readAsDataURL(file)}
  return <div className="modal-bg"><div className="modal company-modal"><header><span><h2>{creating?'Nova empresa':'Editar empresa'}</h2><p>{creating?'Cadastre os dados da nova empresa.':'Atualize as informações cadastrais exibidas no sistema.'}</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}><div className="form-grid">{!creating&&<label>Código da empresa<input value={company.id_empresa} readOnly/></label>}<label>Razão social<input name="razao_social" required defaultValue={company.razao_social}/></label><label>Nome fantasia<input name="nome_fantasia" required defaultValue={company.nome_fantasia}/></label><label>CNPJ (opcional)<input name="cnpj" defaultValue={company.cnpj||''} inputMode="numeric" placeholder="00.000.000/0000-00"/></label><label>Inscrição estadual<input name="inscricao_estadual" defaultValue={company.inscricao_estadual}/></label><label>Regime tributário<select name="regime_tributario" defaultValue={company.regime_tributario}><option value="">Não informado</option><option>MEI</option><option>Simples Nacional</option><option>Lucro Presumido</option><option>Lucro Real</option><option>Outros</option></select></label><label>E-mail de contato<input name="email" type="email" defaultValue={company.email}/></label><label>Telefone comercial<input name="telefone" type="tel" defaultValue={company.telefone}/></label><label>Chave Pix<input name="chave_pix" maxLength={255} defaultValue={company.chave_pix} placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" autoComplete="off"/></label><label>CEP<input name="cep" inputMode="numeric" defaultValue={company.cep}/></label><label>Logradouro<input name="logradouro" defaultValue={company.logradouro}/></label><label>Cidade<input name="cidade" defaultValue={company.cidade}/></label><label>Estado (UF)<input name="estado" maxLength={2} defaultValue={company.estado}/></label><label className="span-2 product-image-field">Imagem da empresa<div>{preview?<img src={preview} alt="Prévia da imagem da empresa"/>:<span>Sem imagem</span>}<input name="imagem" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={previewFile}/></div><small>PNG, JPEG, WEBP ou GIF de até 5 MB. A imagem enviada tem prioridade sobre a URL.</small>{company.imagem&&<label className="remove-product-image"><input name="remover_imagem" type="checkbox" onChange={event=>{if(event.target.checked)setPreview(company.logo_url||'');else setPreview(company.imagem||company.logo_url||'')}}/> Remover imagem enviada</label>}</label><label className="span-2">Endereço da logomarca<input name="logo_url" type="url" defaultValue={company.logo_url} placeholder="https://exemplo.com/logo.png"/></label></div><footer><button type="button" onClick={close}>Cancelar</button><button className="primary">{creating?'Criar empresa':'Salvar alterações'}</button></footer></form></div></div>
}
function Modal({page,editing,employees,profiles,companies,currentCompanyId,userPermissions,close,save}:{page:Page;editing:EditTarget;employees:ApiEmployee[];profiles:ApiProfile[];companies:ApiCompanyAccess[];currentCompanyId:string|null;userPermissions:Record<string,UserPermissions>;close:()=>void;save:(e:React.FormEvent<HTMLFormElement>)=>void}){
  const isUser=page==='Usuários',user=editing.user,item=editing.item,isEditing=Boolean(user||item)
  const[selectedEmployee,setSelectedEmployee]=useState(user?.employeeId||'')
  const[selectedProfile,setSelectedProfile]=useState(user?.profileId||'')
  const[showAccessKey,setShowAccessKey]=useState(false)
  const[editedPermissions,setEditedPermissions]=useState<UserPermissions>(user?.permissions||(user?.userCode?userPermissions[user.userCode]:undefined)||makePermissions())
  const changeProfile=(profileId:string)=>setSelectedProfile(profileId)
  const changeEmployee=(employeeId:string)=>{setSelectedEmployee(employeeId);if(employeeId){const employee=employees.find(candidate=>String(candidate.id)===employeeId);changeProfile(employee?.cod_perfil==null?'':String(employee.cod_perfil))}}
  const changePermission=(permissionPage:Page,action:keyof ScreenPermission,checked:boolean)=>setEditedPermissions(current=>{const next={...current,[permissionPage]:{...current[permissionPage],[action]:checked}};if(action!=='visualizar'&&checked)next[permissionPage].visualizar=true;if(action==='visualizar'&&!checked)next[permissionPage]={...emptyPermission};return next})
  const administrator=profiles.find(profile=>String(profile.id)===selectedProfile)?.nome==='Administrador'
  useEffect(()=>{
    if(!isUser)return
    const modal=document.querySelector('.user-modal')
    const loginField=modal?.querySelector<HTMLInputElement>('input[name="email"]')
    if(loginField){loginField.type='text';loginField.placeholder='E-mail, usuário ou apelido';loginField.autocomplete='username'}
    modal?.querySelectorAll<HTMLInputElement>('input[name="password"],input[name="passwordConfirmation"]').forEach(input=>{
      input.removeAttribute('minlength')
      if(!user)input.placeholder=input.name==='password'?'Digite qualquer senha':'Repita a senha'
      const label=input.closest('label');if(!label||label.querySelector('.user-password-toggle'))return
      const field=document.createElement('span');field.className='password-field';const toggle=document.createElement('button');toggle.type='button';toggle.className='user-password-toggle';toggle.textContent='Mostrar';toggle.setAttribute('aria-label','Mostrar senha');toggle.addEventListener('click',()=>{const visible=input.type==='text';input.type=visible?'password':'text';toggle.textContent=visible?'Mostrar':'Ocultar';toggle.setAttribute('aria-label',visible?'Mostrar senha':'Ocultar senha')});input.replaceWith(field);field.append(input,toggle)
    })
    const password=modal?.querySelector<HTMLInputElement>('input[name="password"]')
    const label=password?.closest('label')
    const canView=['0','1'].includes(sessionStorage.getItem('nexelo-profile-code')||'')||sessionStorage.getItem('nexelo-user-access')==='Administrador'
    if(user&&currentCompanyId&&label&&password&&canView&&!label.querySelector('.load-current-password')){
      const button=document.createElement('button')
      button.type='button'
      button.className='load-current-password'
      button.textContent='Carregar senha atual'
      button.addEventListener('click',async()=>{
        button.disabled=true
        try{
          const response=await fetch(`${apiBaseUrl}/usuarios/${encodeURIComponent(String(user.id))}/senha?cod_emp=${encodeURIComponent(currentCompanyId)}`,{credentials:'include',cache:'no-store'})
          const result=await response.json() as {senha?:string;mensagem?:string}
          if(!response.ok||typeof result.senha!=='string')throw new Error(result.mensagem||'Não foi possível consultar a senha.')
          password.value=result.senha
          const confirmation=modal?.querySelector<HTMLInputElement>('input[name="passwordConfirmation"]')
          if(confirmation)confirmation.value=result.senha
          password.type='text'
          const toggle=label.querySelector<HTMLButtonElement>('.user-password-toggle')
          if(toggle){toggle.textContent='Ocultar';toggle.setAttribute('aria-label','Ocultar senha')}
        }catch(error){window.alert(error instanceof Error?error.message:'Não foi possível consultar a senha.')}
        finally{button.disabled=false}
      })
      label.append(button)
    }
  },[isUser,user,currentCompanyId])
  return <div className="modal-bg"><div className={'modal '+(isUser?'user-modal':'')}><header><span><h2>{isEditing?(isUser?'Editar usuário':'Editar cadastro'):(isUser?'Novo usuário':'Novo cadastro')}</h2><p>{isUser?(isEditing?'Atualize o funcionário, a função e as permissões deste usuário.':'Crie o acesso e defina o que este usuário poderá fazer.'):(isEditing?'Atualize as informações deste cadastro.':'Adicione um item em '+page.toLowerCase()+'.')}</p></span><button type="button" onClick={close}>×</button></header><form onSubmit={save}>{isUser?<><div className="form-grid"><label>Nome do usuário<input name="name" required autoComplete="name" defaultValue={user?.name} placeholder="Digite o nome completo"/></label><label>E-mail<input name="email" type="email" required autoComplete="email" defaultValue={user?.email} placeholder="usuario@empresa.com.br"/></label><label>Nova senha<input name="password" type="password" required={!user} minLength={6} autoComplete="new-password" placeholder={user?'Deixe em branco para manter':'Mínimo de 6 caracteres'}/></label><label>Confirmar nova senha<input name="passwordConfirmation" type="password" required={!user} minLength={6} autoComplete="new-password" placeholder={user?'Repita apenas se alterar':'Digite a senha novamente'}/></label><label>Funcionário vinculado<select name="funcionario_id" value={selectedEmployee} onChange={event=>changeEmployee(event.target.value)}><option value="">Sem funcionário vinculado</option>{employees.filter(employee=>employee.ativo!==false||String(employee.id)===selectedEmployee).map(employee=><option key={String(employee.id)} value={String(employee.id)}>{employee.nome}{employee.perfil_nome?` · ${employee.perfil_nome}`:''}</option>)}</select></label><label>Função<select name="cod_perfil" value={selectedProfile} onChange={event=>changeProfile(event.target.value)}><option value="">Sem função definida</option>{user?.profileId&&!profiles.some(profile=>String(profile.id)===user.profileId)&&<option value={user.profileId}>{user.access||`Função #${user.profileId}`}</option>}{profiles.filter(profile=>profile.ativo!==false||String(profile.id)===selectedProfile).map(profile=><option key={String(profile.id)} value={String(profile.id)}>{profile.nome}{profile.cod_fun?` · ${profile.cod_fun}`:''}</option>)}</select></label><label>{user?'Nova chave de acesso':'Chave de acesso'}<span className="password-field"><input name="accessKey" type={showAccessKey?'text':'password'} maxLength={255} autoComplete="off" placeholder={user?'Deixe em branco para manter a atual':'Opcional para login por chave'}/><button type="button" className="user-password-toggle" onClick={()=>setShowAccessKey(current=>!current)} aria-label={showAccessKey?'Ocultar chave':'Mostrar chave'}>{showAccessKey?'Ocultar':'Mostrar'}</button></span></label></div><section className="company-access-editor"><div><h3>Empresas permitidas</h3><p>Marque todas as empresas que este usuário poderá acessar.</p></div><div className="company-access-list">{companies.map(allowedCompany=><label key={String(allowedCompany.id_empresa)}><input name="empresas" type="checkbox" value={String(allowedCompany.id_empresa)} defaultChecked={user?user.companyIds.includes(String(allowedCompany.id_empresa)):String(allowedCompany.id_empresa)===currentCompanyId}/><span><b>{allowedCompany.nome_fantasia||allowedCompany.razao_social}</b><small>Empresa #{allowedCompany.id_empresa}</small></span></label>)}{!companies.length&&<p>Nenhuma empresa cadastrada.</p>}</div></section><small className="password-note">{selectedEmployee?'A função foi preenchida conforme o cadastro do funcionário. ':''}{user?'Para manter a senha ou a chave atuais, deixe os respectivos campos em branco.':'A senha e a chave não serão exibidas na listagem.'}</small><section className="permissions-editor"><div><h3>Permissões do usuário por tela</h3><p>{administrator?'Administradores recebem acesso total automaticamente.':'As alterações valem somente para este usuário nesta empresa.'}</p></div><div className="permissions-list permissions-grid"><div className="permission-heading"><b>Tela</b><b>Visualizar</b><b>Inserir</b><b>Editar</b><b>Excluir</b></div>{configurablePages.map(permissionPage=><div className="permission-row" key={permissionPage}><span>{permissionPage}</span>{(['visualizar','inserir','editar','excluir'] as (keyof ScreenPermission)[]).map(action=><label key={action} title={`${action} em ${permissionPage}`}><input name={`permission:${permissionPage}:${action}`} type="checkbox" checked={administrator||editedPermissions[permissionPage][action]} disabled={administrator} onChange={event=>changePermission(permissionPage,action,event.target.checked)}/><span>{action}</span></label>)}</div>)}</div></section></>:<><label>Nome<input name="name" required defaultValue={item?.name} placeholder="Digite o nome"/></label><label>Detalhes<input name="detail" required defaultValue={item?.detail} placeholder="Descrição, telefone ou categoria"/></label><label>Valor<input name="value" required defaultValue={item?.value} placeholder="R$ 0,00"/></label></>}<footer><button type="button" onClick={close}>Cancelar</button><button className="primary">{isEditing?'Salvar alterações':isUser?'Criar usuário':'Salvar cadastro'}</button></footer></form></div></div>
}

function ProfilePage({user,store,photo,onPhoto}:{user:UserAccount;store:string;photo:string|null;onPhoto:(url:string|null)=>void}){
  const fileInput=useRef<HTMLInputElement>(null)
  const [saving,setSaving]=useState(false)
  const [message,setMessage]=useState('')
  async function savePhoto(file:File|null){
    if(saving)return
    if(file&&(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024)){
      setMessage('Escolha uma imagem JPG, PNG ou WebP de até 2 MB.')
      return
    }
    if(!file&&!window.confirm('Remover sua foto do perfil?'))return
    setSaving(true)
    setMessage('Salvando…')
    try{
        const foto=file?await new Promise<string>((resolve,reject)=>{
          const reader=new FileReader()
          reader.onload=()=>resolve(String(reader.result))
          reader.onerror=()=>reject(new Error('Não foi possível ler a imagem.'))
          reader.readAsDataURL(file)
        }):null
        const response=await fetch(`${apiBaseUrl}/auth/foto`,{method:'PUT',credentials:'include',
          headers:{'Content-Type':'application/json'},body:JSON.stringify({foto})})
        const result=await response.json() as {foto:string|null;mensagem?:string}
        if(!response.ok)throw new Error(result.mensagem||'Não foi possível salvar a foto.')

      onPhoto(result.foto)
      setMessage(result.foto?'Foto atualizada.':'Foto removida.')
    }catch(error){setMessage(error instanceof Error?error.message:'Não foi possível salvar a foto.')}
    finally{setSaving(false)}
  }
  return <>
    <PageHeading title="Perfil" description="Consulte seus dados e personalize sua foto."/>
    <div className="account-page">
      <section className="panel account-card">
        <div className="account-portrait">{photo?<img className="account-avatar-photo" src={photo} alt="Foto do perfil"/>:initials(user.name)}</div>
        <h2>{user.name}</h2><span>{user.access}</span>
        <input hidden type="file" ref={fileInput} accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void savePhoto(file)}}/>
        <button type="button" disabled={saving} onClick={()=>fileInput.current?.click()}>{photo?'Trocar foto':'Adicionar foto'}</button>
        {photo&&<button type="button" disabled={saving} onClick={()=>void savePhoto(null)}>Remover foto</button>}
        <small>JPG, PNG ou WebP de até 2 MB</small>
        {message&&<p role="status">{message}</p>}
      </section>
      <section className="panel account-info"><h2>Dados da conta</h2><dl>
        {[['Nome',user.name],['E-mail',user.email],['Função',user.access],['Código do usuário',user.userCode],['Loja atual',store]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'Não informado'}</dd></div>)}
      </dl></section>
    </div>
  </>
}
