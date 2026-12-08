function validarEntrega(body, taxaConfigurada, aceitaEntregas = false) {
  const tipo = body?.tipo_entrega ?? 'RETIRADA';
  if (!['RETIRADA', 'ENTREGA'].includes(tipo)) throw new Error('Selecione uma opção de recebimento válida.');
  if (tipo === 'ENTREGA' && aceitaEntregas !== true) throw new Error('Esta loja não está aceitando entregas.');
  const endereco = typeof body?.endereco_entrega === 'string' ? body.endereco_entrega.trim() : '';
  if (tipo === 'ENTREGA' && (!endereco || endereco.length > 500)) throw new Error('Informe um endereço de entrega com até 500 caracteres.');
  const taxa = Number(taxaConfigurada);
  if (!Number.isFinite(taxa) || taxa < 0 || taxa > 9999999999999.99) throw new Error('Taxa de entrega inválida.');
  return { tipo, endereco: tipo === 'ENTREGA' ? endereco : null, taxaCentavos: tipo === 'ENTREGA' ? Math.round(taxa * 100) : 0 };
}
module.exports = { validarEntrega };
