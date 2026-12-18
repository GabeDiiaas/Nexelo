const carregarCupons=require('./cuponsVenda');
const usuariosLoja=`SELECT u.id,u.nome,u.email,COALESCE(g.cupom,true) AS cupom,COALESCE(g.desconto,true) AS desconto
  FROM usuarios u LEFT JOIN gerenciador_vendas g ON g.usuario_id=u.id AND g.cod_emp=$1
  WHERE (EXISTS(SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1)
    OR (u.cod_emp=$1 AND NOT EXISTS(SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu)))`;
function negar(mensagem){throw Object.assign(new Error(mensagem),{status:403})}
async function permissoes(db,empresa,id){
  if(!id)negar('Entre novamente para continuar.');
  const {rows}=await db.query(usuariosLoja+' AND u.id=$2',[empresa,id]);
  if(!rows.length)negar('Usuário sem acesso a esta loja.');
  return {cupom:rows[0].cupom,desconto:rows[0].desconto};
}
async function validarDescontos(db,empresa,id,body){
  const itens=(body.itens||[]).filter(item=>Number(item.desconto)>0);
  if(!body.cupom&&!Number(body.desconto)&&!itens.length)return;
  const regras=await permissoes(db,empresa,id);
  if(body.cupom&&!regras.cupom)negar('Seu usuário não pode aplicar cupons nesta loja.');
  if(regras.desconto)return;
  if(Number(body.desconto))negar('Seu usuário não pode dar desconto na venda.');
  if(!itens.length)return;
  const ofertas=await carregarCupons(empresa,body.canal==='pdv'?'pdv':'vender',db);
  for(const item of itens){
    const produto=item.tipo_item==='PRODUTO';
    const campo=produto?'produto_id':'servico_id';
    const percentual=Math.max(0,...ofertas.filter(c=>(!c.codigo||c.codigo===body.cupom)&&
      (c.geral&&c.codigo||c[campo]!=null&&String(c[campo])===String(item[campo]))).map(c=>Number(c.percentual)));
    const {rows}=await db.query(produto?'SELECT preco_venda AS valor FROM produtos WHERE id=$1':'SELECT valor FROM servicos WHERE id=$1',[item[campo]]);
    const centavos=Math.round(Number(rows[0]?.valor)*100*percentual/100)*Number(item.quantidade);
    if(!percentual||centavos!==Math.round(Number(item.desconto)*100))negar('Desconto manual bloqueado. Confira as promoções desta loja.');
  }
}
module.exports={usuariosLoja,permissoes,validarDescontos};
