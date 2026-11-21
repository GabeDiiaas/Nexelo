const pool = require('../database');
const { codEmpresa } = require('../utils/empresa');

function falhar(mensagem, status = 400) { throw Object.assign(new Error(mensagem), { status }); }
function id(valor, campo, opcional = false) {
  if (opcional && (valor == null || valor === '')) return null;
  if (!['string', 'number'].includes(typeof valor)
    || (typeof valor === 'number' && !Number.isSafeInteger(valor))
    || !/^[1-9]\d*$/.test(String(valor)) || String(valor).length > 19
    || BigInt(valor) > 9223372036854775807n) falhar(`${campo} deve ser um inteiro positivo válido.`);
  return String(valor);
}
function inteiro(valor, campo, opcional = false) {
  const resultado = id(valor, campo, opcional);
  if (resultado !== null && BigInt(resultado) > 2147483647n) falhar(`${campo} excede o limite permitido.`);
  return resultado;
}
function texto(valor, campo, limite, obrigatorio = false) {
  if (valor == null || valor === '') {
    if (obrigatorio) falhar(`${campo} é obrigatório.`);
    return null;
  }
  if (typeof valor !== 'string' || (limite && valor.trim().length > limite)) falhar(`${campo} inválido.`);
  const resultado = valor.trim();
  if (obrigatorio && !resultado) falhar(`${campo} é obrigatório.`);
  return resultado || null;
}
function data(valor, campo) {
  if (valor == null || valor === '') return null;
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)
    || Number.isNaN(Date.parse(`${valor}T00:00:00Z`))) falhar(`${campo} deve estar no formato AAAA-MM-DD.`);
  return valor;
}
function dados(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) falhar('Envie um objeto JSON.');
  const cpfBruto = texto(body.cpf, 'cpf', 20);
  const cpf = cpfBruto ? cpfBruto.replace(/\D/g, '') : null;
  if (cpf && cpf.length !== 11) falhar('cpf deve possuir 11 dígitos.');
  const email = texto(body.email, 'email', 150);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) falhar('email inválido.');
  let salario = null;
  if (body.salario !== undefined && body.salario !== null && body.salario !== '') {
    if (!['string', 'number'].includes(typeof body.salario)
      || !/^\d{1,15}(\.\d{1,2})?$/.test(String(body.salario)) || Number(body.salario) < 0) {
      falhar('salario deve ser um decimal não negativo com ponto decimal.');
    }
    salario = String(body.salario);
  }
  if (body.ativo !== undefined && typeof body.ativo !== 'boolean') falhar('ativo deve ser booleano.');
  return [id(body.cargo_id, 'cargo_id', true), texto(body.nome, 'nome', 150, true), cpf,
    email?.toLowerCase() || null, texto(body.telefone, 'telefone', 20),
    data(body.data_nascimento, 'data_nascimento'), data(body.data_admissao, 'data_admissao'),
    salario, texto(body.endereco, 'endereco'), body.ativo === undefined ? true : body.ativo,
    inteiro(body.cod_perfil, 'cod_perfil', true), id(body.cod_usu, 'cod_usu', true)];
}
async function validarUsuarioVinculado(codEmp, codUsu, funcionarioId = null) {
  if (!codUsu) return;
  const usuario = await pool.query(
    `SELECT 1 FROM usuarios u WHERE u.cod_usu=$2 AND (u.cod_emp=$1 OR EXISTS
      (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1)) LIMIT 1`,
    [codEmp, codUsu],
  );
  if (!usuario.rows.length) falhar('Usuário não encontrado nesta empresa.', 404);
  const vinculado = await pool.query(
    'SELECT id FROM funcionarios WHERE cod_emp=$1 AND cod_usu=$2 AND ($3::bigint IS NULL OR id<>$3::bigint) LIMIT 1',
    [codEmp, codUsu, funcionarioId],
  );
  if (vinculado.rows.length) falhar('Este usuário já está vinculado a outro funcionário.', 409);
}
const consulta = `SELECT f.*,c.nome AS cargo_nome,p.nome AS perfil_nome,p.cod_fun AS perfil_codigo
  FROM funcionarios f
  LEFT JOIN cargos c ON c.id=f.cargo_id AND c.cod_emp=f.cod_emp
  LEFT JOIN funcoes p ON p.id=f.cod_perfil AND (p.cod_emp=f.cod_emp OR p.cod_emp IS NULL)`;
