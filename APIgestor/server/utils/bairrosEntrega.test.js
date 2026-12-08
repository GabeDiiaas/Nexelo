const test = require('node:test');
const assert = require('node:assert/strict');
const { obterBairro } = require('./bairrosEntrega');
const { validarEntrega } = require('./dadosEntrega');
test('usa somente taxa ativa consultada na empresa do pedido', async () => {
  const banco={query:async(sql,args)=>{assert.match(sql,/cod_emp=\$2 AND ativo=TRUE/);assert.deepEqual(args,['5','2']);return {rows:[{id:'5',nome:'Centro',taxa:'7.50'}]}}};
  const bairro=await obterBairro(banco,'2','5');
  assert.equal(validarEntrega({tipo_entrega:'ENTREGA',endereco_entrega:'Rua A, 1',taxa_entrega:0},bairro.taxa,true).taxaCentavos,750);
});
test('rejeita bairros inválidos, inativos ou de outra empresa',async()=>{
  await assert.rejects(()=>obterBairro({query(){throw new Error('não consultar')}},'2','0'),/Selecione/);
  await assert.rejects(()=>obterBairro({query:async()=>({rows:[]})},'2','5'),/não está disponível/);
});
