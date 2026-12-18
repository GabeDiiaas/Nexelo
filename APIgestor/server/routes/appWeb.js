const router = require('express').Router();
const { randomUUID } = require('node:crypto');
const pool = require('../database');
const exigirAdministrador = require('../middleware/exigirAdministrador');
const { obterSessao } = require('../session');
const { validarPagamentoPedido, validarFormasPagamento } = require('../utils/pagamentoPedido');
const { statusAnteriorPermitido } = require('../utils/statusPedido');
const { criarCodigoEntrega, verificarCodigoEntrega } = require('../utils/codigoEntrega');
const { criarAcompanhamento, hashAcompanhamento } = require('../utils/acompanhamentoPedido');
const { validarHorarios, validarAgendamentoPermitido, lojaAberta } = require('../utils/horariosAppWeb');
const { calcularDescontos, cupomSeAplica, resumoDescontoPedido } = require('../utils/cupons');
const { validarEntrega } = require('../utils/dadosEntrega');
const { obterBairro } = require('../utils/bairrosEntrega');
const { observacaoItemWeb } = require('../utils/observacaoItemWeb');
const exigirCredencial = require('../middleware/exigirCredencial');

const carregarCupons=require('../utils/cuponsVenda');
const {permissoes,usuariosLoja}=require('../utils/gerenciador');
const empresaValida = valor => /^[1-9]\d{0,17}$/.test(String(valor || ''));
const camposPedido='id,cod_emp,cliente_nome,telefone,observacao,itens,total,status,criado_em,atualizado_em,forma_pagamento,troco_para,pix_informado_pago,agendado_para,tipo_entrega,endereco_entrega,bairro_entrega,taxa_entrega,(codigo_entrega_hash IS NOT NULL) AS exige_codigo_entrega';
const chaveClientePedido="cod_emp,lower(trim(cliente_nome)),COALESCE(NULLIF(regexp_replace(telefone,'[^0-9]','','g'),''),lower(trim(telefone)))";
const camposPedidoComContagem=`${camposPedido},ROW_NUMBER() OVER (PARTITION BY ${chaveClientePedido} ORDER BY criado_em,id) AS numero_pedido_cliente,COUNT(*) OVER (PARTITION BY ${chaveClientePedido}) AS total_pedidos_cliente,(SELECT u.nome FROM app_web_entregas e JOIN usuarios u ON u.id=e.entregador_id WHERE e.pedido_id=app_web_pedidos.id) AS entregador_nome,(SELECT to_jsonb(e)->>'chegada_em' FROM app_web_entregas e WHERE e.pedido_id=app_web_pedidos.id) AS chegada_em`;
async function acesso(req, res, next) {
  try {
    const codEmp = String(req.params.empresa || '');
    if (!empresaValida(codEmp)) return res.status(400).json({ mensagem: 'Empresa inválida.' });
    const usuario = obterSessao(req)?.usuario;
    const resultado = await pool.query(`SELECT 1 FROM usuarios u WHERE u.id=$1 AND
      (EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$2)
       OR (u.cod_emp=$2 AND NOT EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu)))`, [usuario.id, codEmp]);
    if (!resultado.rowCount) return res.status(403).json({ mensagem: 'Você não tem acesso a esta empresa.' });
    return next();
  } catch (erro) { console.error('App Web: acesso', erro); return res.status(500).json({ mensagem: 'Não foi possível verificar o acesso.' }); }
}
const falha = (res, erro) => {
  console.error('App Web:', erro);
  if (erro.code === '42P01') return res.status(500).json({ mensagem: 'Uma tabela necessária ao App Web não existe no banco. Verifique as tabelas e execute os scripts de instalação.' });
  if (erro.code === '42501') return res.status(500).json({ mensagem: 'A API não tem permissão para acessar os dados do App Web.' });
  return res.status(500).json({ mensagem: 'Não foi possível acessar os dados do App Web. Consulte o registro da API.' });
};
function imagemPublica(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) return null;
  const tipo=buffer.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))?'image/png'
    :buffer[0]===0xff&&buffer[1]===0xd8?'image/jpeg'
    :buffer.subarray(0,4).toString()==='GIF8'?'image/gif'
    :buffer.subarray(0,4).toString()==='RIFF'&&buffer.subarray(8,12).toString()==='WEBP'?'image/webp':null;
  return tipo?`data:${tipo};base64,${buffer.toString('base64')}`:null;
}
const camposCatalogoProprio = 'id,nome,descricao,categoria,valor,estoque,ativo,imagem';
const produtoCatalogo = produto => ({ ...produto, imagem: imagemPublica(produto.imagem), tipo: 'produto' });
async function produtosCatalogoProprio(empresa) {
  try {
    const result=await pool.query(`SELECT ${camposCatalogoProprio} FROM app_web_catalogo WHERE cod_emp=$1 AND ativo ORDER BY nome,id`,[empresa]);
    return result.rows.map(produtoCatalogo);
  } catch (erro) {
    if(erro.code==='42P01')return [];
    throw erro;
  }
}
async function catalogo(codEmp, config, publico=false) {
  const [produtos, servicos] = await Promise.all([
    publico&&config.somente_catalogo_proprio===true?{rows:[]}:pool.query(`SELECT p.id,p.nome,p.descricao,p.imagem,p.preco_venda AS valor,c.nome AS categoria,
      CASE WHEN p.cod_emp=$1 THEN p.estoque ELSE pe.estoque END AS estoque
      FROM produtos p LEFT JOIN produtos_empresas pe ON pe.cod_prod=p.id AND pe.cod_emp=$1 AND pe.ativo=TRUE
      LEFT JOIN categorias c ON c.cod_emp=p.cod_emp AND c.cod_categoria=p.cod_categoria
      WHERE p.ativo=TRUE AND (p.cod_emp=$1 OR pe.id IS NOT NULL) AND p.id::text=ANY($2::text[]) ORDER BY array_position($2::text[],p.id::text)`, [codEmp, config.produtos]),
    pool.query(`SELECT s.id,s.nome,s.descricao,s.valor,c.nome AS categoria FROM servicos s
      LEFT JOIN categorias c ON c.cod_emp=s.cod_emp AND c.cod_categoria=s.cod_categoria
      WHERE s.ativo=TRUE AND (s.cod_emp=$1 OR EXISTS (SELECT 1 FROM servicos_empresas se WHERE se.cod_servico=s.id AND se.cod_emp=$1 AND se.ativo=TRUE))
      AND s.id::text=ANY($2::text[]) ORDER BY array_position($2::text[],s.id::text)`, [codEmp, config.servicos]),
  ]);
  const catalogoProprio=publico?await produtosCatalogoProprio(codEmp):[];
  return [...catalogoProprio,...produtos.rows.map(produtoCatalogo),...servicos.rows.map(s=>({...s,tipo:'servico'}))];
}
router.get('/publico/:empresa', async (req,res)=>{
  if (!empresaValida(req.params.empresa)) return res.status(400).json({mensagem:'Empresa inválida.'});
  try { const result=await pool.query(`SELECT c.titulo,c.descricao,c.cor,c.ativo,c.produtos,c.servicos,(to_jsonb(c)->>'somente_catalogo_proprio')::boolean AS somente_catalogo_proprio,c.instagram,c.facebook,c.whatsapp,c.horario,c.horarios_semanais,c.endereco,c.aceita_troco,c.aceita_agendamento,c.taxa_entrega,c.aceita_entregas,to_jsonb(c)->'formas_pagamento' AS formas_pagamento,e.imagem,e.logo_url FROM app_web_config c JOIN empresa e ON e.id_empresa=c.cod_emp WHERE c.cod_emp=$1 AND e.ativo IS NOT FALSE`,[req.params.empresa]);
    const config=result.rows[0]; if(!config?.ativo)return res.status(404).json({mensagem:'Esta loja ainda não está disponível.'});
    let imagemVitrine=null,posicaoX=50,posicaoY=50,zoom=100;
    try { const imagem=await pool.query('SELECT imagem,posicao_x,posicao_y,zoom FROM public.imagem WHERE cod_emp=$1',[req.params.empresa]);imagemVitrine=imagemPublica(imagem.rows[0]?.imagem);posicaoX=imagem.rows[0]?.posicao_x??50;posicaoY=imagem.rows[0]?.posicao_y??50;zoom=imagem.rows[0]?.zoom??100; }
    catch(erro) { if(erro.code==='42703'){const imagem=await pool.query('SELECT imagem FROM public.imagem WHERE cod_emp=$1',[req.params.empresa]);imagemVitrine=imagemPublica(imagem.rows[0]?.imagem)}else if(erro.code!=='42P01')throw erro; }
    const itens=await catalogo(req.params.empresa,config,true),cupons=await carregarCupons(req.params.empresa,'web');
    const bairros=config.aceita_entregas?(await pool.query('SELECT id,nome,taxa FROM public.app_web_bairros WHERE cod_emp=$1 AND ativo=TRUE ORDER BY nome,id',[req.params.empresa])).rows:[];
    return res.json({config:{titulo:config.titulo,descricao:config.descricao,cor:config.cor,instagram:config.instagram,facebook:config.facebook,whatsapp:config.whatsapp,horario:config.horario,horarios_semanais:config.horarios_semanais,endereco:config.endereco,aceita_troco:config.aceita_troco,aceita_agendamento:config.aceita_agendamento,taxa_entrega:config.taxa_entrega,aceita_entregas:config.aceita_entregas,formas_pagamento:validarFormasPagamento(config.formas_pagamento??undefined),logo:imagemVitrine||imagemPublica(config.imagem)||config.logo_url||null,posicao_x:posicaoX,posicao_y:posicaoY,zoom},itens:calcularDescontos(itens,cupons),bairros,promocoes:cupons.filter(c=>itens.some(item=>cupomSeAplica(item,c)))});
  } catch(erro){return falha(res,erro)}
});
router.post('/publico/:empresa/cupom', async(req,res)=>{
  if(!empresaValida(req.params.empresa)||!Array.isArray(req.body?.itens)||req.body.itens.length>50)return res.status(400).json({mensagem:'Carrinho inválido.'});
  try{const config=(await pool.query('SELECT * FROM app_web_config WHERE cod_emp=$1',[req.params.empresa])).rows[0];if(!config?.ativo)return res.status(404).json({mensagem:'Loja indisponível.'});
    const itens=(await catalogo(req.params.empresa,config,true)).filter(p=>req.body.itens.some(i=>i.tipo===p.tipo&&String(i.id)===String(p.id)));
    return res.json({itens:calcularDescontos(itens,await carregarCupons(req.params.empresa,'web'),req.body.cupom)});
  }catch(erro){if(erro.code)return falha(res,erro);return res.status(400).json({mensagem:erro.message});}
});
router.post('/publico/:empresa/pedidos', async (req,res)=>{
  if (!empresaValida(req.params.empresa)) return res.status(400).json({mensagem:'Empresa inválida.'});
  const nome=String(req.body?.nome||'').trim(),telefone=String(req.body?.telefone||'').trim(),observacao=String(req.body?.observacao||'').trim(), itens=req.body?.itens;
  if(!nome||nome.length>120||telefone.length<8||telefone.length>30||observacao.length>1000||!Array.isArray(itens)||!itens.length||itens.length>50)return res.status(400).json({mensagem:'Informe nome, telefone e itens válidos.'});
  try { const result=await pool.query('SELECT * FROM app_web_config WHERE cod_emp=$1 AND EXISTS (SELECT 1 FROM empresa WHERE id_empresa=$1 AND ativo IS NOT FALSE)',[req.params.empresa]);const config=result.rows[0];if(!config?.ativo)return res.status(404).json({mensagem:'Esta loja não está disponível.'});
    if(!lojaAberta(config.horarios_semanais))return res.status(403).json({mensagem:'A loja está fechada no momento e não está recebendo pedidos.'});
    let disponiveis=await catalogo(req.params.empresa,config,true); const vistos=new Set(), linhas=[];let centavos=0;
    try { disponiveis=calcularDescontos(disponiveis.filter(p=>itens.some(i=>i.tipo===p.tipo&&String(i.id)===String(p.id))),await carregarCupons(req.params.empresa,'web'),req.body?.cupom); } catch(erro) { return res.status(400).json({mensagem:erro.message}); }
    for(const item of itens){const chave=`${item.tipo}:${item.id}`,q=Number(item.quantidade);if(vistos.has(chave)||!Number.isInteger(q)||q<1||q>99)return res.status(400).json({mensagem:'Quantidade ou item inválido.'});vistos.add(chave);
      const produto=disponiveis.find(p=>p.tipo===item.tipo&&String(p.id)===String(item.id));if(!produto||(produto.tipo==='produto'&&Number(produto.estoque)<q))return res.status(400).json({mensagem:'Um dos itens não está disponível na quantidade solicitada.'});
      let observacaoItem;try{observacaoItem=observacaoItemWeb(item.observacao)}catch(erro){return res.status(400).json({mensagem:erro.message})}
      const preco=Math.round(Number(produto.valor)*100);centavos+=preco*q;linhas.push({id:String(produto.id),tipo:produto.tipo,nome:produto.nome,quantidade:q,valor:preco/100,preco_original:produto.preco_original,desconto_percentual:produto.desconto_percentual,...(observacaoItem?{observacao:observacaoItem}:{})});}
    let bairro=null;
    if(req.body?.tipo_entrega==='ENTREGA'){
      try{bairro=await obterBairro(pool,req.params.empresa,req.body?.bairro_id)}catch(erro){if(erro.code)return falha(res,erro);return res.status(400).json({mensagem:erro.message})}
    }
    let entrega;try{entrega=validarEntrega(req.body,bairro?.taxa??0,config.aceita_entregas)}catch(erro){return res.status(400).json({mensagem:erro.message})}centavos+=entrega.taxaCentavos;
    if(req.body?.total_esperado!==undefined&&Math.round(Number(req.body.total_esperado)*100)!==centavos)return res.status(409).json({mensagem:'O valor do pedido mudou. Atualize a página e confira os preços antes de enviar.'});
    let agendadoPara;
    try{agendadoPara=validarAgendamentoPermitido(req.body?.agendado_para,config.horarios_semanais,config.aceita_agendamento)}catch(erro){return res.status(400).json({mensagem:erro.message})}
    let pagamento;
    try{pagamento=validarPagamentoPedido(req.body,config.aceita_troco,centavos,config.formas_pagamento??undefined)}catch(erro){return res.status(400).json({mensagem:erro.message})}
    if(req.body?.quer_codigo!==undefined&&typeof req.body.quer_codigo!=='boolean')return res.status(400).json({mensagem:'Opção de código inválida.'});
    const codigo=req.body?.quer_codigo?await criarCodigoEntrega():null, acompanhamento=criarAcompanhamento();
    const parametros=[req.params.empresa,nome,telefone,observacao,JSON.stringify(linhas),(centavos/100).toFixed(2),pagamento.forma,pagamento.trocoPara,codigo?.hash||null,acompanhamento.hash,pagamento.forma==='PIX'&&req.body.pix_informado_pago===true,agendadoPara,entrega.tipo,entrega.endereco,(entrega.taxaCentavos/100).toFixed(2),bairro?.nome??null,config.aprovar_pedidos_automaticamente===true?'APROVADO':'PENDENTE'];
    const inserirPedido='INSERT INTO app_web_pedidos (cod_emp,cliente_nome,telefone,observacao,itens,total,forma_pagamento,troco_para,codigo_entrega_hash,acompanhamento_hash,pix_informado_pago,agendado_para,tipo_entrega,endereco_entrega,taxa_entrega,bairro_entrega,status) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id';
    const tabelaClientes=(await pool.query("SELECT to_regclass('public.app_web_clientes') AS tabela")).rows[0].tabela;
    const pedido=await pool.query(tabelaClientes?`WITH pedido AS (${inserirPedido}), cliente AS (
      INSERT INTO public.app_web_clientes (cod_emp,nome,telefone,nome_normalizado,telefone_normalizado)
      SELECT $1::bigint,$2::text,$3::text,lower(trim($2::text)),COALESCE(NULLIF(regexp_replace($3::text,'[^0-9]','','g'),''),lower(trim($3::text))) FROM pedido
      ON CONFLICT (cod_emp,nome_normalizado,telefone_normalizado) DO UPDATE SET nome=EXCLUDED.nome,telefone=EXCLUDED.telefone,atualizado_em=CURRENT_TIMESTAMP
    ) SELECT id FROM pedido`:inserirPedido,parametros);
    res.set('Cache-Control','no-store');
    return res.status(201).json({id:pedido.rows[0].id,mensagem:config.aprovar_pedidos_automaticamente===true?'Pedido aprovado automaticamente.':'Pedido enviado para análise.',status:config.aprovar_pedidos_automaticamente===true?'APROVADO':'PENDENTE',preparo_minutos:config.preparo_minutos??null,chave_acompanhamento:acompanhamento.token,...(codigo?{codigo_entrega:codigo.codigo}:{})});
  }catch(erro){return falha(res,erro)}
});
router.get('/publico/:empresa/pedidos/:id',async(req,res)=>{
  res.set('Cache-Control','no-store');
  const hash=hashAcompanhamento(req.get('X-Acompanhamento'));
  if(!empresaValida(req.params.empresa)||!empresaValida(req.params.id)||!hash)return res.status(404).json({mensagem:'Pedido não encontrado.'});
  try{
    const result=await pool.query(`SELECT p.id,p.status,p.criado_em,p.atualizado_em,p.cliente_nome,p.telefone,p.itens,p.total,p.taxa_entrega,p.tipo_entrega,to_jsonb(e)->>'chegada_em' AS chegada_em,
      (SELECT COUNT(*) FROM app_web_pedidos outro WHERE outro.cod_emp=p.cod_emp
       AND lower(trim(outro.cliente_nome))=lower(trim(p.cliente_nome))
       AND COALESCE(NULLIF(regexp_replace(outro.telefone,'[^0-9]','','g'),''),lower(trim(outro.telefone)))=
           COALESCE(NULLIF(regexp_replace(p.telefone,'[^0-9]','','g'),''),lower(trim(p.telefone)))) AS total_pedidos_cliente
      FROM app_web_pedidos p LEFT JOIN app_web_entregas e ON e.pedido_id=p.id AND e.cod_emp=p.cod_emp
      WHERE p.cod_emp=$1 AND p.id=$2 AND p.acompanhamento_hash=$3`,[req.params.empresa,req.params.id,hash]);
    if(!result.rowCount)return res.status(404).json({mensagem:'Pedido não encontrado.'});
    return res.json({pedido:resumoDescontoPedido(result.rows[0])});
  }catch(erro){return falha(res,erro)}
});
router.post('/publico/:empresa/pedidos/:id/cancelar', async(req,res)=>{
  res.set('Cache-Control','no-store');
  const {empresa,id}=req.params;
  const hash=hashAcompanhamento(req.get('X-Acompanhamento'));
  if(!empresaValida(empresa)||!empresaValida(id)||!hash)return res.status(404).json({mensagem:'Pedido não encontrado.'});

  let client;
  try {
    client=await pool.connect();
    await client.query('BEGIN');
    const result=await client.query(
      'SELECT status,atualizado_em FROM app_web_pedidos WHERE cod_emp=$1 AND id=$2 AND acompanhamento_hash=$3 FOR UPDATE',
      [empresa,id,hash],
    );
    const pedido=result.rows[0];
    if(!pedido||!['PENDENTE','APROVADO','CANCELADO'].includes(pedido.status)){
      await client.query('ROLLBACK');
      return pedido
        ? res.status(409).json({mensagem:'O pedido só pode ser cancelado antes do início do preparo.'})
        : res.status(404).json({mensagem:'Pedido não encontrado.'});
    }
    if(pedido.status==='CANCELADO'){
      await client.query('COMMIT');
      return res.json({pedido});
    }
    const atualizado=await client.query(
      "UPDATE app_web_pedidos SET status='CANCELADO',atualizado_em=CURRENT_TIMESTAMP WHERE cod_emp=$1 AND id=$2 RETURNING status,atualizado_em",
      [empresa,id],
    );
    await client.query(
      "UPDATE app_web_entregas SET status='CANCELADA' WHERE cod_emp=$1 AND pedido_id=$2 AND status='ACEITA'",
      [empresa,id],
    );
    await client.query('COMMIT');
    return res.json({pedido:atualizado.rows[0]});
  } catch(erro) {
    if(client)await client.query('ROLLBACK').catch(()=>{});
    return falha(res,erro);
  } finally {
    client?.release();
  }
});
router.get('/publico/:empresa/pedidos/:id/localizacao',async(req,res)=>{
  res.set('Cache-Control','no-store');const hash=hashAcompanhamento(req.get('X-Acompanhamento'));
  if(!empresaValida(req.params.empresa)||!empresaValida(req.params.id)||!hash)return res.status(404).json({mensagem:'Pedido não encontrado.'});
  try{const result=await pool.query(`SELECT l.latitude,l.longitude,l.precisao,l.atualizado_em FROM app_web_pedidos p LEFT JOIN app_web_localizacao l ON l.pedido_id=p.id WHERE p.cod_emp=$1 AND p.id=$2 AND p.acompanhamento_hash=$3 AND p.status='SAIU_ENTREGA'`,[req.params.empresa,req.params.id,hash]);if(!result.rowCount)return res.status(404).json({mensagem:'Rastreamento indisponível.'});return res.json({localizacao:result.rows[0].latitude==null?null:result.rows[0]})}catch(erro){return falha(res,erro)}
});
router.get('/vender/:empresa/cupons',(req,res,next)=>obterSessao(req)?.usuario?next():res.status(401).json({mensagem:'Sessão não encontrada.'}),acesso,async(req,res)=>{try{
  const regras=await permissoes(pool,req.params.empresa,obterSessao(req).usuario.id);
  const cupons=await carregarCupons(req.params.empresa,req.query.canal==='pdv'?'pdv':'vender');
  res.set('Cache-Control','no-store');
  return res.json({permissoes:regras,cupons:cupons.filter(c=>!c.codigo||regras.cupom)})}catch(erro){return falha(res,erro)}});
