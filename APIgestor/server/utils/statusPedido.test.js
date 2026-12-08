const test = require('node:test');
const assert = require('node:assert/strict');
const { statusAnteriorPermitido } = require('./statusPedido');
test('os pedidos avançam na ordem esperada e não pulam etapas', () => {
  assert.deepEqual(statusAnteriorPermitido('APROVADO'), ['PENDENTE']);
  assert.deepEqual(statusAnteriorPermitido('RECUSADO'), ['PENDENTE']);
  assert.deepEqual(statusAnteriorPermitido('PREPARO'), ['APROVADO']);
  assert.deepEqual(statusAnteriorPermitido('PRONTO'), ['PREPARO']);
  assert.deepEqual(statusAnteriorPermitido('SAIU_ENTREGA'), ['PRONTO']);
  assert.deepEqual(statusAnteriorPermitido('ENTREGUE'), ['SAIU_ENTREGA']);
  assert.deepEqual(statusAnteriorPermitido('CANCELADO'), ['PENDENTE', 'APROVADO', 'PREPARO', 'PRONTO', 'SAIU_ENTREGA']);
  assert.equal(statusAnteriorPermitido('PENDENTE'), null);
  assert.equal(statusAnteriorPermitido('__proto__'), null);
});
