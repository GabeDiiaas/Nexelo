const router = require('express').Router({ mergeParams: true });
const pool = require('../database');
const { obterSessao } = require('../session');


router.use(async (req, res, next) => {
  const usuario = obterSessao(req)?.usuario;
  if (!usuario) return res.status(401).json({ mensagem: 'Entre para consultar os planos.' });
  if (!/^[1-9]\d{0,17}$/.test(req.params.empresa)) return res.status(400).json({ mensagem: 'Loja inválida.' });
  try {
    const acesso = await pool.query(`SELECT COALESCE(u.cod_perfil=1 OR f.cod_fun::text IN ('0','1') OR UPPER(f.nome)='ADMINISTRADOR', false) AS administrador
      FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil WHERE u.id=$1 AND
      (EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$2)
       OR (u.cod_emp=$2 AND NOT EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu)))`, [usuario.id, req.params.empresa]);
    if (!acesso.rowCount) return res.status(403).json({ mensagem: 'Sem acesso a esta loja.' });
    res.locals.administrador = acesso.rows[0].administrador;
    next();
  } catch { res.status(503).json({ mensagem: 'Não foi possível verificar o acesso à loja.' }); }
});

router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT id,nome_plano,valor,tipo_plano,status FROM planos WHERE cod_emp=$1 ORDER BY id DESC', [req.params.empresa]);
    const {rows:ofertas}=await pool.query('SELECT nome,preco,desconto,valor FROM catalogo_planos WHERE ativo ORDER BY preco,nome');
    res.json({ planos: result.rows, ofertas, podeContratar: res.locals.administrador });
  } catch { res.status(503).json({ mensagem: 'Não foi possível consultar os planos.' }); }
});

router.post('/', async (req, res) => {
  if (!res.locals.administrador) return res.status(403).json({ mensagem: 'Somente administradores podem contratar planos.' });
  if (typeof req.body?.nome !== 'string') return res.status(400).json({ mensagem: 'Selecione um plano disponível.' });
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const {rows:[oferta]}=await client.query('SELECT nome,valor FROM catalogo_planos WHERE nome=$1 AND ativo FOR SHARE',[req.body.nome]);
    if(!oferta||Number(req.body.valor)!==Number(oferta.valor)){
      await client.query('ROLLBACK');
      return res.status(409).json({mensagem:'Oferta alterada. Confira o preço e selecione novamente.'});
    }
    await client.query('SELECT id_empresa FROM empresa WHERE id_empresa=$1 FOR UPDATE', [req.params.empresa]);
    const result = await client.query(`INSERT INTO planos(cod_emp,nome_plano,valor,valor_parcela,status)
      SELECT $1::bigint,$2::varchar,$3::numeric,$3,'PENDENTE' WHERE NOT EXISTS
      (SELECT 1 FROM planos WHERE cod_emp=$1 AND lower(nome_plano)=lower($2) AND upper(status) IN ('ATIVO','PENDENTE'))
      RETURNING id,nome_plano,valor,tipo_plano,status`, [req.params.empresa, oferta.nome, oferta.valor]);
    await client.query('COMMIT');
    if (!result.rowCount) return res.status(409).json({ mensagem: 'Esta loja já possui este plano ativo ou pendente.' });
    res.status(201).json(result.rows[0]);
  } catch {
    if (client) await client.query('ROLLBACK').catch(()=>{});
    res.status(503).json({ mensagem: 'Não foi possível registrar a contratação.' });
  } finally { client?.release(); }
});
router.patch('/:id/cancelar', async (req, res) => {
  if (!res.locals.administrador) return res.status(403).json({ mensagem: 'Somente administradores podem cancelar planos.' });
  if (!/^[1-9]\d{0,17}$/.test(req.params.id)) return res.status(400).json({ mensagem: 'Plano inválido.' });
  try {
    const result = await pool.query(
      `UPDATE planos SET status='CANCELADO', renovacao_automatica=false, atualizado_em=CURRENT_TIMESTAMP
       WHERE cod_emp=$1 AND id=$2 AND upper(status) IN ('ATIVO','PENDENTE')
       RETURNING id,nome_plano,valor,tipo_plano,status`, [req.params.empresa, req.params.id]);
    if (!result.rowCount) return res.status(409).json({ mensagem: 'O plano já foi alterado. Atualize a página.' });
    return res.json(result.rows[0]);
  } catch {
    return res.status(503).json({ mensagem: 'Não foi possível cancelar o plano.' });
  }
});
module.exports = router;
