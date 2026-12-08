async function obterBairro(executor, empresa, bairroId) {
  if (!/^[1-9]\d{0,17}$/.test(String(bairroId || ''))) throw new Error('Selecione um bairro de entrega.');
  const result = await executor.query('SELECT id,nome,taxa FROM public.app_web_bairros WHERE id=$1 AND cod_emp=$2 AND ativo=TRUE', [bairroId, empresa]);
  if (!result.rows[0]) throw new Error('O bairro selecionado não está disponível para entrega.');
  return result.rows[0];
}
module.exports = { obterBairro };
