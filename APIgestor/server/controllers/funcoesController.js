const pool = require('../database');
const { codEmpresa } = require('../utils/empresa');

function falhar(mensagem, status = 400) { throw Object.assign(new Error(mensagem), { status }); }
function id(valor) {
  if (!['string', 'number'].includes(typeof valor)
    || (typeof valor === 'number' && !Number.isSafeInteger(valor))
    || !/^[1-9]\d*$/.test(String(valor)) || BigInt(valor) > 9223372036854775807n) {
    falhar('id deve ser um inteiro positivo válido.');
  }
  return String(valor);
}
function texto(valor, campo, limite, obrigatorio = false) {
  if (valor == null || valor === '') {
    if (obrigatorio) falhar(`${campo} é obrigatório.`);
    return null;
  }
  if (typeof valor !== 'string') falhar(`${campo} deve ser um texto.`);
  const resultado = valor.trim();
  if (obrigatorio && !resultado) falhar(`${campo} é obrigatório.`);
  if (limite && resultado.length > limite) falhar(`${campo} deve ter no máximo ${limite} caracteres.`);
  return resultado || null;
}
function validar(corpo) {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) falhar('Envie um objeto JSON.');
  if (corpo.ativo !== undefined && typeof corpo.ativo !== 'boolean') falhar('ativo deve ser booleano.');
  return [texto(corpo.nome, 'nome', 150, true), texto(corpo.descricao, 'descricao', 2000),
    corpo.ativo === undefined ? true : corpo.ativo, texto(corpo.cod_fun, 'cod_fun', 100)];
}
function erro(res, problema) {
  if (problema.status) return res.status(problema.status).json({ sucesso: false, mensagem: problema.message });
  if (problema.code === '23503') return res.status(409).json({ sucesso: false, mensagem: 'Esta função possui usuários, funcionários ou permissões vinculadas e não pode ser excluída.' });
  if (problema.code === '23505') return res.status(409).json({ sucesso: false, mensagem: 'Já existe uma função com os dados informados nesta empresa.' });
  if (['23502', '23514', '22001', '22003'].includes(problema.code)) return res.status(400).json({ sucesso: false, mensagem: 'Dados incompatíveis com as regras da tabela.' });
  console.error('Erro em funções:', problema);
  return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
}
async function listarFuncoes(req, res) {
  try {
    const valores = [codEmpresa(req)];
    let filtro = ' WHERE (cod_emp=$1 OR cod_emp IS NULL)';
    if (req.query.ativo !== undefined) {
      if (!['true', 'false'].includes(String(req.query.ativo))) falhar('ativo deve ser true ou false.');
      valores.push(String(req.query.ativo) === 'true');
      filtro += ' AND ativo=$2';
    }
    const resultado = await pool.query(`SELECT id,nome,descricao,ativo,criado_em,cod_fun,cod_emp FROM funcoes${filtro} ORDER BY nome,id`, valores);
    return res.json({ sucesso: true, funcoes: resultado.rows });
  } catch (problema) { return erro(res, problema); }
}
async function buscarFuncao(req, res) {
  try {
    const resultado = await pool.query(
      'SELECT id,nome,descricao,ativo,criado_em,cod_fun,cod_emp FROM funcoes WHERE id=$1 AND (cod_emp=$2 OR cod_emp IS NULL)',
      [id(req.params.id), codEmpresa(req)],
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Função não encontrada.' });
    return res.json({ sucesso: true, funcao: resultado.rows[0] });
  } catch (problema) { return erro(res, problema); }
}
async function criarFuncao(req, res) {
  try {
    const resultado = await pool.query(
      `INSERT INTO funcoes (nome,descricao,ativo,cod_fun,cod_emp,criado_em)
       VALUES ($1,$2,$3,$4,$5,CURRENT_TIMESTAMP) RETURNING *`, [...validar(req.body), codEmpresa(req)],
    );
    return res.status(201).json({ sucesso: true, mensagem: 'Função criada com sucesso.', funcao: resultado.rows[0] });
  } catch (problema) { return erro(res, problema); }
}
async function editarFuncao(req, res) {
  try {
    const resultado = await pool.query(
      `UPDATE funcoes SET nome=$1,descricao=$2,ativo=$3,cod_fun=$4
       WHERE id=$5 AND (cod_emp=$6 OR cod_emp IS NULL) RETURNING *`, [...validar(req.body), id(req.params.id), codEmpresa(req)],
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Função não encontrada.' });
    return res.json({ sucesso: true, mensagem: 'Função atualizada com sucesso.', funcao: resultado.rows[0] });
  } catch (problema) { return erro(res, problema); }
}
async function excluirFuncao(req, res) {
  try {
    const resultado = await pool.query('DELETE FROM funcoes WHERE id=$1 AND (cod_emp=$2 OR cod_emp IS NULL) RETURNING id', [id(req.params.id), codEmpresa(req)]);
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Função não encontrada.' });
    return res.json({ sucesso: true, mensagem: 'Função excluída com sucesso.', id: resultado.rows[0].id });
  } catch (problema) { return erro(res, problema); }
}

module.exports = { listarFuncoes, buscarFuncao, criarFuncao, editarFuncao, excluirFuncao };
