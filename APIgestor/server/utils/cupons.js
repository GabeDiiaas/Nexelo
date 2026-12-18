function cupomSeAplica(item, cupom) {
  if (cupom.geral) return Boolean(cupom.codigo) && (item.tipo === 'produto' || item.tipo === 'servico');
  const id = item.tipo === 'produto' ? cupom.produto_id : item.tipo === 'servico' ? cupom.servico_id : null;
  return id != null && String(id) === String(item.id);
}

function calcularDescontos(itens, cupons, codigo = '') {
  const informado = String(codigo || '').trim().toUpperCase();
  const cuponsCodigo = informado ? cupons.filter(c => c.codigo === informado) : [];
  if (informado && !cuponsCodigo.length) throw new Error('Cupom inválido ou indisponível para esta loja.');
  if (informado && !itens.some(item => cuponsCodigo.some(cupom => cupomSeAplica(item, cupom)))) throw new Error('O cupom não se aplica aos itens do carrinho.');
  return itens.map(item => {
    const candidatos = cupons.filter(c => cupomSeAplica(item, c) && (!c.codigo || c.codigo === informado));
    const melhor = candidatos.sort((a,b) => Number(b.percentual)-Number(a.percentual))[0];
    const unitario = Math.round(Number(item.valor)*100);
    const desconto = melhor ? Math.round(unitario * Number(melhor.percentual) / 100) : 0;
    return { ...item, preco_original: unitario/100, valor: (unitario-desconto)/100, desconto_percentual: melhor ? Number(melhor.percentual) : 0 };
  });
}
function resumoDescontoPedido({itens, ...pedido}) {
  const desconto = Array.isArray(itens) && itens.length && itens.every(item => item.preco_original != null)
    ? itens.reduce((sum,item)=>sum+Math.max(0,Math.round(Number(item.preco_original)*100)-Math.round(Number(item.valor)*100))*Number(item.quantidade),0)/100
    : null;
  return {...pedido, desconto};
}

module.exports = { calcularDescontos, cupomSeAplica, resumoDescontoPedido };
