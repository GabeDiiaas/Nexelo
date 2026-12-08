const test = require('node:test');
const assert = require('node:assert/strict');
const { criarCodigoEntrega, verificarCodigoEntrega } = require('./codigoEntrega');
test('código de entrega tem quatro dígitos e só valida com o próprio código', async () => {
  const { codigo, hash } = await criarCodigoEntrega();
  assert.match(codigo, /^\d{4}$/);
  assert.equal(await verificarCodigoEntrega(codigo, hash), true);
  const errado = codigo === '0000' ? '0001' : '0000';
  assert.equal(await verificarCodigoEntrega(errado, hash), false);
  assert.equal(await verificarCodigoEntrega('1', hash), false);
  assert.equal(await verificarCodigoEntrega(codigo, 'inválido'), false);
});
