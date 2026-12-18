const router = require('express').Router();
const pool = require('../database');
const { obterSessao, obterSessaoSuporte, criarSessaoSuporte, excluirSessaoSuporte } = require('../session');
const { verificarSenhaSuporte } = require('../utils/senhaSuporte');

const idValido = id => /^[1-9]\d{0,17}$/.test(String(id || ''));
const textoValido = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
const campos = 'c.id,c.assunto,c.solicitante,c.resolvido,c.atualizado_em,c.cod_emp,c.prioridade';
const visivelAoCliente = "(NOT c.resolvido OR c.atualizado_em > now() - INTERVAL '24 hours')";
const prioridades = new Set(['normal','alta','urgente']);
const maxImagem = 4 * 1024 * 1024;

function lerImagem(value){
  if(typeof value!=='string'||value.length>Math.ceil(maxImagem/3)*4+32)return null;
  const match=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if(!match)return null;
  const [,tipo,base64]=match;
  const bytes=Buffer.from(base64,'base64');
  if(bytes.length>maxImagem||bytes.toString('base64')!==base64)return null;
  const valido={
    'image/png':bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')),
    'image/jpeg':bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex')),
    'image/webp':bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP',
  };
  return valido[tipo]?{tipo,bytes}:null;
}
const empresaPermitida = `EXISTS (SELECT 1 FROM usuarios u WHERE u.id=$1 AND
  (EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$2)
   OR (u.cod_emp=$2 AND NOT EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu))))`;

router.use((req,res,next)=>{
  res.set('Cache-Control','no-store');
  next();
});
function cliente(req,res,next) {
  const usuario=obterSessao(req)?.usuario;
  if(!usuario?.id)return res.status(401).json({mensagem:'Entre no sistema para acessar o suporte.'});
  req.suporte={usuario,equipe:false};
  next();
}
async function equipe(req,res,next) {
  const sessao=obterSessaoSuporte(req)?.usuario;
  if(!sessao)return res.status(401).json({mensagem:'Acesse o Nexelo TomTicket com sua conta de suporte.'});
  try {
    const {rows}=await pool.query('SELECT id,login,sessao_versao FROM suporte_equipe WHERE id=$1 AND ativo',[sessao.id]);
    if(!rows[0]||rows[0].sessao_versao!==sessao.versao)return res.status(401).json({mensagem:'A sessão do TomTicket foi encerrada.'});
    req.suporte={usuario:rows[0],equipe:true};
    next();
  }catch(erro){return falha(res,erro);}
}
function falha(res,erro) {
  console.error('Suporte:',erro.code||erro.name);
  if(erro.code==='42P01')return res.status(503).json({mensagem:'Atualize o banco com database/suporte.sql.'});
  if(erro.code==='42703'){
    const migracao=erro.message.includes('imagem')?'suporte_imagens':erro.message.includes('avaliacao')?'suporte_avaliacao':'suporte_prioridade';
    return res.status(503).json({mensagem:`Atualize o banco com database/${migracao}.sql.`});
  }
  return res.status(500).json({mensagem:'Não foi possível concluir a operação de suporte.'});
}

