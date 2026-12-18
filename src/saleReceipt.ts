import { jsPDF } from 'jspdf'
import type { SaleRecord } from './App'

const money=(n:number)=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}).replace(/\u00a0/g,' ')
const ink='#132945',muted='#485f79',blue='#075fc9',line='#dce5ef'
export function saleReceipt(sale:SaleRecord,company:string){
  const pdf=new jsPDF({unit:'mm',format:'a4'})
  pdf.setProperties({title:'Comprovante de venda #'+sale.id,author:'Nexelo'})
  const text=(value:string,x:number,y:number,size=10,color=ink,bold=false,right=false)=>{
    pdf.setTextColor(color).setFont('helvetica',bold?'bold':'normal').setFontSize(size)
    pdf.text(value,x,y,{align:right?'right':'left'})
  }
  const wrap=(value:string,width:number,size=10,bold=false):string[]=>{
    pdf.setFont('helvetica',bold?'bold':'normal').setFontSize(size)
    return pdf.splitTextToSize(value,width)
  }
  const rule=(y:number)=>pdf.setDrawColor(line).setLineWidth(.25).line(16,y,194,y)
  let y=0
  function header(){
    pdf.setFillColor(ink).rect(0,0,210,32,'F')
    pdf.setFillColor(blue).rect(0,32,210,1,'F')
    text('Nexelo',16,14,18,'#ffffff',true)
    text('COMPROVANTE DE VENDA',16,24,9,'#c7ddfa',true)
    text('Venda #'+sale.id,194,14,15,'#ffffff',true,true)
    text(sale.createdAt.toLocaleDateString('pt-BR')+'  -  '+sale.createdAt.toLocaleTimeString('pt-BR'),194,24,10,'#e4edfa',false,true)
    y=43
  }
  function ensure(height:number){
    if(y+height<=277)return false
    pdf.addPage()
    header()
    return true
  }
  header()
  const net=sale.total-sale.discount
  pdf.setFillColor('#edf5ff').roundedRect(16,y-4,178,23,3,3,'F')
  text('TOTAL DA VENDA',21,y+3,8,blue,true)
  text(money(net),21,y+13,19,ink,true)
  text('SITUAÇÃO',189,y+3,8,muted,true,true)
  text(sale.status,189,y+12,11,ink,true,true)
  y+=30
  for(const [label,value] of [['Loja',company],['Cliente',sale.client],['Vendedor',sale.sellerName],['Pagamento',sale.payment],['Caixa',sale.cashboxId?'#'+sale.cashboxId:'Sem vínculo']]){
    const lines=wrap(value||'Não informado',136)
    lines.forEach((row,index)=>{
      ensure(6)
      if(!index)text(label,16,y,10,muted,true)
      text(row,54,y)
      y+=5
    })
    y+=2
  }
  function columns(){
    pdf.setFillColor('#edf2f8').roundedRect(16,y-5,178,10,1,1,'F')
    ;['ITEM','QTD.','UNITÁRIO','DESCONTO','TOTAL'].forEach((name,i)=>text(name,[19,100,130,160,191][i],y+1.5,8,muted,true,i!==0))
    y+=13
  }
  y+=4
  ensure(30)
  columns()
  for(const item of sale.items){
    const names=wrap(item.name.replace(/ · Desconto [^·]+$/,''),61,10,true)
    if(ensure(Math.min(190,12+names.length*5)))columns()
    const discount=item.discount||0
    const gross=Math.round(item.quantity*item.price*100)/100
    const values=[item.quantity.toLocaleString('pt-BR',{maximumFractionDigits:10}),money(item.price),discount?money(discount):'-',money(gross-discount)]
    values.forEach((value,i)=>{
      pdf.setFont('helvetica',i===3?'bold':'normal').setFontSize(10)
      text(value,[100,130,160,191][i],y,Math.min(10,10*[17,28,28,29][i]/pdf.getTextWidth(value)),ink,i===3,true)
    })
    for(const name of names){
      if(ensure(6))columns()
      text(name,19,y,10,ink,true)
      y+=5
    }
    if(ensure(7))columns()
    text(item.kind+' · '+item.verificationStatus,19,y,8.5,muted)
    rule(y+4)
    y+=11
  }
  if(!sale.items.length){text('Sem itens registrados.',19,y);y+=10}
  const discounts=sale.items.reduce((sum,item)=>sum+(item.discount||0),0)
  const totals=[['Subtotal',money(sale.total-(sale.deliveryFee||0)+discounts)]]
  if(discounts)totals.push(['Descontos nos itens','- '+money(discounts)])
  if(sale.discount)totals.push(['Desconto na venda','- '+money(sale.discount)])
  if(sale.deliveryFee)totals.push(['Taxa de entrega',money(sale.deliveryFee)])
  ensure(totals.length*8+20+(sale.payment==='Dinheiro'?16:0))
  const amount=(label:string,value:string)=>{
    text(label,88,y,10,muted)
    text(value,191,y,10,ink,true,true)
    y+=8
  }
  totals.forEach(([label,value])=>amount(label,value))
  pdf.setFillColor('#edf5ff').roundedRect(84,y-5,110,13,2,2,'F')
  text('Total',88,y+3.5,12,ink,true)
  text(money(net),191,y+3.5,14,blue,true,true)
  y+=16
  if(sale.payment==='Dinheiro'){amount('Valor recebido',money(net+sale.change));amount('Troco',money(sale.change))}
  if(sale.notes){
    ensure(17)
    text('Observações',16,y,10,ink,true)
    y+=6
    for(const row of wrap(sale.notes,176)){ensure(6);text(row,16,y,10,muted);y+=5}
  }
  const pages=pdf.getNumberOfPages()
  for(let n=1;n<=pages;n++){
    pdf.setPage(n)
    rule(281)
    text('Nexelo   /   Documento não fiscal',16,288,8,muted)
    text('Página '+n+' de '+pages,194,288,8,muted,false,true)
  }
  return pdf
}
