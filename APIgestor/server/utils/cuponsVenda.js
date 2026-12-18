const pool=require('../database');
async function carregarCupons(empresa, canal, db=pool) {
  const canalHabilitado = canal === 'pdv' ? '(c.app_web OR c.vender)' : canal === 'web' ? 'c.app_web' : 'c.vender';
  try { return (await db.query(`SELECT COALESCE(cp.produto_id,c.produto_id) AS produto_id,COALESCE(cs.servico_id,c.servico_id) AS servico_id,c.id,COALESCE((to_jsonb(c)->>'destaque_vitrine')::boolean,false) AS destaque_vitrine,COALESCE((to_jsonb(c)->>'geral')::boolean,false) AS geral,c.codigo,c.percentual,c.nome,to_char(c.data_validade,'YYYY-MM-DD') AS data_validade FROM cupons c LEFT JOIN cupom_produtos cp ON cp.cupom_id=c.id AND c.produto_id IS NOT NULL LEFT JOIN cupom_servicos cs ON cs.cupom_id=c.id AND c.servico_id IS NOT NULL WHERE c.cod_emp=$1 AND c.ativo AND ${canalHabilitado} AND (c.data_validade IS NULL OR c.data_validade >= (CURRENT_TIMESTAMP AT TIME ZONE 'America/Fortaleza')::date)`, [empresa])).rows; }
  catch (erro) { if (!['42P01', '42703'].includes(erro.code)) throw erro; }
  try { return (await db.query(`SELECT COALESCE(cp.produto_id,c.produto_id) AS produto_id,c.codigo,c.percentual,c.nome,to_char(c.data_validade,'YYYY-MM-DD') AS data_validade FROM cupons c LEFT JOIN cupom_produtos cp ON cp.cupom_id=c.id WHERE c.cod_emp=$1 AND c.ativo AND ${canalHabilitado} AND (c.data_validade IS NULL OR c.data_validade >= (CURRENT_TIMESTAMP AT TIME ZONE 'America/Fortaleza')::date)`, [empresa])).rows; }
  catch (erro) { if (erro.code === '42P01') { try { return (await db.query(`SELECT produto_id,codigo,percentual,nome,to_char(data_validade,'YYYY-MM-DD') AS data_validade FROM cupons c WHERE cod_emp=$1 AND ativo AND ${canalHabilitado} AND (data_validade IS NULL OR data_validade >= (CURRENT_TIMESTAMP AT TIME ZONE 'America/Fortaleza')::date)`, [empresa])).rows; } catch (fallback) { if(fallback.code==='42P01')return []; throw fallback; } } throw erro; }
}

module.exports=carregarCupons;