router.get('/vender/:empresa/bairros',(req,res,next)=>obterSessao(req)?.usuario?next():res.status(401).json({mensagem:'Sessão não encontrada.'}),acesso,async(req,res)=>{
  res.set('Cache-Control','no-store');
  try{
    const result=await pool.query('SELECT id,nome,taxa FROM public.app_web_bairros WHERE cod_emp=$1 AND ativo=TRUE ORDER BY nome,id',[req.params.empresa]);
    return res.json({bairros:result.rows});
  }catch(erro){return falha(res,erro)}
});
router.get('/clientes/:empresa',(req,res,next)=>obterSessao(req)?.usuario?next():res.status(401).json({mensagem:'Sessão não encontrada.'}),acesso,async(req,res)=>{
  try {
    const usuario=obterSessao(req).usuario;
    const permissao=await pool.query(`SELECT 1 FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil
      WHERE u.id=$1 AND (u.cod_perfil=1 OR f.cod_fun::text IN ('0','1') OR UPPER(COALESCE(f.nome,''))='ADMINISTRADOR'
        OR EXISTS (SELECT 1 FROM usuarios_permissoes up JOIN telas t ON t.id=up.cod_tela
                   WHERE up.cod_usu=u.cod_usu AND t.cod_tela::text='5' AND up.visualizar=TRUE))`,[usuario.id]);
    if(!permissao.rowCount)return res.status(403).json({mensagem:'Você não tem acesso aos clientes.'});
    const tabela=(await pool.query("SELECT to_regclass('public.app_web_clientes') AS tabela")).rows[0].tabela;
    if(!tabela)return res.status(503).json({mensagem:'Execute o script de instalação dos clientes do App Web.'});
    const resultado=await pool.query(`
      WITH clientes_empresa AS (
        SELECT id,nome,telefone,nome_normalizado,telefone_normalizado FROM public.app_web_clientes WHERE cod_emp=$1
      ), pedidos_por_cliente AS (
        SELECT lower(trim(cliente_nome)) AS nome_normalizado,
          COALESCE(NULLIF(regexp_replace(telefone,'[^0-9]','','g'),''),lower(trim(telefone))) AS telefone_normalizado,
          MAX(id) AS ultimo_pedido, MIN(cliente_nome) AS nome, MIN(telefone) AS telefone,
          COUNT(*) AS total, SUM(total) FILTER (WHERE status='ENTREGUE') AS gasto
        FROM public.app_web_pedidos WHERE cod_emp=$1 AND trim(telefone)<>'' AND trim(cliente_nome)<>''
        GROUP BY 1,2
      )
      SELECT COALESCE(c.id::text,'pedido-'||p.ultimo_pedido) AS id,
        COALESCE(c.nome,p.nome) AS nome,COALESCE(c.telefone,p.telefone) AS telefone,
        COALESCE(p.total,0) AS total_pedidos,COALESCE(p.gasto,0) AS gasto_pedidos
      FROM clientes_empresa c
      FULL JOIN pedidos_por_cliente p ON p.nome_normalizado=c.nome_normalizado AND p.telefone_normalizado=c.telefone_normalizado
      ORDER BY lower(COALESCE(c.nome,p.nome)),COALESCE(c.id,p.ultimo_pedido)`,[req.params.empresa]);
    return res.json({clientes:resultado.rows});
  }catch(erro){return falha(res,erro)}
});
router.use('/admin/:empresa',exigirAdministrador,acesso);
router.get('/admin/:empresa/gerenciador',async(req,res)=>{
  try{
    const result=await pool.query(usuariosLoja+' ORDER BY u.nome,u.id',[req.params.empresa]);
    res.set('Cache-Control','no-store').json({usuarios:result.rows});
  }catch(e){return falha(res,e)}
});
router.put('/admin/:empresa/gerenciador/:id',async(req,res)=>{
  const {cupom,desconto}=req.body||{};
  if(!empresaValida(req.params.id)||typeof cupom!=='boolean'||typeof desconto!=='boolean')
    return res.status(400).json({mensagem:'Confira o usuário e as permissões.'});
  try{
    const result=await pool.query(`INSERT INTO gerenciador_vendas(cod_emp,usuario_id,cupom,desconto)
      SELECT $1::bigint,id,$3::boolean,$4::boolean FROM (${usuariosLoja} AND u.id=$2) destino
      ON CONFLICT(cod_emp,usuario_id) DO UPDATE SET cupom=excluded.cupom,desconto=excluded.desconto
      RETURNING cupom,desconto`,[req.params.empresa,req.params.id,cupom,desconto]);
    if(!result.rowCount)return res.status(404).json({mensagem:'Usuário não encontrado nesta loja.'});
    res.json(result.rows[0]);
  }catch(e){return falha(res,e)}
});


