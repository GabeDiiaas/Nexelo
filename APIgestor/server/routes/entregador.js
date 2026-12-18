const router = require('express').Router();
const pool = require('../database');
const { obterSessao } = require('../session');
const { resumoDescontoPedido } = require('../utils/cupons');
const { verificarCodigoEntrega } = require('../utils/codigoEntrega');
const idValido = valor => /^[1-9]\d{0,17}$/.test(String(valor || ''));

async function autorizar(req,res,next) {
  const usuario=obterSessao(req)?.usuario;
  if(!usuario?.id)return res.status(401).json({mensagem:'Sessão não encontrada.'});
  if(!idValido(req.params.empresa))return res.status(400).json({mensagem:'Empresa inválida.'});
  try {
    const result=await pool.query(`SELECT u.id,
      (u.cod_perfil=1 OR f.cod_fun::text IN ('0','1') OR UPPER(COALESCE(f.nome,''))='ADMINISTRADOR') AS administrador,
      EXISTS(SELECT 1 FROM usuarios_permissoes up JOIN telas t ON t.id=up.cod_tela WHERE up.cod_usu=u.cod_usu AND t.cod_tela::text='20' AND (up.cod_emp=$2 OR up.cod_emp IS NULL) AND (t.cod_emp=$2 OR t.cod_emp IS NULL) AND up.visualizar) AS visualizar,
      EXISTS(SELECT 1 FROM usuarios_permissoes up JOIN telas t ON t.id=up.cod_tela WHERE up.cod_usu=u.cod_usu AND t.cod_tela::text='20' AND (up.cod_emp=$2 OR up.cod_emp IS NULL) AND (t.cod_emp=$2 OR t.cod_emp IS NULL) AND up.inserir) AS inserir,
      EXISTS(SELECT 1 FROM usuarios_permissoes up JOIN telas t ON t.id=up.cod_tela WHERE up.cod_usu=u.cod_usu AND t.cod_tela::text='20' AND (up.cod_emp=$2 OR up.cod_emp IS NULL) AND (t.cod_emp=$2 OR t.cod_emp IS NULL) AND up.editar) AS editar
      FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil WHERE u.id=$1 AND
      (EXISTS(SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$2) OR (u.cod_emp=$2 AND NOT EXISTS(SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu)))`,[usuario.id,req.params.empresa]);
    const acesso=result.rows[0];if(!acesso||(!acesso.administrador&&!acesso.visualizar))return res.status(403).json({mensagem:'Você não tem acesso à tela Entregador nesta empresa.'});
    req.entregador=acesso;return next();
  } catch(erro){console.error('Acesso do entregador:',erro);return res.status(500).json({mensagem:'Não foi possível validar o acesso.'});}
}
router.use('/:empresa',autorizar);
router.delete('/:empresa/historico',async(req,res)=>{
  if(!req.entregador.administrador)return res.status(403).json({mensagem:'Somente administradores podem limpar o histórico.'});
  try {
    const result=await pool.query(
      "DELETE FROM app_web_entregas WHERE cod_emp=$1 AND entregador_id=$2 AND status IN ('CONCLUIDA','CANCELADA')",
      [req.params.empresa,req.entregador.id]
    );
    return res.json({total:result.rowCount});
  } catch(erro){
    console.error('Limpeza do histórico de entregas:',erro);
    return res.status(500).json({mensagem:'Não foi possível limpar o histórico de entregas.'});
  }
});
router.get('/:empresa',async(req,res)=>{
  try {
    res.set('Cache-Control','no-store, private');
    const [disponiveis,minhas,resumo]=await Promise.all([
      pool.query(`SELECT p.id,p.cliente_nome,p.endereco_entrega,p.bairro_entrega,p.taxa_entrega,p.status,p.criado_em,p.itens,p.total FROM app_web_pedidos p WHERE p.cod_emp=$1 AND p.tipo_entrega='ENTREGA' AND p.status IN ('APROVADO','PREPARO','PRONTO') AND NOT EXISTS (SELECT 1 FROM app_web_entregas e WHERE e.pedido_id=p.id) ORDER BY p.criado_em,p.id`,[req.params.empresa]),
      pool.query(`SELECT e.id,e.pedido_id,e.pedido_numero,e.cliente_nome,e.telefone,e.endereco_entrega,e.bairro_entrega,e.taxa,e.status,e.aceita_em,e.finalizada_em,to_jsonb(e)->>'chegada_em' AS chegada_em,p.itens,p.total,p.status AS pedido_status,(p.codigo_entrega_hash IS NOT NULL) AS exige_codigo_entrega FROM app_web_entregas e LEFT JOIN app_web_pedidos p ON p.id=e.pedido_id WHERE e.cod_emp=$1 AND e.entregador_id=$2 ORDER BY e.aceita_em DESC LIMIT 200`,[req.params.empresa,req.entregador.id]),
      pool.query(`SELECT COUNT(*) FILTER (WHERE status='CONCLUIDA') AS concluidas,COALESCE(SUM(taxa) FILTER (WHERE status='CONCLUIDA'),0) AS ganhos,COUNT(*) FILTER (WHERE status IN ('ACEITA','EM_ROTA') AND pedido_id IS NOT NULL) AS em_andamento,COALESCE(SUM(taxa) FILTER (WHERE status IN ('ACEITA','EM_ROTA') AND pedido_id IS NOT NULL),0) AS previsto FROM app_web_entregas WHERE cod_emp=$1 AND entregador_id=$2`,[req.params.empresa,req.entregador.id])
    ]);
    return res.json({disponiveis:disponiveis.rows.map(resumoDescontoPedido),minhas:minhas.rows.map(resumoDescontoPedido),resumo:resumo.rows[0],pode_limpar:Boolean(req.entregador.administrador),pode_aceitar:Boolean(req.entregador.administrador||req.entregador.inserir),pode_atualizar:Boolean(req.entregador.administrador||req.entregador.editar)});
  }catch(erro){console.error('Listar entregas:',erro);return res.status(500).json({mensagem:'Não foi possível carregar as entregas. Verifique a instalação do banco.'})}
});
router.post('/:empresa/:pedido/aceitar',async(req,res)=>{
  if(!req.entregador.administrador&&!req.entregador.inserir)return res.status(403).json({mensagem:'Você não tem permissão para aceitar entregas.'});
  if(!idValido(req.params.pedido))return res.status(400).json({mensagem:'Pedido inválido.'});
  let client;try{client=await pool.connect();await client.query('BEGIN');
    const pedido=await client.query(`SELECT id,cod_emp,cliente_nome,telefone,endereco_entrega,bairro_entrega,taxa_entrega,status,tipo_entrega FROM app_web_pedidos WHERE id=$1 AND cod_emp=$2 FOR UPDATE`,[req.params.pedido,req.params.empresa]);const p=pedido.rows[0];
    if(!p||p.tipo_entrega!=='ENTREGA'||!['APROVADO','PREPARO','PRONTO'].includes(p.status)||!p.endereco_entrega){await client.query('ROLLBACK');return res.status(409).json({mensagem:'Este pedido não está disponível para entrega.'})}
    const gravada=await client.query(`INSERT INTO app_web_entregas(cod_emp,pedido_id,pedido_numero,entregador_id,cliente_nome,telefone,endereco_entrega,taxa,bairro_entrega) VALUES($1,$2,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(pedido_id) DO NOTHING RETURNING id`,[req.params.empresa,p.id,req.entregador.id,p.cliente_nome,p.telefone,p.endereco_entrega,p.taxa_entrega,p.bairro_entrega??null]);
    if(!gravada.rowCount){await client.query('ROLLBACK');return res.status(409).json({mensagem:'Outro entregador já aceitou este pedido.'})}
    await client.query('COMMIT');return res.json({mensagem:'Entrega aceita com sucesso.'});
  }catch(erro){if(client)await client.query('ROLLBACK').catch(()=>{});console.error('Aceitar entrega:',erro);return res.status(500).json({mensagem:'Não foi possível aceitar a entrega.'})}finally{client?.release()}
});
router.post('/:empresa/:pedido/localizacao',async(req,res)=>{
  if(!req.entregador.administrador&&!req.entregador.editar)return res.status(403).json({mensagem:'Sem permissão para compartilhar localização.'});
  const {latitude,longitude,precisao}=req.body||{};
  if(!idValido(req.params.pedido)||typeof latitude!=='number'||!Number.isFinite(latitude)||latitude < -90||latitude > 90||typeof longitude!=='number'||!Number.isFinite(longitude)||longitude < -180||longitude > 180||typeof precisao!=='number'||!Number.isFinite(precisao)||precisao<0)return res.status(400).json({mensagem:'Localização inválida.'});
  try{const result=await pool.query(`INSERT INTO app_web_localizacao(pedido_id,latitude,longitude,precisao,atualizado_em)
    SELECT p.id,$4,$5,$6,CURRENT_TIMESTAMP FROM app_web_pedidos p JOIN app_web_entregas e ON e.pedido_id=p.id
    WHERE p.id=$1 AND p.cod_emp=$2 AND e.entregador_id=$3 AND p.status='SAIU_ENTREGA' AND e.status='EM_ROTA'
    ON CONFLICT(pedido_id) DO UPDATE SET latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,precisao=EXCLUDED.precisao,atualizado_em=EXCLUDED.atualizado_em RETURNING pedido_id`,[req.params.pedido,req.params.empresa,req.entregador.id,latitude,longitude,precisao]);
    if(!result.rowCount)return res.status(409).json({mensagem:'Esta entrega não está em rota ou não pertence a você.'});return res.json({sucesso:true});
  }catch(erro){console.error('Localização da entrega:',erro);return res.status(500).json({mensagem:'Não foi possível salvar a localização. Verifique a instalação do rastreamento.'})}
});
router.post('/:empresa/:pedido/:acao',async(req,res)=>{
  if(!req.entregador.administrador&&!req.entregador.editar)return res.status(403).json({mensagem:'Você não tem permissão para atualizar entregas.'});
  const {acao,pedido,empresa}=req.params;if(!idValido(pedido)||!['sair','chegar','entregar'].includes(acao))return res.status(400).json({mensagem:'Operação inválida.'});
  let client;try{client=await pool.connect();await client.query('BEGIN');
    const resultado=await client.query(`SELECT p.status,p.codigo_entrega_hash,p.codigo_entrega_tentativas,p.codigo_entrega_bloqueado_ate,(p.codigo_entrega_bloqueado_ate>CURRENT_TIMESTAMP) AS bloqueado,e.id AS entrega_id,e.status AS entrega_status FROM app_web_pedidos p JOIN app_web_entregas e ON e.pedido_id=p.id WHERE p.id=$1 AND p.cod_emp=$2 AND e.entregador_id=$3 FOR UPDATE OF p,e`,[pedido,empresa,req.entregador.id]);const atual=resultado.rows[0];
    const etapaValida = acao==='sair' ? atual?.status==='PRONTO' : atual?.status==='SAIU_ENTREGA';
    if(!atual||!etapaValida||!['ACEITA','EM_ROTA'].includes(atual.entrega_status)||(acao==='chegar'&&atual.entrega_status!=='EM_ROTA')){await client.query('ROLLBACK');return res.status(409).json({mensagem:'A entrega não está nessa etapa. Atualize a lista.'})}
    if(acao==='chegar'){
      const result = await client.query('UPDATE app_web_entregas SET chegada_em=COALESCE(chegada_em,CURRENT_TIMESTAMP) WHERE id=$1 RETURNING chegada_em',[atual.entrega_id]);
      await client.query('COMMIT');
      return res.json({mensagem:'Chegada confirmada. O aviso está disponível no acompanhamento do cliente.',chegada_em:result.rows[0].chegada_em});
    }
    if(acao==='entregar'&&atual.codigo_entrega_hash){
      if(atual.bloqueado){await client.query('ROLLBACK');return res.status(429).json({mensagem:'Muitas tentativas. Aguarde 15 minutos.'})}
      const codigo=req.body?.codigo_entrega;if(typeof codigo!=='string'||!/^\d{4}$/.test(codigo)){await client.query('ROLLBACK');return res.status(400).json({mensagem:'Informe o código de entrega de quatro dígitos.'})}
      if(!await verificarCodigoEntrega(codigo,atual.codigo_entrega_hash)){const tentativas=atual.codigo_entrega_bloqueado_ate?1:Number(atual.codigo_entrega_tentativas)+1;await client.query("UPDATE app_web_pedidos SET codigo_entrega_tentativas=$2,codigo_entrega_bloqueado_ate=CASE WHEN $2::integer>=5 THEN CURRENT_TIMESTAMP+INTERVAL '15 minutes' ELSE NULL END WHERE id=$1",[pedido,tentativas]);await client.query('COMMIT');return res.status(tentativas>=5?429:400).json({mensagem:tentativas>=5?'Muitas tentativas. Aguarde 15 minutos.':'Código de entrega incorreto.'})}
    }
    await client.query('UPDATE app_web_pedidos SET status=$2,atualizado_em=CURRENT_TIMESTAMP,codigo_entrega_tentativas=0,codigo_entrega_bloqueado_ate=NULL WHERE id=$1',[pedido,acao==='sair'?'SAIU_ENTREGA':'ENTREGUE']);
    await client.query('UPDATE app_web_entregas SET status=$2::varchar,finalizada_em=CASE WHEN $2::varchar=\'CONCLUIDA\' THEN CURRENT_TIMESTAMP ELSE finalizada_em END WHERE id=$1',[atual.entrega_id,acao==='sair'?'EM_ROTA':'CONCLUIDA']);
    await client.query('COMMIT');return res.json({mensagem:acao==='sair'?'Entrega em rota.':'Entrega concluída.'});
  }catch(erro){if(client)await client.query('ROLLBACK').catch(()=>{});console.error('Atualizar entrega:',erro);return res.status(500).json({mensagem:'Não foi possível atualizar a entrega.'})}finally{client?.release()}
});
module.exports=router;
