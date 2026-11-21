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
function texto(valor, campo, limite) {
  if (typeof valor !== 'string' || !valor.trim()) falhar(`${campo} é obrigatório.`);
  const resultado = valor.trim();
  if (resultado.length > limite) falhar(`${campo} deve ter no máximo ${limite} caracteres.`);
  return resultado;
}
function validar(corpo) {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) falhar('Envie um objeto JSON.');
  if (!['string', 'number'].includes(typeof corpo.preco)
    || !/^\d{1,15}(\.\d{1,2})?$/.test(String(corpo.preco))) {
    falhar('preco deve ser um decimal não negativo com até duas casas decimais.');
  }
  if (corpo.ativo !== undefined && typeof corpo.ativo !== 'boolean') falhar('ativo deve ser booleano.');
  return [texto(corpo.cod_adicional, 'cod_adicional', 20), texto(corpo.nome, 'nome', 150),
    String(corpo.preco), corpo.ativo === undefined ? true : corpo.ativo];
}
function erro(res, problema) {
  if (problema.status) return res.status(problema.status).json({ sucesso: false, mensagem: problema.message });
  if (problema.code === '23505') return res.status(409).json({ sucesso: false, mensagem: 'Já existe um adicional com os dados informados.' });
  if (problema.code === '23503') return res.status(409).json({ sucesso: false, mensagem: 'Este adicional possui vínculos e não pode ser excluído.' });
  if (['23502', '23514', '22001', '22003'].includes(problema.code)) return res.status(400).json({ sucesso: false, mensagem: 'Dados incompatíveis com as regras da tabela.' });
  console.error('Erro em adicionais:', problema);
  return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
}
async function listarAdicionais(req, res) {
  try {
    const valores = [codEmpresa(req)];
    let filtro = ' WHERE cod_emp=$1';
    if (req.query.ativo !== undefined) {
      if (!['true', 'false'].includes(String(req.query.ativo))) falhar('ativo deve ser true ou false.');
      valores.push(String(req.query.ativo) === 'true'); filtro += ' AND ativo=$2';
    }
    const resultado = await pool.query(`SELECT * FROM adicionais${filtro} ORDER BY nome,id`, valores);
    return res.json({ sucesso: true, adicionais: resultado.rows });
  } catch (problema) { return erro(res, problema); }
}
async function buscarAdicional(req, res) {
  try {
    const resultado = await pool.query('SELECT * FROM adicionais WHERE id=$1 AND cod_emp=$2', [id(req.params.id), codEmpresa(req)]);
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Adicional não encontrado.' });
    return res.json({ sucesso: true, adicional: resultado.rows[0] });
  } catch (problema) { return erro(res, problema); }
}
async function criarAdicional(req, res) {
  try {
    const resultado = await pool.query(
      `INSERT INTO adicionais (cod_adicional,nome,preco,ativo,cod_emp,criado_em,atualizado_em)
       VALUES ($1,$2,$3,$4,$5,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) RETURNING *`, [...validar(req.body), codEmpresa(req)],
    );
    return res.status(201).json({ sucesso: true, mensagem: 'Adicional criado com sucesso.', adicional: resultado.rows[0] });
  } catch (problema) { return erro(res, problema); }
}
async function editarAdicional(req, res) {
  try {
    const resultado = await pool.query(
      `UPDATE adicionais SET cod_adicional=$1,nome=$2,preco=$3,ativo=$4,
       atualizado_em=CURRENT_TIMESTAMP WHERE id=$5 AND cod_emp=$6 RETURNING *`, [...validar(req.body), id(req.params.id), codEmpresa(req)],
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Adicional não encontrado.' });
    return res.json({ sucesso: true, mensagem: 'Adicional atualizado com sucesso.', adicional: resultado.rows[0] });
  } catch (problema) { return erro(res, problema); }
}
async function excluirAdicional(req, res) {
  try {
    const resultado = await pool.query('DELETE FROM adicionais WHERE id=$1 AND cod_emp=$2 RETURNING id', [id(req.params.id), codEmpresa(req)]);
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Adicional não encontrado.' });
    return res.json({ sucesso: true, mensagem: 'Adicional excluído com sucesso.', id: resultado.rows[0].id });
  } catch (problema) { return erro(res, problema); }
}

module.exports = { listarAdicionais, buscarAdicional, criarAdicional, editarAdicional, excluirAdicional };