function falhaCatalogo(res, erro) {
  if(['42P01','42703'].includes(erro.code))return res.status(503).json({mensagem:'Atualize o banco com database/app_web_catalogo.sql.'});
  return falha(res,erro);
}

router.get('/admin/:empresa/catalogo', async (req,res)=>{
  try {
    const {empresa}=req.params;
    const [produtos,config]=await Promise.all([
      pool.query(`SELECT ${camposCatalogoProprio} FROM app_web_catalogo WHERE cod_emp=$1 ORDER BY nome,id`,[empresa]),
      pool.query('SELECT somente_catalogo_proprio FROM app_web_config WHERE cod_emp=$1',[empresa]),
    ]);
    return res.json({produtos:produtos.rows.map(produtoCatalogo),somente_catalogo_proprio:config.rows[0]?.somente_catalogo_proprio===true});
  }catch(erro){return falhaCatalogo(res,erro);}
});

router.put('/admin/:empresa/catalogo/fonte',async(req,res)=>{
  const somente=req.body?.somente_catalogo_proprio;
  if(typeof somente!=='boolean')return res.status(400).json({mensagem:'Escolha quais produtos serão exibidos na vitrine.'});
  try {
    await pool.query(`INSERT INTO app_web_config(cod_emp,titulo,somente_catalogo_proprio) VALUES($1,'',$2)
      ON CONFLICT(cod_emp) DO UPDATE SET somente_catalogo_proprio=EXCLUDED.somente_catalogo_proprio`,[req.params.empresa,somente]);
    return res.json({somente_catalogo_proprio:somente});
  }catch(erro){return falhaCatalogo(res,erro);}
});