const tentativas=new Map();
router.post('/central/login',async(req,res)=>{
  const {login,senha,chave_acesso}=req.body||{};
  const porChave=chave_acesso!==undefined;
  const credencial=porChave?chave_acesso:senha;
  if(!porChave&&!textoValido(login,150))return res.status(400).json({mensagem:'Informe o usuário.'});
  if(!textoValido(credencial,200)||credencial.length>200)return res.status(400).json({mensagem:porChave?'Informe a chave de acesso.':'Informe a senha.'});
  const agora=Date.now();
  for(const [ip,tentativa] of tentativas)if(tentativa.ate<=agora)tentativas.delete(ip);
  const ip=req.ip;
  const tentativa=tentativas.get(ip)||{total:0,ate:agora+5*60*1000};
  if(tentativa.total>=8||(!tentativas.has(ip)&&tentativas.size>=1000))return res.status(429).json({mensagem:'Muitas tentativas. Aguarde alguns minutos.'});
  tentativa.total++;
  tentativas.set(ip,tentativa);
  try{
    let usuario;
    if(porChave){
      const {rows}=await pool.query('SELECT id,login,chave_acesso,sessao_versao FROM suporte_equipe WHERE ativo AND chave_acesso IS NOT NULL');
      // Cada chave tem um salt próprio. Uma chave compartilhada não identifica a conta.
      for(const conta of rows){
        if(await verificarSenhaSuporte(credencial,conta.chave_acesso)){
          if(usuario)return res.status(401).json({mensagem:'A chave não identifica uma única conta. Use usuário e senha.'});
          usuario=conta;
        }
      }
    }else{
      const {rows}=await pool.query('SELECT id,login,senha_hash,sessao_versao FROM suporte_equipe WHERE login=$1 AND ativo',[login.trim().toLowerCase()]);
      if(await verificarSenhaSuporte(credencial,rows[0]?.senha_hash))usuario=rows[0];
    }
    if(!usuario)return res.status(401).json({mensagem:porChave?'Chave de acesso inválida.':'Usuário ou credencial inválidos.'});
    tentativas.delete(ip);
    criarSessaoSuporte(res,{id:usuario.id,versao:usuario.sessao_versao});
    return res.json({login:usuario.login});
  }catch(erro){return falha(res,erro);}
});
router.get('/central/sessao',equipe,(req,res)=>res.json({login:req.suporte.usuario.login}));
router.post('/central/logout',(req,res)=>{excluirSessaoSuporte(req,res);return res.json({sucesso:true});});
router.get('/central/ofertas',equipe,async(_req,res)=>{
  try{
    const {rows}=await pool.query('SELECT * FROM catalogo_planos ORDER BY preco,nome');
    return res.json({ofertas:rows});
  }catch(erro){return falha(res,erro);}
});
router.post('/central/ofertas',equipe,salvarOferta);
router.put('/central/ofertas',equipe,salvarOferta);
async function salvarOferta(req,res){
  const {nome,preco,desconto,ativo}=req.body||{};
  const valido=valor=>typeof valor==='string'&&/^\d{1,8}(\.\d{1,2})?$/.test(valor);
  if(!textoValido(nome,60)||!valido(preco)||!valido(desconto)||Number(desconto)>100||typeof ativo!=='boolean'){
    return res.status(400).json({mensagem:'Confira o nome, a mensalidade e o desconto de 0 a 100%.'});
  }
  try{
    const sql=req.method==='POST'
      ? 'INSERT INTO catalogo_planos(nome,preco,desconto,ativo) VALUES($1,$2,$3,$4) RETURNING *'
      : 'UPDATE catalogo_planos SET preco=$2,desconto=$3,ativo=$4 WHERE nome=$1 RETURNING *';
    const result=await pool.query(sql,[nome.trim(),preco,desconto,ativo]);
    if(!result.rowCount)return res.status(404).json({mensagem:'Plano não encontrado.'});
    return res.json(result.rows[0]);
  }catch(erro){
    if(erro.code==='23505')return res.status(409).json({mensagem:'Já existe um plano com esse nome.'});
    return falha(res,erro);
  }
}
router.get('/central/planos',equipe,async(_req,res)=>{
  try {
    const {rows}=await pool.query(`SELECT p.id,p.cod_emp,p.nome_plano,p.valor,p.tipo_plano,
      COALESCE(NULLIF(e.nome_fantasia,''),e.razao_social) AS empresa
      FROM planos p JOIN empresa e ON e.id_empresa=p.cod_emp
      WHERE upper(p.status)='PENDENTE' ORDER BY p.criado_em,p.id`);
    return res.json({planos:rows});
  } catch(erro){return falha(res,erro);}
});
router.patch('/central/planos/:id/aprovar',equipe,async(req,res)=>{
  if(!idValido(req.params.id)||!idValido(req.body?.empresa))return res.status(400).json({mensagem:'Solicitação inválida.'});
  try {
    const result=await pool.query(`UPDATE planos SET status='ATIVO',
      data_inicio=(now() AT TIME ZONE 'America/Fortaleza')::date, atualizado_em=CURRENT_TIMESTAMP
      WHERE id=$1 AND cod_emp=$2 AND upper(status)='PENDENTE' RETURNING id`,[req.params.id,req.body.empresa]);
    if(!result.rowCount)return res.status(409).json({mensagem:'Esta solicitação já foi processada ou cancelada.'});
    return res.json({sucesso:true});
  } catch(erro){return falha(res,erro);}
});
router.get('/central/empresas',equipe,async(_req,res)=>{
  try{
    const result=await pool.query(`SELECT e.id_empresa AS id,COALESCE(NULLIF(e.nome_fantasia,''),e.razao_social) AS nome,
      e.ativo,COUNT(c.id) FILTER(WHERE NOT c.resolvido)::int AS abertos
      FROM empresa e LEFT JOIN suporte_chamados c ON c.cod_emp=e.id_empresa GROUP BY e.id_empresa ORDER BY nome`);
    return res.json({empresas:result.rows});
  }catch(erro){return falha(res,erro);}
});
router.get('/central/chamados',equipe,async(req,res)=>{
  const {empresa}=req.query;
  if(empresa!==undefined&&!idValido(empresa))return res.status(400).json({mensagem:'Empresa inválida.'});
  try{
    const result=await pool.query(`SELECT ${campos},COALESCE(NULLIF(e.nome_fantasia,''),e.razao_social) AS empresa,
      f.nome AS funcao
      FROM suporte_chamados c JOIN empresa e ON e.id_empresa=c.cod_emp
      LEFT JOIN usuarios u ON u.id=c.usuario_id
      LEFT JOIN funcoes f ON f.id=u.cod_perfil
      WHERE ($1::bigint IS NULL OR c.cod_emp=$1)
      ORDER BY c.resolvido,
        CASE WHEN NOT c.resolvido THEN CASE c.prioridade WHEN 'urgente' THEN 0 WHEN 'alta' THEN 1 ELSE 2 END END,
        c.atualizado_em DESC,c.id DESC`,[empresa??null]);
    return res.json({chamados:result.rows});
  }catch(erro){return falha(res,erro);}
});
router.get('/empresas/:empresa/chamados',cliente,async(req,res)=>{
  const {empresa}=req.params;
  if(!idValido(empresa))return res.status(400).json({mensagem:'Empresa inválida.'});
  try{
    const args=[req.suporte.usuario.id,empresa];
    const access=await pool.query(`SELECT ${empresaPermitida} AS permitido`,args);
    if(!access.rows[0]?.permitido)return res.status(403).json({mensagem:'Você não tem acesso a esta empresa.'});
    if(req.query.contagem==='1'){
      const result=await pool.query('SELECT COUNT(*)::int AS total FROM suporte_chamados WHERE usuario_id=$1 AND cod_emp=$2 AND NOT resolvido',args);
      return res.set('Cache-Control','no-store').json(result.rows[0]);
    }
    const result=await pool.query(`SELECT ${campos} FROM suporte_chamados c WHERE c.usuario_id=$1 AND c.cod_emp=$2
      AND ${visivelAoCliente}
      ORDER BY c.resolvido,c.atualizado_em DESC,c.id DESC`,args);
    return res.json({chamados:result.rows});
  }catch(erro){return falha(res,erro);}
});
router.post('/empresas/:empresa/chamados',cliente,async(req,res)=>{
  const {empresa}=req.params,{assunto,texto='',prioridade='normal',imagem}=req.body||{};
  const anexo=imagem===undefined?null:lerImagem(imagem);
  if(imagem!==undefined&&!anexo)return res.status(400).json({mensagem:'Envie uma imagem PNG, JPEG ou WebP de até 4 MB.'});
  const {usuario}=req.suporte;
  if(!idValido(empresa)||!textoValido(assunto,140)||typeof texto!=='string'||texto.trim().length>3000||(!texto.trim()&&!anexo))return res.status(400).json({mensagem:'Informe o assunto e descreva o problema ou anexe uma foto.'});
  if(!prioridades.has(prioridade))return res.status(400).json({mensagem:'Selecione uma prioridade válida.'});
  try {
    const result=await pool.query(`WITH chamado AS (
        INSERT INTO suporte_chamados(usuario_id,cod_emp,solicitante,assunto,prioridade)
        SELECT $1,$2,$3,$4,$6 WHERE ${empresaPermitida}
        RETURNING id
      ), mensagem AS (
        INSERT INTO suporte_mensagens(chamado_id,autor,texto,imagem,imagem_tipo)
        SELECT id,$3,$5,$7,$8 FROM chamado
      ) SELECT id FROM chamado`,[usuario.id,empresa,usuario.nome,assunto.trim(),texto.trim(),prioridade,anexo?.bytes??null,anexo?.tipo??null]);
    if(!result.rowCount)return res.status(403).json({mensagem:'Você não tem acesso a esta empresa.'});
    return res.status(201).json({id:result.rows[0].id});
  }catch(erro){return falha(res,erro);}
});

