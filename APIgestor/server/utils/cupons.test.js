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
