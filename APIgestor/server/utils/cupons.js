function calcularDescontos(itens, cupons, codigo = '') {
  const informado = String(codigo || '').trim().toUpperCase();
  const cuponsCodigo = informado ? cupons.filter(c => c.codigo === informado) : [];
  if (informado && !cuponsCodigo.length) throw new Error('Cupom inválido ou indisponível para esta loja.');
  if (informado && !itens.some(item => item.tipo === 'produto' && cuponsCodigo.some(c => String(c.produto_id) === String(item.id)))) throw new Error('O cupom não se aplica aos produtos do carrinho.');
  return itens.map(item => {
    const candidatos = item.tipo === 'produto' ? cupons.filter(c => String(c.produto_id) === String(item.id) && (!c.codigo || c.codigo === informado)) : [];
    const melhor = candidatos.sort((a,b) => Number(b.percentual)-Number(a.percentual))[0];
    const unitario = Math.round(Number(item.valor)*100);
    const desconto = melhor ? Math.round(unitario * Number(melhor.percentual) / 100) : 0;
    return { ...item, preco_original: unitario/100, valor: (unitario-desconto)/100, desconto_percentual: melhor ? Number(melhor.percentual) : 0 };
  });
}
module.exports = { calcularDescontos };
