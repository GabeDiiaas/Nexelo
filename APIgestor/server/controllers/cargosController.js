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
  let salario = '0';
  if (corpo.salario_base !== undefined && corpo.salario_base !== null && corpo.salario_base !== '') {
    if (!['string', 'number'].includes(typeof corpo.salario_base)
      || !/^\d{1,15}(\.\d{1,2})?$/.test(String(corpo.salario_base))) {
      falhar('salario_base deve ser um decimal não negativo com até duas casas decimais.');
    }
    salario = String(corpo.salario_base);
  }
  if (corpo.ativo !== undefined && typeof corpo.ativo !== 'boolean') falhar('ativo deve ser booleano.');
  return [texto(corpo.nome, 'nome', 100, true), texto(corpo.descricao, 'descricao'),
    salario, corpo.ativo === undefined ? true : corpo.ativo, texto(corpo.cod_cargo, 'cod_cargo', 20)];
}
function erro(res, problema) {
  if (problema.status) return res.status(problema.status).json({ sucesso: false, mensagem: problema.message });
  if (problema.code === '23503') return res.status(409).json({ sucesso: false, mensagem: 'Este cargo está vinculado a um ou mais funcionários e não pode ser excluído.' });
  if (problema.code === '23505') return res.status(409).json({ sucesso: false, mensagem: 'Já existe um cargo com os dados informados.' });
  if (['23502', '23514', '22001', '22003'].includes(problema.code)) return res.status(400).json({ sucesso: false, mensagem: 'Dados incompatíveis com as regras da tabela.' });
  console.error('Erro em cargos:', problema);
  return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
}
async function listarCargos(req, res) {
  try {
    const valores = [codEmpresa(req)];
    let filtro = ' WHERE cod_emp=$1';
    if (req.query.ativo !== undefined) {
      if (!['true', 'false'].includes(String(req.query.ativo))) falhar('ativo deve ser true ou false.');
      valores.push(String(req.query.ativo) === 'true');
      filtro += ' AND ativo=$2';
    }
    const resultado = await pool.query(`SELECT * FROM cargos${filtro} ORDER BY nome,id`, valores);
    return res.json({ sucesso: true, cargos: resultado.rows });
  } catch (problema) { return erro(res, problema); }
}
async function buscarCargo(req, res) {
  try {
    const resultado = await pool.query('SELECT * FROM cargos WHERE id=$1 AND cod_emp=$2', [id(req.params.id), codEmpresa(req)]);
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Cargo não encontrado.' });
    return res.json({ sucesso: true, cargo: resultado.rows[0] });
  } catch (problema) { return erro(res, problema); }
}
async function criarCargo(req, res) {
  try {
    const resultado = await pool.query(
      `INSERT INTO cargos (nome,descricao,salario_base,ativo,cod_cargo,cod_emp,criado_em)
       VALUES ($1,$2,$3,$4,$5,$6,CURRENT_TIMESTAMP) RETURNING *`, [...validar(req.body), codEmpresa(req)],
    );
    return res.status(201).json({ sucesso: true, mensagem: 'Cargo criado com sucesso.', cargo: resultado.rows[0] });
  } catch (problema) { return erro(res, problema); }
}
async function editarCargo(req, res) {
  try {
    const resultado = await pool.query(
      `UPDATE cargos SET nome=$1,descricao=$2,salario_base=$3,ativo=$4,cod_cargo=$5
       WHERE id=$6 AND cod_emp=$7 RETURNING *`, [...validar(req.body), id(req.params.id), codEmpresa(req)],
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Cargo não encontrado.' });
    return res.json({ sucesso: true, mensagem: 'Cargo atualizado com sucesso.', cargo: resultado.rows[0] });
  } catch (problema) { return erro(res, problema); }
}
async function excluirCargo(req, res) {
  try {
    const resultado = await pool.query('DELETE FROM cargos WHERE id=$1 AND cod_emp=$2 RETURNING id', [id(req.params.id), codEmpresa(req)]);
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Cargo não encontrado.' });
    return res.json({ sucesso: true, mensagem: 'Cargo excluído com sucesso.', id: resultado.rows[0].id });
  } catch (problema) { return erro(res, problema); }
}

module.exports = { listarCargos, buscarCargo, criarCargo, editarCargo, excluirCargo };
