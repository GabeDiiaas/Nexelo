const FORMAS = new Set(['PIX', 'DINHEIRO', 'CARTAO_CREDITO', 'CARTAO_DEBITO']);
function validarFormasPagamento(formas) {
  if (formas === undefined) return [...FORMAS];
  if (!Array.isArray(formas) || formas.length > FORMAS.size || formas.some(forma => !FORMAS.has(forma))) {
    throw new Error('Selecione formas de pagamento válidas.');
  }
  return [...new Set(formas)];
}

function validarPagamentoPedido(body, aceitaTroco, totalCentavos, formasAtivas) {
  const forma = body?.forma_pagamento;
  if (!FORMAS.has(forma)) throw new Error('Selecione uma forma de pagamento válida.');
  if (!validarFormasPagamento(formasAtivas).includes(forma)) throw new Error('Esta forma de pagamento não é aceita pela loja.');
  if (forma === 'PIX' && body?.pix_informado_pago !== true) throw new Error('Confirme que você já realizou o pagamento Pix.');
  const precisaTroco = body?.precisa_troco === true;
  if (precisaTroco && (forma !== 'DINHEIRO' || !aceitaTroco)) throw new Error('Troco não está disponível para este pedido.');
  if (!precisaTroco) return { forma, trocoPara: null };
  const valor = String(body?.troco_para ?? '').trim();
  if (!/^\d{1,13}(?:\.\d{1,2})?$/.test(valor)) throw new Error('Informe um valor válido para o troco.');
  const [inteiro, decimal = ''] = valor.split('.');
  const centavos = Number(inteiro) * 100 + Number(decimal.padEnd(2, '0'));
  if (!Number.isSafeInteger(centavos) || centavos < totalCentavos) throw new Error('O valor informado para troco deve ser igual ou maior que o total do pedido.');
  return { forma, trocoPara: (centavos / 100).toFixed(2) };
}
module.exports = { validarPagamentoPedido, validarFormasPagamento };