const escopoChamado=`c.id=$1 AND ($3::boolean OR (c.usuario_id=$2 AND EXISTS (
  SELECT 1 FROM usuarios u WHERE u.id=$2 AND
  (EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=c.cod_emp)
   OR (u.cod_emp=c.cod_emp AND NOT EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu))))))`;
function validarChamado(req,res,next){
  if(!idValido(req.params.id))return res.status(400).json({mensagem:'Chamado inválido.'});
  next();
}
router.get('/chamados/:id',cliente,validarChamado,consultarChamado);
router.get('/central/chamados/:id',equipe,validarChamado,consultarChamado);
async function consultarChamado(req,res){
  const {usuario,equipe}=req.suporte;
  try {
    const result=await pool.query(`SELECT ${campos}, (to_jsonb(c)->>'avaliacao')::smallint AS avaliacao,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'autor',m.autor,'equipe',m.equipe,
        'texto',m.texto,'criado_em',m.criado_em,'tem_imagem',m.imagem_tipo IS NOT NULL) ORDER BY m.id)
        FROM suporte_mensagens m WHERE m.chamado_id=c.id),'[]') AS mensagens
      FROM suporte_chamados c WHERE ${escopoChamado}`,[req.params.id,usuario.id,equipe]);
    if(!result.rowCount)return res.status(404).json({mensagem:'Chamado não encontrado.'});
    const {mensagens,...chamado}=result.rows[0];
    return res.json({chamado,mensagens});
  }catch(erro){return falha(res,erro);}
}
router.post('/chamados/:id/avaliacao',cliente,validarChamado,async(req,res)=>{
  const {nota}=req.body||{};
  if(!Number.isInteger(nota)||nota<1||nota>5)return res.status(400).json({mensagem:'Escolha uma nota de 1 a 5 estrelas.'});
  try{
    const result=await pool.query(`UPDATE suporte_chamados c SET avaliacao=$4
      WHERE ${escopoChamado} AND c.resolvido AND ${visivelAoCliente} AND c.avaliacao IS NULL
      RETURNING avaliacao`,[req.params.id,req.suporte.usuario.id,false,nota]);
    if(!result.rowCount)return res.status(409).json({mensagem:'Este chamado está indisponível para avaliação ou já foi avaliado.'});
    return res.status(201).json(result.rows[0]);
  }catch(erro){return falha(res,erro);}
});
router.post('/chamados/:id/mensagens',cliente,validarChamado,enviarMensagem);
router.post('/central/chamados/:id/mensagens',equipe,validarChamado,enviarMensagem);
router.get('/chamados/:id/mensagens/:mensagem/imagem',cliente,validarChamado,consultarImagem);
router.get('/central/chamados/:id/mensagens/:mensagem/imagem',equipe,validarChamado,consultarImagem);
async function consultarImagem(req,res){
  const {usuario,equipe}=req.suporte;
  if(!idValido(req.params.mensagem))return res.status(400).json({mensagem:'Mensagem inválida.'});
  try{
    const result=await pool.query(`SELECT m.imagem,m.imagem_tipo FROM suporte_chamados c
      JOIN suporte_mensagens m ON m.chamado_id=c.id
      WHERE ${escopoChamado} AND ($3 OR ${visivelAoCliente}) AND m.id=$4 AND m.imagem IS NOT NULL`,
      [req.params.id,usuario.id,equipe,req.params.mensagem]);
    const imagem=result.rows[0];
    if(!imagem)return res.status(404).json({mensagem:'Imagem não encontrada.'});
    return res.set({'Content-Type':imagem.imagem_tipo,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}).send(imagem.imagem);
  }catch(erro){return falha(res,erro);}
}
async function enviarMensagem(req,res){
  const {usuario,equipe}=req.suporte,{texto='',imagem}=req.body||{};
  const anexo=imagem===undefined?null:lerImagem(imagem);
  if(imagem!==undefined&&!anexo)return res.status(400).json({mensagem:'Envie uma imagem PNG, JPEG ou WebP de até 4 MB.'});
  if(typeof texto!=='string'||texto.trim().length>3000||(!texto.trim()&&!anexo))return res.status(400).json({mensagem:'Escreva uma mensagem de até 3.000 caracteres ou anexe uma imagem.'});
  try{
    const result=await pool.query(`WITH chamado AS (
      UPDATE suporte_chamados c SET atualizado_em=now() WHERE ${escopoChamado} AND NOT c.resolvido RETURNING id
    ) INSERT INTO suporte_mensagens(chamado_id,autor,equipe,texto,imagem,imagem_tipo)
      SELECT id,$4,$3,$5,$6,$7 FROM chamado RETURNING id`,[req.params.id,usuario.id,equipe,equipe?'Suporte Nexelo':usuario.nome,texto.trim(),anexo?.bytes??null,anexo?.tipo??null]);
    if(!result.rowCount)return res.status(409).json({mensagem:'Chamado indisponível ou já resolvido.'});
    return res.status(201).json({id:result.rows[0].id});
  }catch(erro){return falha(res,erro);}
}
router.patch('/central/chamados/:id/situacao',equipe,validarChamado,async(req,res)=>{
  const {resolvido}=req.body||{};
  if(typeof resolvido!=='boolean')return res.status(400).json({mensagem:'Situação inválida.'});
  try{
    const result=await pool.query(`UPDATE suporte_chamados
      SET resolvido=$2, atualizado_em=CASE WHEN resolvido IS DISTINCT FROM $2 THEN now() ELSE atualizado_em END
      WHERE id=$1 RETURNING id`,[req.params.id,resolvido]);
    if(!result.rowCount)return res.status(404).json({mensagem:'Chamado não encontrado.'});
    return res.json({resolvido});
  }catch(erro){return falha(res,erro);}
});
module.exports=router;