router.post('/admin/:empresa/catalogo',salvarProdutoCatalogo);
router.put('/admin/:empresa/catalogo/:id',salvarProdutoCatalogo);
async function salvarProdutoCatalogo(req,res) {
  const {nome,descricao='',categoria='',valor,estoque,ativo,imagem}=req.body||{};
  const {empresa,id}=req.params;
  const preco=String(valor??'');
  if((id&&!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))||
    typeof nome!=='string'||!nome.trim()||nome.trim().length>120||
    typeof descricao!=='string'||descricao.length>1000||typeof categoria!=='string'||categoria.trim().length>80||
    !/^\d{1,8}(?:\.\d{1,2})?$/.test(preco)||!Number.isSafeInteger(estoque)||estoque<0||estoque>999999||typeof ativo!=='boolean'){
    return res.status(400).json({mensagem:'Confira o nome, o preço e a quantidade disponível.'});
  }
  let foto=null;
  if(imagem!=null){
    const match=typeof imagem==='string'&&imagem.match(/^data:(image\/(?:png|jpeg|webp));base64,([\w+/]+={0,2})$/);
    foto=match?Buffer.from(match[2],'base64'):null;
    if(!foto||foto.length>2*1024*1024||imagemPublica(foto)!==imagem)return res.status(400).json({mensagem:'Use uma imagem JPG, PNG ou WebP de até 2 MB.'});
  }
  try {
    const args=[id||randomUUID(),empresa,nome.trim(),descricao.trim(),categoria.trim(),preco,estoque,ativo,foto];
    const result=id
      ? await pool.query(`UPDATE app_web_catalogo SET nome=$3,descricao=$4,categoria=$5,valor=$6,estoque=$7,ativo=$8,
           imagem=CASE WHEN $10::boolean THEN $9::bytea ELSE imagem END
         WHERE id=$1 AND cod_emp=$2 RETURNING ${camposCatalogoProprio}`,[...args,imagem!==undefined])
      : await pool.query(`INSERT INTO app_web_catalogo(id,cod_emp,nome,descricao,categoria,valor,estoque,ativo,imagem)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING ${camposCatalogoProprio}`,args);
    if(!result.rowCount)return res.status(404).json({mensagem:'Produto não encontrado nesta loja.'});
    return res.status(id?200:201).json({produto:produtoCatalogo(result.rows[0])});
  }catch(erro){return falhaCatalogo(res,erro);}
}
router.post('/admin/:empresa/pedidos/pdv',async(req,res)=>{
  const {empresa}=req.params;
  const {cliente_id,itens,tipo_entrega,bairro_id,endereco_entrega,forma_pagamento,cupom,total_esperado,troco_para}=req.body||{};
  if(!Array.isArray(itens)||!itens.length||itens.length>50||cliente_id!=null&&!empresaValida(cliente_id)||
    !['PIX','DINHEIRO','CARTAO_CREDITO','CARTAO_DEBITO'].includes(forma_pagamento)) {
    return res.status(400).json({mensagem:'Confira os itens, o cliente e a forma de pagamento.'});
  }
  try {
    const ids={produtos:[],servicos:[]},vistos=new Set(),adicionaisIds=new Set();
    for(const item of itens){
      const chave=`${item?.tipo}:${item?.id}`;
      if(!item||!empresaValida(item.id)||!['produto','servico'].includes(item.tipo)||vistos.has(chave)||
        !Number.isInteger(item.quantidade)||item.quantidade<1||item.quantidade>99||!Array.isArray(item.adicionais)||
        item.adicionais.some(a=>!empresaValida(a?.id)||!Number.isSafeInteger(a.quantidade)||a.quantidade<1)||
        new Set(item.adicionais.map(a=>String(a.id))).size!==item.adicionais.length){
        return res.status(400).json({mensagem:'Confira as quantidades e os adicionais dos itens.'});
      }
      vistos.add(chave);
      ids[item.tipo==='produto'?'produtos':'servicos'].push(String(item.id));
      item.adicionais.forEach(a=>adicionaisIds.add(String(a.id)));
    }
    const [catalogoPdv,cupons,extras,cliente]=await Promise.all([
      catalogo(empresa,ids),
      carregarCupons(empresa,'pdv'),
      adicionaisIds.size?pool.query('SELECT id,nome,preco FROM adicionais WHERE cod_emp=$1 AND ativo AND id=ANY($2::bigint[])',[empresa,[...adicionaisIds]]):{rows:[]},
      cliente_id?pool.query('SELECT nome,telefone FROM clientes WHERE cod_emp=$1 AND id=$2 AND ativo',[empresa,cliente_id]):{rows:[]},
    ]);
    if(cliente_id&&!cliente.rows.length)return res.status(400).json({mensagem:'Selecione um cliente ativo desta empresa.'});
    let linhas,bairro,entrega,pagamento;
    try{
      const produtos=calcularDescontos(catalogoPdv,cupons.filter(c=>c.codigo),cupom);
      const adicionaisPorId=new Map(extras.rows.map(a=>[String(a.id),a]));
      linhas=itens.map(item=>{
        const produto=produtos.find(p=>p.tipo===item.tipo&&String(p.id)===String(item.id));
        if(!produto||produto.tipo==='produto'&&Number(produto.estoque)<item.quantidade)throw new Error('Um dos itens está indisponível na quantidade informada.');
        let valor=Math.round(Number(produto.valor)*100);
        const desconto=Math.round(Number(produto.preco_original)*100)-valor;
        const nomes=item.adicionais.map(a=>{
          const adicional=adicionaisPorId.get(String(a.id));
          if(!adicional)throw new Error('Um dos adicionais está indisponível.');
          valor+=Math.round(Number(adicional.preco)*100)*a.quantidade;
          return `${a.quantidade}× ${adicional.nome}`;
        });
        const observacao=observacaoItemWeb(item.observacao);
        return {id:String(produto.id),tipo:produto.tipo,nome:[produto.nome,...nomes].join(' + '),quantidade:item.quantidade,
          valor:valor/100,preco_original:(valor+desconto)/100,...(observacao?{observacao}:{})};
      });
      bairro=tipo_entrega==='ENTREGA'?await obterBairro(pool,empresa,bairro_id):null;
      entrega=validarEntrega({tipo_entrega,endereco_entrega},bairro?.taxa??0,true);
      const centavos=linhas.reduce((sum,item)=>sum+Math.round(item.valor*100)*item.quantidade,entrega.taxaCentavos);
      if(!Number.isSafeInteger(centavos)||Math.round(Number(total_esperado)*100)!==centavos){
        return res.status(409).json({mensagem:'O valor do pedido mudou. Confira os itens e a taxa antes de enviar.'});
      }
      pagamento=validarPagamentoPedido({forma_pagamento,pix_informado_pago:true,precisa_troco:troco_para!=null,troco_para},true,centavos);
      const result=await pool.query(`INSERT INTO app_web_pedidos
        (cod_emp,cliente_nome,telefone,observacao,itens,total,status,forma_pagamento,troco_para,tipo_entrega,endereco_entrega,taxa_entrega,bairro_entrega)
        VALUES ($1,$2,$3,$4,$5::jsonb,$6,'PENDENTE',$7,$8,$9,$10,$11,$12) RETURNING id`,[
        empresa,cliente.rows[0]?.nome?.slice(0,120)||'Consumidor final',cliente.rows[0]?.telefone||'',
        [cupom?`Cupom ${String(cupom).trim().toUpperCase()}`:null,'Pedido registrado no PDV Web'].filter(Boolean).join('\n'),
        JSON.stringify(linhas),(centavos/100).toFixed(2),pagamento.forma,pagamento.trocoPara,entrega.tipo,entrega.endereco,
        (entrega.taxaCentavos/100).toFixed(2),bairro?.nome??null,
      ]);
      return res.status(201).json({id:result.rows[0].id});
    }catch(erro){
      if(erro.code)throw erro;
      return res.status(400).json({mensagem:erro.message});
    }
  }catch(erro){return falha(res,erro)}
});
router.get('/admin/:empresa/entregas',async(req,res)=>{try{const result=await pool.query('SELECT aceita_entregas FROM public.app_web_config WHERE cod_emp=$1',[req.params.empresa]);return res.json({aceita_entregas:result.rows[0]?.aceita_entregas===true})}catch(erro){return falha(res,erro)}});
router.put('/admin/:empresa/entregas',async(req,res)=>{
  if(typeof req.body?.aceita_entregas!=='boolean')return res.status(400).json({mensagem:'Opção de entregas inválida.'});
  try{const result=await pool.query(`INSERT INTO public.app_web_config(cod_emp,titulo,aceita_entregas)
    SELECT e.id_empresa,COALESCE(NULLIF(e.nome_fantasia,''),NULLIF(e.razao_social,''),'Minha loja'),$2 FROM public.empresa e WHERE e.id_empresa=$1
    ON CONFLICT(cod_emp) DO UPDATE SET aceita_entregas=EXCLUDED.aceita_entregas,atualizado_em=CURRENT_TIMESTAMP RETURNING aceita_entregas`,[req.params.empresa,req.body.aceita_entregas]);
    if(!result.rowCount)return res.status(404).json({mensagem:'Empresa não encontrada.'});return res.json({aceita_entregas:result.rows[0].aceita_entregas})
  }catch(erro){return falha(res,erro)}
});
router.get('/admin/:empresa/bairros',async(req,res)=>{try{const result=await pool.query('SELECT id,nome,taxa,ativo FROM public.app_web_bairros WHERE cod_emp=$1 ORDER BY nome,id',[req.params.empresa]);return res.json({bairros:result.rows})}catch(erro){return falha(res,erro)}});
router.post('/admin/:empresa/bairros',async(req,res)=>{
  const {id,nome,taxa,ativo}=req.body||{};const valor=String(taxa??'');
  if((id!=null&&!empresaValida(id))||typeof nome!=='string'||!nome.trim()||nome.trim().length>120||!/^\d{1,13}(?:\.\d{1,2})?$/.test(valor)||Number(valor)>9999999999999.99||typeof ativo!=='boolean')return res.status(400).json({mensagem:'Informe um bairro e uma taxa válidos.'});
  try{const result=id?await pool.query('UPDATE public.app_web_bairros SET nome=$3,taxa=$4,ativo=$5,atualizado_em=CURRENT_TIMESTAMP WHERE cod_emp=$1 AND id=$2 RETURNING id,nome,taxa,ativo',[req.params.empresa,id,nome.trim(),valor,ativo]):await pool.query('INSERT INTO public.app_web_bairros(cod_emp,nome,taxa,ativo) VALUES($1,$2,$3,$4) RETURNING id,nome,taxa,ativo',[req.params.empresa,nome.trim(),valor,ativo]);
    if(!result.rowCount)return res.status(404).json({mensagem:'Bairro não encontrado.'});return res.json({bairro:result.rows[0]});
  }catch(erro){if(erro.code==='23505')return res.status(409).json({mensagem:'Este bairro já está cadastrado nesta empresa.'});return falha(res,erro)}
});
router.delete('/admin/:empresa/bairros/:id',async(req,res)=>{if(!empresaValida(req.params.id))return res.status(400).json({mensagem:'Bairro inválido.'});try{const result=await pool.query('DELETE FROM public.app_web_bairros WHERE id=$1 AND cod_emp=$2 RETURNING id',[req.params.id,req.params.empresa]);return result.rowCount?res.json({sucesso:true}):res.status(404).json({mensagem:'Bairro não encontrado.'})}catch(erro){return falha(res,erro)}});
function falhaCupom(req, res, erro, operacao) {
  const referencia = randomUUID();
  console.error('Cupons:', { referencia, operacao, empresa: req.params.empresa }, erro);
  const causas = {
    '42P01': 'Falta uma tabela de cupons no banco. Execute database/cupons.sql no banco da API.',
    '42703': 'O banco está com a estrutura de cupons desatualizada. Execute database/cupons.sql no banco da API.',
    '23502': 'O banco recusou um campo obrigatório. Verifique se database/cupons.sql está atualizado.',
    '23503': 'Um produto ou serviço vinculado está indisponível.',
    '23514': 'O banco recusou os dados do desconto por uma regra de validação.',
    '42501': 'A API não tem permissão para acessar os dados de cupons no banco.',
    'ECONNREFUSED': 'A API não conseguiu conectar ao banco de dados.',
    'ETIMEDOUT': 'O banco de dados demorou demais para responder.',
  };
  const codigo = typeof erro.code === 'string' && /^[A-Z0-9_]{3,24}$/.test(erro.code) ? erro.code : 'INTERNO';
  const causa = Object.hasOwn(causas, codigo) ? causas[codigo] : 'Ocorreu um erro interno na API.';
  return res.status(500).json({
    mensagem: `Não foi possível ${operacao} os dados de cupons.`,
    diagnostico: { causa, codigo, referencia },
  });
}

