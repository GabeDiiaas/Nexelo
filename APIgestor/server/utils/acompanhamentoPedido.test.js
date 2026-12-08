const test = require('node:test');
const assert = require('node:assert/strict');
const { criarAcompanhamento, hashAcompanhamento } = require('./acompanhamentoPedido');
test('cria uma chave de acompanhamento aleatória e valida apenas seu formato', () => {
  const primeira = criarAcompanhamento(), segunda = criarAcompanhamento();
  assert.match(primeira.token, /^[a-f0-9]{64}$/);
  assert.equal(hashAcompanhamento(primeira.token), primeira.hash);
  assert.notEqual(primeira.token, segunda.token);
  assert.notEqual(primeira.hash, segunda.hash);
  assert.equal(hashAcompanhamento('1234'), null);
});
