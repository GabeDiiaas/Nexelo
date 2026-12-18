const {test}=require('node:test')
const assert=require('node:assert/strict')
const {validarDescontos}=require('./gerenciador')
const db=(cupom,desconto)=>({query:async sql=>({rows:sql.includes('gerenciador_vendas')?[{cupom,desconto}]:sql.includes('FROM cupons')?[{codigo:'LOJA',geral:true,percentual:10},{codigo:null,produto_id:7,percentual:5}]:[{valor:100}]})})
const item={tipo_item:'PRODUTO',produto_id:7,quantidade:1,desconto:10}
test('cupom bloqueado mesmo com desconto manual permitido',async()=>{
  await assert.rejects(validarDescontos(db(false,true),1,2,{cupom:'LOJA',itens:[item]}),{status:403})
})
test('bloqueia desconto manual no total e no item, preserva cupom permitido',async()=>{
  await assert.rejects(validarDescontos(db(true,false),1,2,{desconto:1}),{status:403})
  await assert.rejects(validarDescontos(db(true,false),1,2,{itens:[item]}),{status:403})
  await validarDescontos(db(true,false),1,2,{cupom:'LOJA',itens:[item]})
})
test('promoção automática continua válida',async()=>{
  await validarDescontos(db(false,false),1,2,{itens:[{...item,desconto:5}]})
})
