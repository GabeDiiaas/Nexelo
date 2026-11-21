const pool = require('../database');
const { codEmpresa } = require('../utils/empresa');

function falhar(mensagem, status = 400) { throw Object.assign(new Error(mensagem), { status }); }
function codigo(valor) {
  if (!['string', 'number'].includes(typeof valor)
    || (typeof valor === 'number' && !Number.isSafeInteger(valor))
    || !/^[1-9]\d*$/.test(String(valor)) || BigInt(valor) > 9223372036854775807n) {
    falhar('cod_categoria deve ser um inteiro positivo válido.');
  }
  return String(valor);
}
function dados(corpo) {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) falhar('Envie um objeto JSON.');
  const nome = typeof corpo.nome === 'string' ? corpo.nome.trim() : '';
  if (!nome) falhar('nome é obrigatório.');
  if (nome.length > 150) falhar('nome deve ter no máximo 150 caracteres.');
  if (corpo.descricao != null && typeof corpo.descricao !== 'string') falhar('descricao deve ser um texto.');
  return [codigo(corpo.cod_categoria), nome, corpo.descricao?.trim() || null];
}
function responderErro(res, erro) {
  if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
  if (erro.code === '23505') return res.status(409).json({ sucesso: false, mensagem: 'Já existe uma categoria com este código nesta empresa.' });
  if (['23001', '23503'].includes(erro.code)) return res.status(409).json({ sucesso: false, mensagem: 'Esta categoria está vinculada a produtos e não pode ser excluída.' });
  if (['23502', '23514', '22001', '22003'].includes(erro.code)) return res.status(400).json({ sucesso: false, mensagem: 'Dados incompatíveis com as regras da tabela.' });
  console.error('Erro em categorias:', erro);
  return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
}
async function listarCategorias(req, res) {
  try {
    const resultado = await pool.query(
      `SELECT c.*,COUNT(p.id)::integer AS total_produtos
         FROM categorias c LEFT JOIN produtos p ON p.cod_categoria=c.cod_categoria AND p.cod_emp=c.cod_emp
        WHERE c.cod_emp=$1 GROUP BY c.cod_categoria,c.nome,c.descricao,c.cod_emp,c.criado_em
        ORDER BY c.nome,c.cod_categoria`, [codEmpresa(req)],
    );
    return res.json({ sucesso: true, categorias: resultado.rows });
  } catch (erro) { return responderErro(res, erro); }
}
async function criarCategoria(req, res) {
  try {
    const resultado = await pool.query(
      `INSERT INTO categorias (cod_categoria,nome,descricao,cod_emp,criado_em)
       VALUES ($1,$2,$3,$4,CURRENT_TIMESTAMP)
       ON CONFLICT (cod_emp,cod_categoria) DO UPDATE
         SET nome=EXCLUDED.nome,descricao=EXCLUDED.descricao
       RETURNING *`, [...dados(req.body), codEmpresa(req)],
    );
    return res.status(201).json({ sucesso: true, mensagem: 'Categoria criada com sucesso.', categoria: { ...resultado.rows[0], total_produtos: 0 } });
  } catch (erro) { return responderErro(res, erro); }
}
async function editarCategoria(req, res) {
  try {
    const entrada = dados(req.body);
    const anterior = codigo(req.params.codCategoria);
    const empresa = codEmpresa(req);
    const resultado = await pool.query(
      `UPDATE categorias SET cod_categoria=$1,nome=$2,descricao=$3
        WHERE cod_categoria=$4 AND cod_emp=$5 RETURNING *`, [...entrada, anterior, empresa],
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Categoria não encontrada.' });
    return res.json({ sucesso: true, mensagem: 'Categoria atualizada com sucesso.', categoria: resultado.rows[0] });
  } catch (erro) { return responderErro(res, erro); }
}
async function excluirCategoria(req, res) {
  let client;
  try {
    const categoria = codigo(req.params.codCategoria);
    const empresa = codEmpresa(req);
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query(
      'UPDATE produtos SET cod_categoria=NULL,atualizado_em=CURRENT_TIMESTAMP WHERE cod_categoria=$1 AND cod_emp=$2',
      [categoria, empresa],
    );
    const resultado = await client.query(
      'DELETE FROM categorias WHERE cod_categoria=$1 AND cod_emp=$2 RETURNING cod_categoria', [categoria, empresa],
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Categoria não encontrada.' });
    await client.query('COMMIT');
    return res.json({ sucesso: true, mensagem: 'Categoria excluída com sucesso. Os produtos vinculados ficaram sem categoria.' });
  } catch (erro) {
    if (client) await client.query('ROLLBACK');
    return responderErro(res, erro);
  } finally { if (client) client.release(); }
}

module.exports = { listarCategorias, criarCategoria, editarCategoria, excluirCategoria };
