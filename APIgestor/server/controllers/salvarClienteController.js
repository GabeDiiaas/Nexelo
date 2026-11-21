const pool = require('../database');
const { codEmpresa } = require('../utils/empresa');

async function salvarCliente(req, res) {
  const corpo = req.body;
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) {
    return res.status(400).json({ sucesso: false, mensagem: 'Envie um objeto JSON.' });
  }
  const erros = [];
  const editar = corpo.id !== undefined;
  if (editar && (!['string', 'number'].includes(typeof corpo.id)
    || (typeof corpo.id === 'number' && !Number.isSafeInteger(corpo.id))
    || !/^[1-9]\d*$/.test(String(corpo.id))
    || String(corpo.id).length > 19 || BigInt(corpo.id) > 9223372036854775807n)) erros.push('id inválido.');
  const limites = { nome: 150, cpf_cnpj: 14, email: 150, telefone: 20,
    cep: 8, endereco: 200, numero: 20, bairro: 100, cidade: 100, uf: 2, observacoes: null };
  const cliente = {};
  for (const campo of Object.keys(limites)) {
    if (corpo[campo] != null && typeof corpo[campo] !== 'string') erros.push(`${campo} deve ser texto.`);
    cliente[campo] = typeof corpo[campo] === 'string' ? corpo[campo].trim() || null : null;
  }
  cliente.tipo_pessoa = corpo.tipo_pessoa === undefined ? 'F'
    : (typeof corpo.tipo_pessoa === 'string' ? corpo.tipo_pessoa.trim().toUpperCase() : null);
  cliente.ativo = corpo.ativo === undefined ? true : corpo.ativo;
  cliente.uf = cliente.uf?.toUpperCase() || null;
  for (const campo of ['cpf_cnpj', 'cep']) {
    if (cliente[campo]) {
      if (!/^[\d.\/\s-]+$/.test(cliente[campo])) erros.push(`${campo} inválido.`);
      else cliente[campo] = cliente[campo].replace(/\D/g, '');
    }
  }
  if (!cliente.nome) erros.push('nome é obrigatório.');
  if (!['F', 'J'].includes(cliente.tipo_pessoa)) erros.push('tipo_pessoa deve ser F ou J.');
  if (typeof cliente.ativo !== 'boolean') erros.push('ativo deve ser booleano.');
  if (cliente.cpf_cnpj !== null && !new RegExp(`^\\d{${cliente.tipo_pessoa === 'J' ? 14 : 11}}$`).test(cliente.cpf_cnpj)) erros.push('cpf_cnpj inválido.');
  if (cliente.cep !== null && !/^\d{8}$/.test(cliente.cep)) erros.push('cep inválido.');
  if (cliente.uf && !/^[A-Z]{2}$/.test(cliente.uf)) erros.push('uf inválida.');
  if (cliente.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cliente.email)) erros.push('email inválido.');
  for (const [campo, limite] of Object.entries(limites)) {
    if (limite && cliente[campo]?.length > limite) erros.push(`${campo} excede ${limite} caracteres.`);
  }
  if (erros.length) return res.status(400).json({ sucesso: false, mensagem: 'Dados do cliente inválidos.', erros });
  const campos = ['nome', 'tipo_pessoa', 'cpf_cnpj', 'email', 'telefone', 'cep',
    'endereco', 'numero', 'bairro', 'cidade', 'uf', 'observacoes', 'ativo'];
  const valores = campos.map((campo) => cliente[campo]);
  try {
    const empresa = codEmpresa(req);
    let sql;
    if (editar) {
      valores.push(String(corpo.id), empresa);
      sql = `UPDATE clientes SET ${campos.map((campo, i) => `${campo} = $${i + 1}`).join(', ')},
        atualizado_em = CURRENT_TIMESTAMP WHERE id = $14 AND cod_emp = $15 RETURNING *`;
    } else {
      valores.push(empresa);
      sql = `INSERT INTO clientes (${campos.join(', ')}, cod_emp, criado_em, atualizado_em)
        VALUES (${campos.map((_, i) => `$${i + 1}`).join(', ')}, $14, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) RETURNING *`;
    }
    const resultado = await pool.query(sql, valores);
    if (editar && !resultado.rows[0]) return res.status(404).json({ sucesso: false, mensagem: 'Cliente não encontrado.' });
    return res.status(editar ? 200 : 201).json({ sucesso: true,
      mensagem: editar ? 'Cliente atualizado com sucesso.' : 'Cliente criado com sucesso.', cliente: resultado.rows[0] });
  } catch (erro) {
    if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
    if (erro.code === '23505') return res.status(409).json({ sucesso: false, mensagem: 'Já existe um cliente com os dados únicos informados.' });
    console.error('Erro ao salvar cliente:', erro);
    return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
  }
}

module.exports = { salvarCliente };
