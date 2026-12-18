const anteriores = Object.freeze({
  APROVADO: Object.freeze(['PENDENTE']),
  RECUSADO: Object.freeze(['PENDENTE']),
  PREPARO: Object.freeze(['APROVADO']),
  PRONTO: Object.freeze(['PREPARO']),
  SAIU_ENTREGA: Object.freeze(['PRONTO']),
  ENTREGUE: Object.freeze(['SAIU_ENTREGA']),
  CANCELADO: Object.freeze(['PENDENTE', 'APROVADO', 'PREPARO', 'PRONTO', 'SAIU_ENTREGA']),
});
function statusAnteriorPermitido(status, tipoEntrega) {
  if (tipoEntrega === 'RETIRADA') {
    if (status === 'SAIU_ENTREGA') return null;
    if (status === 'ENTREGUE') return ['PRONTO', 'SAIU_ENTREGA'];
  }
  return typeof status === 'string' && Object.hasOwn(anteriores, status) ? anteriores[status] : null;
}
module.exports = { statusAnteriorPermitido };
