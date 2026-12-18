const {test} = require('node:test');
const assert = require('node:assert/strict');
const {calcularDescontos} = require('./cupons');
const itens=[{id:1,tipo:'produto',valor:'25.00'},{id:2,tipo:'produto',valor:'10.00'},{id:3,tipo:'servico',valor:'25.00'}];
const regras=[{produto_id:1,codigo:null,percentual:'10'},{produto_id:1,codigo:'VINTE',percentual:'20'},{produto_id:2,codigo:'DEZ',percentual:'10'}];
test('aplica promoção automática e o maior desconto sem acumular',()=>{
  assert.equal(calcularDescontos(itens,regras)[0].valor,22.5);
  const resultado=calcularDescontos(itens,regras,'vinte');
  assert.equal(resultado[0].valor,20);
  assert.equal(resultado[1].valor,10);
  assert.equal(resultado[2].valor,25);
});
test('rejeita código inválido ou para produto ausente',()=>{
  assert.throws(()=>calcularDescontos(itens,regras,'INVALIDO'));
  assert.throws(()=>calcularDescontos([itens[0]],regras,'DEZ'));
});
test('aplica o mesmo cupom a todos os produtos vinculados',()=>{
  const regrasMultiplas=[{produto_id:1,codigo:'TODOS',percentual:'20'},{produto_id:2,codigo:'TODOS',percentual:'20'}];
  const resultado=calcularDescontos(itens,regrasMultiplas,'TODOS');
  assert.equal(resultado[0].valor,20);
  assert.equal(resultado[1].valor,8);
  assert.equal(resultado[2].valor,25);
});

test('aplica cupom de serviço apenas aos serviços vinculados, mesmo com IDs de produto iguais',()=>{
  const carrinho = [...itens, {id:1,tipo:'servico',valor:'50.00'}];
  const cupons = [
    {servico_id:'1',codigo:'SERVICOS',percentual:20},
    {servico_id:'3',codigo:'SERVICOS',percentual:20},
    {servico_id:'3',codigo:null,percentual:10},
  ];
  assert.deepEqual(calcularDescontos(carrinho,cupons,'SERVICOS').map(item=>item.valor), [25,10,20,40]);
  assert.equal(calcularDescontos(carrinho,cupons)[2].valor,22.5);
  assert.throws(()=>calcularDescontos([carrinho[0]],cupons,'SERVICOS'), /não se aplica/);
});

test('cupom geral exige o código e aplica desconto aos produtos e serviços',()=>{
  const geral = {geral:true,codigo:'GERAL10',percentual:10};
  assert.deepEqual(calcularDescontos(itens,[geral]).map(item=>item.valor), [25,10,25]);
  assert.deepEqual(calcularDescontos(itens,[geral],'geral10').map(item=>item.valor), [22.5,9,22.5]);
  assert.deepEqual(calcularDescontos(itens,[{...geral,codigo:null}]).map(item=>item.valor), [25,10,25]);
  assert.throws(()=>calcularDescontos([], [geral], 'GERAL10'), /não se aplica/);
});
