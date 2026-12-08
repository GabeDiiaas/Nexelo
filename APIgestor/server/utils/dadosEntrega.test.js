const test = require('node:test');
const assert = require('node:assert/strict');
const { validarEntrega } = require('./dadosEntrega');
test('soma taxa apenas em entregas e exige endereço', () => {
  assert.deepEqual(validarEntrega({}, '8.50'), {tipo:'RETIRADA',endereco:null,taxaCentavos:0});
  assert.deepEqual(validarEntrega({tipo_entrega:'ENTREGA',endereco_entrega:' Rua A, 1 '}, '8.50', true), {tipo:'ENTREGA',endereco:'Rua A, 1',taxaCentavos:850});
  assert.throws(() => validarEntrega({tipo_entrega:'ENTREGA',endereco_entrega:'Rua A'}, 5, false));
  assert.throws(() => validarEntrega({tipo_entrega:'ENTREGA',endereco_entrega:'  '}, 5, true));
  assert.throws(() => validarEntrega({tipo_entrega:'INVALIDO'}, 5));
});