router.get('/admin/:empresa/cupons', async (req,res)=>{
  try {
    const result = await pool.query(`SELECT c.*, to_char(c.data_validade,'YYYY-MM-DD') AS data_validade,
      p.nome AS produto_nome, s.nome AS servico_nome,
      ARRAY(SELECT cp.produto_id FROM cupom_produtos cp WHERE cp.cupom_id=c.id ORDER BY cp.produto_id) AS produto_ids,
      ARRAY(SELECT cs.servico_id FROM cupom_servicos cs WHERE cs.cupom_id=c.id ORDER BY cs.servico_id) AS servico_ids
      FROM cupons c LEFT JOIN produtos p ON p.id=c.produto_id LEFT JOIN servicos s ON s.id=c.servico_id
      WHERE c.cod_emp=$1 ORDER BY c.id DESC`, [req.params.empresa]);
    return res.json({cupons:result.rows.map(cupom=>({
      ...cupom,
      produto_ids:cupom.produto_id && !cupom.produto_ids.length ? [cupom.produto_id] : cupom.produto_ids,
      servico_ids:cupom.servico_id && !cupom.servico_ids.length ? [cupom.servico_id] : cupom.servico_ids,
    }))});
  } catch (erro) { return falhaCupom(req,res,erro,'carregar'); }
});
router.post('/admin/:empresa/cupons',async(req,res)=>{
  const {id,tipo='produto',produto_id,produto_ids,servico_ids,nome,codigo,percentual,app_web,vender,ativo,data_validade,destaque_vitrine=false}=req.body||{};
  if (!['produto','servico','geral'].includes(tipo)) return res.status(400).json({mensagem:'Selecione produto, serviço ou geral.'});
  const geral = tipo === 'geral';
  const paraServico = tipo === 'servico';
  const selecionados = paraServico ? servico_ids : produto_ids ?? [produto_id];
  const ids = !geral && Array.isArray(selecionados) ? [...new Set(selecionados.map(String))] : [];
  const code=String(codigo||'').trim().toUpperCase()||null, percent=Number(percentual);
  const validade=data_validade===''||data_validade==null?null:data_validade;
  if(validade!==null&&(typeof validade!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(validade)||Number.isNaN(Date.parse(validade))||new Date(validade+'T00:00:00Z').toISOString().slice(0,10)!==validade))return res.status(400).json({mensagem:'Informe uma data de validade válida.'});
  if(geral&&!code)return res.status(400).json({mensagem:'Informe um código para o cupom geral.'});
  if((!geral&&!ids.length)||ids.length>10000||!ids.every(empresaValida)||!String(nome||'').trim()||String(nome).length>120||(code&&!/^[A-Z0-9_-]{1,50}$/.test(code))||!Number.isFinite(percent)||percent<=0||percent>100||typeof app_web!=='boolean'||typeof vender!=='boolean'||(!app_web&&!vender)||typeof ativo!=='boolean'||typeof destaque_vitrine!=='boolean'||(id&&!empresaValida(id)))return res.status(400).json({mensagem:'Confira os itens, o percentual e os canais selecionados.'});
  let client;
  try{client=await pool.connect();await client.query('BEGIN');
    if (!geral) {
      const verificarItens = paraServico
        ? 'SELECT s.id FROM servicos s WHERE s.id=ANY($1::bigint[]) AND (s.cod_emp=$2 OR EXISTS(SELECT 1 FROM servicos_empresas se WHERE se.cod_servico=s.id AND se.cod_emp=$2 AND se.ativo))'
        : 'SELECT p.id FROM produtos p WHERE p.id=ANY($1::bigint[]) AND (p.cod_emp=$2 OR EXISTS(SELECT 1 FROM produtos_empresas pe WHERE pe.cod_prod=p.id AND pe.cod_emp=$2 AND pe.ativo))';
      const vinculados = await client.query(verificarItens,[ids,req.params.empresa]);
      if(vinculados.rowCount!==ids.length){await client.query('ROLLBACK');return res.status(400).json({mensagem:'Um dos itens está indisponível nesta empresa.'})}
    }

    const args=[req.params.empresa,paraServico||geral?null:ids[0],String(nome).trim(),code,percent,app_web,vender,ativo,validade,paraServico?ids[0]:null,app_web&&destaque_vitrine,geral];
    const result=id
      ? await client.query('UPDATE cupons SET produto_id=$2,nome=$3,codigo=$4,percentual=$5,app_web=$6,vender=$7,ativo=$8,data_validade=$9,servico_id=$10,destaque_vitrine=$11,geral=$12 WHERE cod_emp=$1 AND id=$13 RETURNING *',[...args,id])
      : await client.query('INSERT INTO cupons(cod_emp,produto_id,nome,codigo,percentual,app_web,vender,ativo,data_validade,servico_id,destaque_vitrine,geral) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *',args);
    if(!result.rowCount){await client.query('ROLLBACK');return res.status(404).json({mensagem:'Cupom não encontrado.'})}

    const cupomId = result.rows[0].id;
    await client.query('DELETE FROM cupom_produtos WHERE cupom_id=$1',[cupomId]);
    await client.query('DELETE FROM cupom_servicos WHERE cupom_id=$1',[cupomId]);
    if (!geral) await client.query(paraServico
      ? 'INSERT INTO cupom_servicos(cupom_id,servico_id) SELECT $1,unnest($2::bigint[])'
      : 'INSERT INTO cupom_produtos(cupom_id,produto_id) SELECT $1,unnest($2::bigint[])',
    [cupomId,ids]);
    await client.query('COMMIT');return res.json({cupom:result.rows[0]});
  }catch(erro){if(client)await client.query('ROLLBACK').catch(()=>{});if(erro.code==='23505')return res.status(409).json({mensagem:'Esse código já está cadastrado nesta empresa.'});return falhaCupom(req,res,erro,'salvar')}finally{client?.release()}
});
router.delete('/admin/:empresa/cupons/:id',async(req,res)=>{try{const result=await pool.query('DELETE FROM cupons WHERE cod_emp=$1 AND id=$2 RETURNING id',[req.params.empresa,req.params.id]);return result.rowCount?res.json({sucesso:true}):res.status(404).json({mensagem:'Cupom não encontrado.'})}catch(erro){return falha(res,erro)}});
router.get('/admin/:empresa/imagem',async(req,res)=>{try{const result=await pool.query('SELECT imagem,posicao_x,posicao_y,zoom FROM public.imagem WHERE cod_emp=$1',[req.params.empresa]);return res.json({imagem:imagemPublica(result.rows[0]?.imagem),posicao_x:result.rows[0]?.posicao_x??50,posicao_y:result.rows[0]?.posicao_y??50,zoom:result.rows[0]?.zoom??100})}catch(erro){if(erro.code==='42P01')return res.status(500).json({mensagem:'A tabela public.imagem não existe no banco da API. Execute o script imagem_app_web.sql.'});if(erro.code==='42703')return res.status(500).json({mensagem:'Atualize a tabela public.imagem executando o script imagem_app_web.sql.'});return falha(res,erro)}});
router.put('/admin/:empresa/imagem',async(req,res)=>{
  const valor=req.body?.imagem;
  if(typeof valor!=='string')return res.status(400).json({mensagem:'Selecione uma imagem válida.'});
  const match=valor.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/);
  if(!match)return res.status(400).json({mensagem:'Use uma imagem PNG, JPEG, WEBP ou GIF.'});
  const buffer=Buffer.from(match[2],'base64'),imagem=imagemPublica(buffer);
  if(!imagem||!imagem.startsWith(`data:${match[1]};`)||buffer.length>5*1024*1024)return res.status(400).json({mensagem:'Arquivo inválido ou maior que 5 MB.'});
  const posicaoX=req.body?.posicao_x??50,posicaoY=req.body?.posicao_y??50,zoom=req.body?.zoom??100;
  if(![posicaoX,posicaoY].every(value=>Number.isInteger(value)&&value>=0&&value<=100))return res.status(400).json({mensagem:'A posição da imagem deve ficar entre 0 e 100.'});
  if(!Number.isInteger(zoom)||zoom<100||zoom>200)return res.status(400).json({mensagem:'O zoom deve ficar entre 100% e 200%.'});
  try{await pool.query('INSERT INTO public.imagem (cod_emp,imagem,posicao_x,posicao_y,zoom) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (cod_emp) DO UPDATE SET imagem=EXCLUDED.imagem,posicao_x=EXCLUDED.posicao_x,posicao_y=EXCLUDED.posicao_y,zoom=EXCLUDED.zoom,atualizado_em=CURRENT_TIMESTAMP',[req.params.empresa,buffer,posicaoX,posicaoY,zoom]);return res.json({imagem,posicao_x:posicaoX,posicao_y:posicaoY,zoom})}catch(erro){if(erro.code==='42P01'||erro.code==='42703')return res.status(500).json({mensagem:'Execute o script imagem_app_web.sql no banco usado pela API.'});return falha(res,erro)}
});
router.delete('/admin/:empresa/imagem',async(req,res)=>{try{await pool.query('DELETE FROM imagem WHERE cod_emp=$1',[req.params.empresa]);return res.json({sucesso:true})}catch(erro){return falha(res,erro)}});
router.get('/admin/:empresa/pedidos',async(req,res)=>{
  res.set('Cache-Control','no-store');
  try{
    const config=await pool.query("SELECT titulo,ativo,to_jsonb(c)->'horarios_semanais' AS horarios_semanais,to_jsonb(c)->>'pedidos_somente_hoje' AS somente_hoje FROM app_web_config c WHERE cod_emp=$1",[req.params.empresa]);
    const vitrine=config.rows[0];
    const somenteHoje=req.query.fila==='1'&&vitrine?.somente_hoje==='true';
    const diaLocal="(CURRENT_TIMESTAMP AT TIME ZONE 'America/Fortaleza')::date";
    const limite=dia=>`((${dia})::timestamp AT TIME ZONE 'America/Fortaleza') AT TIME ZONE current_setting('TimeZone')`;
    const filtro=somenteHoje?`WHERE criado_em >= (${limite(diaLocal)}) AND criado_em < (${limite(`${diaLocal} + 1`)})`:'';
    if(req.query.contagem==='1'){
      const result=await pool.query(`SELECT COUNT(*)::int AS total FROM (
        SELECT criado_em FROM app_web_pedidos WHERE cod_emp=$1
        AND status IN ('PENDENTE','APROVADO','PREPARO','PRONTO','SAIU_ENTREGA')
      ) pedidos ${filtro}`,[req.params.empresa]);
      return res.json(result.rows[0]);
    }
    const result=await pool.query(`SELECT * FROM (
      SELECT ${camposPedidoComContagem} FROM app_web_pedidos WHERE cod_emp=$1
    ) pedidos ${filtro} ORDER BY criado_em DESC,id DESC`,[req.params.empresa]);
    const recebendoPedidos=vitrine?.ativo===true&&lojaAberta(vitrine.horarios_semanais);
    return res.json({pedidos:result.rows,somente_hoje:somenteHoje,nome_vitrine:vitrine?.titulo||null,recebendo_pedidos:recebendoPedidos});
  }catch(erro){return falha(res,erro)}
});
router.put('/admin/:empresa/pedidos-do-dia',async(req,res)=>{
  const ativo=req.body?.ativo;
  if(typeof ativo!=='boolean')return res.status(400).json({mensagem:'Opção inválida.'});
  try{
    const result=await pool.query(`INSERT INTO app_web_config(cod_emp,titulo,pedidos_somente_hoje)
      VALUES($1,'',$2) ON CONFLICT(cod_emp) DO UPDATE SET pedidos_somente_hoje=$2,atualizado_em=CURRENT_TIMESTAMP
      RETURNING pedidos_somente_hoje`,[req.params.empresa,ativo]);
    return res.json({ativo:result.rows[0].pedidos_somente_hoje});
  }catch(erro){
    if(erro.code==='42703')return res.status(503).json({mensagem:'Aplique a atualização do banco para habilitar a lista diária.'});
    return falha(res,erro);
  }
});
router.get('/admin/:empresa/pedidos/:id/imagens',async(req,res)=>{
  if(!empresaValida(req.params.id))return res.status(400).json({mensagem:'Pedido inválido.'});
  res.set('Cache-Control','no-store, private');
  try{
    const result=await pool.query(`
      SELECT p.id,p.imagem FROM app_web_pedidos pedido
      CROSS JOIN LATERAL (
        SELECT DISTINCT item->>'id' AS id FROM jsonb_array_elements(pedido.itens) item
        WHERE item->>'tipo'='produto'
      ) itens
      JOIN produtos p ON p.id=CASE WHEN itens.id ~ '^[1-9][0-9]{0,17}$' THEN itens.id::bigint END
      WHERE pedido.cod_emp=$1 AND pedido.id=$2 AND p.imagem IS NOT NULL
        AND (p.cod_emp=$1 OR EXISTS (
          SELECT 1 FROM produtos_empresas pe WHERE pe.cod_emp=$1 AND pe.cod_prod=p.id
        ))`,[req.params.empresa,req.params.id]);
    let imagensCatalogo=[];
    try {
      const catalogo=await pool.query(`
        SELECT p.id,p.imagem FROM app_web_pedidos pedido
        JOIN app_web_catalogo p ON p.cod_emp=pedido.cod_emp AND p.imagem IS NOT NULL
          AND EXISTS (SELECT 1 FROM jsonb_array_elements(pedido.itens) item
                      WHERE item->>'tipo'='produto' AND item->>'id'=p.id::text)
        WHERE pedido.cod_emp=$1 AND pedido.id=$2`,[req.params.empresa,req.params.id]);
      imagensCatalogo=catalogo.rows;
    }catch(erro){
      if(erro.code!=='42P01')throw erro;
    }
    const imagens=Object.fromEntries([...result.rows,...imagensCatalogo].flatMap(produto=>{
      const imagem=imagemPublica(produto.imagem);
      return imagem?[[String(produto.id),imagem]]:[];
    }));
    return res.json({imagens});
  }catch(erro){return falha(res,erro)}
});
router.get('/admin/:empresa/pedidos/:id/localizacao',async(req,res)=>{res.set('Cache-Control','no-store');if(!empresaValida(req.params.id))return res.status(400).json({mensagem:'Pedido inválido.'});try{const result=await pool.query(`SELECT l.latitude,l.longitude,l.precisao,l.atualizado_em FROM app_web_pedidos p LEFT JOIN app_web_localizacao l ON l.pedido_id=p.id WHERE p.cod_emp=$1 AND p.id=$2 AND p.status='SAIU_ENTREGA'`,[req.params.empresa,req.params.id]);if(!result.rowCount)return res.status(404).json({mensagem:'Rastreamento indisponível.'});return res.json({localizacao:result.rows[0].latitude==null?null:result.rows[0]})}catch(erro){return falha(res,erro)}});
router.delete('/admin/:empresa/pedidos',exigirCredencial,async(req,res)=>{let client;try{client=await pool.connect();await client.query('BEGIN');await client.query("UPDATE app_web_entregas SET status='CANCELADA' WHERE cod_emp=$1 AND status IN ('ACEITA','EM_ROTA')",[req.params.empresa]);const result=await client.query('DELETE FROM app_web_pedidos WHERE cod_emp=$1 RETURNING id',[req.params.empresa]);await client.query('COMMIT');return res.json({total:result.rowCount,mensagem:`${result.rowCount} pedido(s) excluído(s).`})}catch(erro){if(client)await client.query('ROLLBACK').catch(()=>{});return falha(res,erro)}finally{client?.release()}});
router.get('/admin/:empresa',async(req,res)=>{try{const [config,pedidos]=await Promise.all([pool.query('SELECT * FROM app_web_config WHERE cod_emp=$1',[req.params.empresa]),pool.query(`SELECT ${camposPedidoComContagem} FROM app_web_pedidos WHERE cod_emp=$1 ORDER BY criado_em DESC LIMIT 200`,[req.params.empresa])]);return res.json({config:config.rows[0]||null,pedidos:pedidos.rows})}catch(erro){return falha(res,erro)}});
router.put('/admin/:empresa/aprovacao-automatica',async(req,res)=>{const valor=req.body?.ativo;if(typeof valor!=='boolean')return res.status(400).json({mensagem:'Opção inválida.'});try{const result=await pool.query(`INSERT INTO app_web_config (cod_emp,titulo,aprovar_pedidos_automaticamente) VALUES ($1,'',$2) ON CONFLICT(cod_emp) DO UPDATE SET aprovar_pedidos_automaticamente=$2,atualizado_em=CURRENT_TIMESTAMP RETURNING aprovar_pedidos_automaticamente`,[req.params.empresa,valor]);return res.json({ativo:result.rows[0].aprovar_pedidos_automaticamente})}catch(erro){if(erro.code==='42703')return res.status(503).json({mensagem:'Instale a atualização do banco para habilitar a aprovação automática.'});return falha(res,erro)}});
router.put('/admin/:empresa',async(req,res)=>{const {titulo,descricao,cor,ativo,produtos,servicos}=req.body||{};
  const preparo=req.body?.preparo_minutos;
  if(preparo!=null&&(!Number.isInteger(preparo)||preparo<1||preparo>1440))return res.status(400).json({mensagem:'Informe um tempo de preparo entre 1 e 1440 minutos.'});
  const {instagram='',facebook='',whatsapp='',horario='',endereco='',aceita_troco=false,aceita_agendamento,horarios_semanais,taxa_entrega,aceita_entregas}=req.body||{};
  let formasPagamento=null;
  try{
    if(req.body?.formas_pagamento!==undefined)formasPagamento=JSON.stringify(validarFormasPagamento(req.body.formas_pagamento));
  }catch(erro){return res.status(400).json({mensagem:erro.message});}
  let horarios;
  try { horarios = validarHorarios(horarios_semanais); } catch (erro) { return res.status(400).json({mensagem:erro.message}); }
  if(typeof titulo!=='string'||!titulo.trim()||titulo.length>120||typeof descricao!=='string'||descricao.length>1000||!/^#[0-9a-f]{6}$/i.test(cor)||typeof ativo!=='boolean'||![produtos,servicos].every(a=>Array.isArray(a)&&a.length<=1000&&a.every(empresaValida)))return res.status(400).json({mensagem:'Verifique os dados da vitrine.'});
  if(![instagram,facebook,whatsapp,horario,endereco].every(value=>typeof value==='string')||instagram.length>500||facebook.length>500||whatsapp.length>30||horario.length>1000||endereco.length>1000||typeof aceita_troco!=='boolean'||(aceita_agendamento!==undefined&&typeof aceita_agendamento!=='boolean'))return res.status(400).json({mensagem:'Verifique os dados de contato e horário.'});
  if(aceita_entregas!==undefined&&typeof aceita_entregas!=='boolean')return res.status(400).json({mensagem:'Opção de entregas inválida.'});
  if(taxa_entrega!==undefined&&(!/^\d{1,13}(?:\.\d{1,2})?$/.test(String(taxa_entrega))||Number(taxa_entrega)>9999999999999.99))return res.status(400).json({mensagem:'Informe uma taxa de entrega válida.'});
  const linkValido=valor=>{if(!valor.trim())return true;try{return ['http:','https:'].includes(new URL(valor.trim()).protocol)}catch{return false}};
  const numero=whatsapp.replace(/\D/g,'');
  if(!linkValido(instagram)||!linkValido(facebook))return res.status(400).json({mensagem:'Informe links válidos para as redes sociais, começando com https://.'});
  if(numero&&(numero.length<10||numero.length>15))return res.status(400).json({mensagem:'Informe o WhatsApp com DDD e número válidos.'});
  try{const result=await pool.query(`INSERT INTO app_web_config (cod_emp,titulo,descricao,cor,ativo,produtos,servicos,instagram,facebook,whatsapp,horario,endereco,aceita_troco,horarios_semanais,aceita_agendamento,taxa_entrega,aceita_entregas,formas_pagamento,preparo_minutos) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10,$11,$12,$13,COALESCE($14::jsonb,'[]'::jsonb),COALESCE($15::boolean,FALSE),COALESCE($16::numeric,0),COALESCE($17::boolean,FALSE),COALESCE($18::jsonb,'["PIX","DINHEIRO","CARTAO_CREDITO","CARTAO_DEBITO"]'::jsonb),$19)
    ON CONFLICT (cod_emp) DO UPDATE SET titulo=$2,descricao=$3,cor=$4,ativo=$5,instagram=$8,facebook=$9,whatsapp=$10,horario=$11,endereco=$12,aceita_troco=$13,horarios_semanais=COALESCE($14::jsonb,app_web_config.horarios_semanais),aceita_agendamento=COALESCE($15::boolean,app_web_config.aceita_agendamento),taxa_entrega=COALESCE($16::numeric,app_web_config.taxa_entrega),aceita_entregas=COALESCE($17::boolean,app_web_config.aceita_entregas),preparo_minutos=CASE WHEN $20 THEN $19 ELSE app_web_config.preparo_minutos END,formas_pagamento=COALESCE($18::jsonb,app_web_config.formas_pagamento),atualizado_em=CURRENT_TIMESTAMP RETURNING *`,[req.params.empresa,titulo.trim(),descricao.trim(),cor,ativo,JSON.stringify([]),JSON.stringify([]),instagram.trim(),facebook.trim(),numero,horario.trim(),endereco.trim(),aceita_troco,horarios===null?null:JSON.stringify(horarios),aceita_agendamento??null,taxa_entrega??null,aceita_entregas??null,formasPagamento,preparo??null,preparo!==undefined]);return res.json({config:result.rows[0]})}catch(erro){return falha(res,erro)}});
router.put('/admin/:empresa/produtos/:id',async(req,res)=>{
  const empresa=req.params.empresa,produto=req.params.id,ativo=req.body?.ativo;
  if(!empresaValida(produto)||typeof ativo!=='boolean')return res.status(400).json({mensagem:'Dados inválidos.'});
  try{
    const result=await pool.query(`INSERT INTO app_web_config (cod_emp,titulo,produtos)
      SELECT $1,COALESCE(NULLIF(e.nome_fantasia,''),NULLIF(e.razao_social,''),'Minha loja'),
        CASE WHEN $3::boolean THEN jsonb_build_array($2::bigint::text) ELSE '[]'::jsonb END
      FROM empresa e WHERE e.id_empresa=$1 AND EXISTS (
        SELECT 1 FROM produtos p WHERE p.id=$2::bigint AND (p.cod_emp=$1 OR EXISTS
          (SELECT 1 FROM produtos_empresas pe WHERE pe.cod_prod=p.id AND pe.cod_emp=$1 AND pe.ativo=TRUE)))
      ON CONFLICT (cod_emp) DO UPDATE SET produtos=CASE WHEN $3::boolean
        THEN CASE WHEN app_web_config.produtos ? $2::bigint::text THEN app_web_config.produtos
             ELSE app_web_config.produtos || jsonb_build_array($2::bigint::text) END
        ELSE app_web_config.produtos - $2::bigint::text END,atualizado_em=CURRENT_TIMESTAMP
      RETURNING produtos`,[empresa,produto,ativo]);
    if(!result.rowCount)return res.status(404).json({mensagem:'Produto não encontrado nesta empresa.'});
    return res.json({ativo:result.rows[0].produtos.includes(String(produto))});
  }catch(erro){return falha(res,erro)}
});
router.put('/admin/:empresa/servicos/:id',async(req,res)=>{
  const empresa=req.params.empresa,servico=req.params.id,ativo=req.body?.ativo;
  if(!empresaValida(servico)||typeof ativo!=='boolean')return res.status(400).json({mensagem:'Dados inválidos.'});
  try{
    const result=await pool.query(`INSERT INTO app_web_config (cod_emp,titulo,servicos)
      SELECT $1,COALESCE(NULLIF(e.nome_fantasia,''),NULLIF(e.razao_social,''),'Minha loja'),
        CASE WHEN $3::boolean THEN jsonb_build_array($2::bigint::text) ELSE '[]'::jsonb END
      FROM empresa e WHERE e.id_empresa=$1 AND EXISTS (
        SELECT 1 FROM servicos s WHERE s.id=$2::bigint AND (s.cod_emp=$1 OR EXISTS
          (SELECT 1 FROM servicos_empresas se WHERE se.cod_servico=s.id AND se.cod_emp=$1 AND se.ativo=TRUE)))
      ON CONFLICT (cod_emp) DO UPDATE SET servicos=CASE WHEN $3::boolean
        THEN CASE WHEN app_web_config.servicos ? $2::bigint::text THEN app_web_config.servicos
             ELSE app_web_config.servicos || jsonb_build_array($2::bigint::text) END
        ELSE app_web_config.servicos - $2::bigint::text END,atualizado_em=CURRENT_TIMESTAMP
      RETURNING servicos`,[empresa,servico,ativo]);
    if(!result.rowCount)return res.status(404).json({mensagem:'Serviço não encontrado nesta empresa.'});
    return res.json({ativo:result.rows[0].servicos.includes(String(servico))});
  }catch(erro){return falha(res,erro)}
});
router.put('/admin/:empresa/pedidos/:id/dados',async(req,res)=>{
  const {nome,telefone,observacao,endereco,itens}=req.body||{};
  if(!empresaValida(req.params.id)||typeof nome!=='string'||!nome.trim()||nome.trim().length>120||typeof telefone!=='string'||telefone.trim().length<8||telefone.trim().length>30||typeof observacao!=='string'||observacao.length>1000||typeof endereco!=='string'||endereco.length>500||!Array.isArray(itens)||!itens.length||itens.length>50)return res.status(400).json({mensagem:'Informe dados e itens válidos.'});
  let client;try{client=await pool.connect();await client.query('BEGIN');const found=await client.query('SELECT status,itens,taxa_entrega,tipo_entrega FROM app_web_pedidos WHERE id=$1 AND cod_emp=$2 FOR UPDATE',[req.params.id,req.params.empresa]);const pedido=found.rows[0];
    if(!pedido||!['PENDENTE','APROVADO','PREPARO','PRONTO'].includes(pedido.status)){await client.query('ROLLBACK');return res.status(409).json({mensagem:'O pedido não pode mais ser editado. Atualize a tela.'})}
    if(pedido.tipo_entrega==='ENTREGA'&&!endereco.trim()){await client.query('ROLLBACK');return res.status(400).json({mensagem:'Informe o endereço de entrega.'})}
    if(itens.length!==pedido.itens.length||itens.some((item,index)=>!Number.isInteger(item.quantidade)||item.quantidade<0||item.quantidade>99||String(item.id)!==String(pedido.itens[index].id)||item.tipo!==pedido.itens[index].tipo)){await client.query('ROLLBACK');return res.status(400).json({mensagem:'Itens ou quantidades inválidos.'})}
    const linhas=pedido.itens.map((item,index)=>({...item,quantidade:itens[index].quantidade})).filter(item=>item.quantidade>0);if(!linhas.length){await client.query('ROLLBACK');return res.status(400).json({mensagem:'O pedido precisa ter ao menos um item.'})}
    const total=(linhas.reduce((sum,item)=>sum+Math.round(Number(item.valor)*100)*item.quantidade,0)+Math.round(Number(pedido.taxa_entrega||0)*100))/100;
    const result=await client.query(`UPDATE app_web_pedidos SET cliente_nome=$3,telefone=$4,observacao=$5,endereco_entrega=$6,itens=$7::jsonb,total=$8,atualizado_em=CURRENT_TIMESTAMP WHERE id=$1 AND cod_emp=$2 RETURNING ${camposPedido}`,[req.params.id,req.params.empresa,nome.trim(),telefone.trim(),observacao.trim(),pedido.tipo_entrega==='ENTREGA'?endereco.trim():null,JSON.stringify(linhas),total]);
    await client.query("UPDATE app_web_entregas SET cliente_nome=$2,telefone=$3,endereco_entrega=$4 WHERE pedido_id=$1 AND status='ACEITA'",[req.params.id,nome.trim(),telefone.trim(),endereco.trim()]);await client.query('COMMIT');return res.json({pedido:result.rows[0]});
  }catch(erro){if(client)await client.query('ROLLBACK').catch(()=>{});return falha(res,erro)}finally{client?.release()}
});
router.put('/admin/:empresa/pedidos/:id',async(req,res)=>{
  const status=req.body?.status;
  const anteriores=statusAnteriorPermitido(status);
  if(!empresaValida(req.params.id)||!anteriores)return res.status(400).json({mensagem:'Situação inválida.'});
  let client;
  try{
    client=await pool.connect();await client.query('BEGIN');
    const resultado=await client.query('SELECT status,tipo_entrega,codigo_entrega_hash,codigo_entrega_tentativas,codigo_entrega_bloqueado_ate,(codigo_entrega_bloqueado_ate>CURRENT_TIMESTAMP) AS bloqueado FROM app_web_pedidos WHERE id=$1 AND cod_emp=$2 FOR UPDATE',[req.params.id,req.params.empresa]);
    const atual=resultado.rows[0];
    if(!atual||!statusAnteriorPermitido(status,atual.tipo_entrega)?.includes(atual.status)){await client.query('ROLLBACK');return res.status(409).json({mensagem:'Pedido não encontrado ou situação alterada. Atualize a lista.'})}
    if(status==='ENTREGUE'&&atual.codigo_entrega_hash){
      if(atual.bloqueado){await client.query('ROLLBACK');return res.status(429).json({mensagem:'Muitas tentativas. Aguarde 15 minutos antes de tentar novamente.'})}
      const codigo=req.body?.codigo_entrega;
      if(typeof codigo!=='string'||!/^\d{4}$/.test(codigo)){await client.query('ROLLBACK');return res.status(400).json({mensagem:'Informe o código de entrega de quatro dígitos.'})}
      if(!await verificarCodigoEntrega(codigo,atual.codigo_entrega_hash)){
        const tentativas=atual.codigo_entrega_bloqueado_ate?1:Number(atual.codigo_entrega_tentativas)+1;
        await client.query("UPDATE app_web_pedidos SET codigo_entrega_tentativas=$3,codigo_entrega_bloqueado_ate=CASE WHEN $3::integer>=5 THEN CURRENT_TIMESTAMP+INTERVAL '15 minutes' ELSE NULL END WHERE id=$1 AND cod_emp=$2",[req.params.id,req.params.empresa,tentativas]);
        await client.query('COMMIT');
        return res.status(tentativas>=5?429:400).json({mensagem:tentativas>=5?'Muitas tentativas. Aguarde 15 minutos antes de tentar novamente.':'Código de entrega incorreto.'});
      }
    }
    const atualizado=await client.query(`UPDATE app_web_pedidos SET status=$1,atualizado_em=CURRENT_TIMESTAMP,codigo_entrega_tentativas=0,codigo_entrega_bloqueado_ate=NULL WHERE id=$2 AND cod_emp=$3 RETURNING ${camposPedido}`,[status,req.params.id,req.params.empresa]);
    if(['SAIU_ENTREGA','ENTREGUE','CANCELADO','RECUSADO'].includes(status))await client.query(`UPDATE app_web_entregas SET status=CASE WHEN $2='SAIU_ENTREGA' THEN 'EM_ROTA' WHEN $2='ENTREGUE' THEN 'CONCLUIDA' ELSE 'CANCELADA' END,finalizada_em=CASE WHEN $2='ENTREGUE' THEN CURRENT_TIMESTAMP ELSE finalizada_em END WHERE pedido_id=$1 AND status IN ('ACEITA','EM_ROTA')`,[req.params.id,status]);
    await client.query('COMMIT');return res.json({pedido:atualizado.rows[0]});
  }catch(erro){if(client)await client.query('ROLLBACK').catch(()=>{});return falha(res,erro)}finally{client?.release()}
});
module.exports = router;
