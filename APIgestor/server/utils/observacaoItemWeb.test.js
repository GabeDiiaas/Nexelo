const test=require('node:test');
const assert=require('node:assert/strict');
const {observacaoItemWeb}=require('./observacaoItemWeb');
test('valida e preserva observações por item',()=>{
  assert.equal(observacaoItemWeb('  Sem cebola\nBem passado  '),'Sem cebola\nBem passado');
  assert.equal(observacaoItemWeb(undefined),'');
  assert.throws(()=>observacaoItemWeb('x'.repeat(301)));
  assert.throws(()=>observacaoItemWeb({texto:'inválido'}));
});
