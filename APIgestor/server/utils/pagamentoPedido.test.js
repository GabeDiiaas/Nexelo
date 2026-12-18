const test = require('node:test');
const assert = require('node:assert/strict');
const { validarPagamentoPedido, validarFormasPagamento } = require('./pagamentoPedido');

test('registra pagamentos sem solicitação de troco', () => {
  assert.deepEqual(validarPagamentoPedido({ forma_pagamento: 'PIX', pix_informado_pago: true }, false, 1200), { forma: 'PIX', trocoPara: null });
  assert.throws(() => validarPagamentoPedido({ forma_pagamento: 'PIX' }, false, 1200), /Confirme/);
  assert.deepEqual(validarPagamentoPedido({ forma_pagamento: 'DINHEIRO', precisa_troco: false }, true, 1200), { forma: 'DINHEIRO', trocoPara: null });
});
test('valida troco usando o total calculado pela API', () => {
  assert.deepEqual(validarPagamentoPedido({ forma_pagamento: 'DINHEIRO', precisa_troco: true, troco_para: '20.00' }, true, 1250), { forma: 'DINHEIRO', trocoPara: '20.00' });
  assert.throws(() => validarPagamentoPedido({ forma_pagamento: 'DINHEIRO', precisa_troco: true, troco_para: '12.49' }, true, 1250), /igual ou maior/);
  assert.throws(() => validarPagamentoPedido({ forma_pagamento: 'DINHEIRO', precisa_troco: true, troco_para: '20' }, false, 1250), /não está disponível/);
  assert.throws(() => validarPagamentoPedido({ forma_pagamento: 'PIX', pix_informado_pago: true, precisa_troco: true, troco_para: '20' }, true, 1250), /não está disponível/);
  assert.throws(() => validarPagamentoPedido({ forma_pagamento: 'DINHEIRO', precisa_troco: true, troco_para: 'abc' }, true, 1250), /valor válido/);
  assert.throws(() => validarPagamentoPedido({ forma_pagamento: 'OUTRO' }, true, 1250), /forma de pagamento/);
});

test('aceita somente as formas habilitadas na vitrine', () => {
  assert.deepEqual(validarFormasPagamento(['DINHEIRO', 'DINHEIRO']), ['DINHEIRO']);
  assert.throws(() => validarFormasPagamento(['OUTRO']), /formas de pagamento válidas/);
  assert.deepEqual(validarPagamentoPedido({forma_pagamento:'DINHEIRO'}, false, 1200, ['DINHEIRO']), {forma:'DINHEIRO',trocoPara:null});
  assert.throws(() => validarPagamentoPedido({forma_pagamento:'PIX',pix_informado_pago:true}, false, 1200, ['DINHEIRO']), /não é aceita/);
  assert.throws(() => validarPagamentoPedido({forma_pagamento:'DINHEIRO'}, false, 1200, []), /não é aceita/);
});