function responderErro(res, erro) {
  if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
  if (erro.code === '23503') return res.status(409).json({ sucesso: false, mensagem: 'Cargo inexistente ou funcionário vinculado a outro cadastro.' });
  if (erro.code === '23505') return res.status(409).json({ sucesso: false, mensagem: 'Funcionário já cadastrado com os dados informados.' });
  if (['23514', '23502', '22001', '22003', '22007', '22008'].includes(erro.code)) {
    return res.status(400).json({ sucesso: false, mensagem: 'Dados incompatíveis com as regras da tabela.' });
  }
  console.error('Erro em funcionários:', erro);
  return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
}
async function listarFuncionarios(req, res) {
  try {
    const valores = [codEmpresa(req)];
    let filtro = ' WHERE f.cod_emp=$1';
    if (req.query.ativo !== undefined) {
      if (!['true', 'false'].includes(String(req.query.ativo))) falhar('ativo deve ser true ou false.');
      valores.push(req.query.ativo === 'true');
      filtro += ' AND f.ativo=$2';
    }
    const resultado = await pool.query(`${consulta}${filtro} ORDER BY f.nome,f.id`, valores);
    return res.json({ sucesso: true, funcionarios: resultado.rows });
  } catch (erro) { return responderErro(res, erro); }
}
async function buscarFuncionario(req, res) {
  try {
    const resultado = await pool.query(`${consulta} WHERE f.id=$1 AND f.cod_emp=$2`, [id(req.params.id, 'id'), codEmpresa(req)]);
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Funcionário não encontrado.' });
    return res.json({ sucesso: true, funcionario: resultado.rows[0] });
  } catch (erro) { return responderErro(res, erro); }
}
async function criarFuncionario(req, res) {
  try {
    const valores = dados(req.body);
    const empresa = codEmpresa(req);
    await validarUsuarioVinculado(empresa, valores[11]);
    valores.push(empresa);
    const resultado = await pool.query(
      `INSERT INTO funcionarios (cargo_id,nome,cpf,email,telefone,data_nascimento,data_admissao,
          salario,endereco,ativo,cod_perfil,cod_usu,cod_emp,criado_em,atualizado_em)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
       RETURNING *`, valores,
    );
    return res.status(201).json({ sucesso: true, funcionario: resultado.rows[0] });
  } catch (erro) { return responderErro(res, erro); }
}
async function editarFuncionario(req, res) {
  try {
    const dadosFuncionario = dados(req.body), funcionarioId = id(req.params.id, 'id'), empresa = codEmpresa(req);
    await validarUsuarioVinculado(empresa, dadosFuncionario[11], funcionarioId);
    const valores = [...dadosFuncionario, funcionarioId, empresa];
    const resultado = await pool.query(
      `UPDATE funcionarios SET cargo_id=$1,nome=$2,cpf=$3,email=$4,telefone=$5,
       data_nascimento=$6,data_admissao=$7,salario=$8,endereco=$9,ativo=$10,
        cod_perfil=$11,cod_usu=$12,atualizado_em=CURRENT_TIMESTAMP WHERE id=$13 AND cod_emp=$14 RETURNING *`, valores,
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Funcionário não encontrado.' });
    return res.json({ sucesso: true, funcionario: resultado.rows[0] });
  } catch (erro) { return responderErro(res, erro); }
}
async function excluirFuncionario(req, res) {
  try {
    const resultado = await pool.query('DELETE FROM funcionarios WHERE id=$1 AND cod_emp=$2 RETURNING id', [id(req.params.id, 'id'), codEmpresa(req)]);
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Funcionário não encontrado.' });
    return res.json({ sucesso: true, mensagem: 'Funcionário excluído com sucesso.', id: resultado.rows[0].id });
  } catch (erro) { return responderErro(res, erro); }
}

module.exports = { listarFuncionarios, buscarFuncionario, criarFuncionario, editarFuncionario, excluirFuncionario };
