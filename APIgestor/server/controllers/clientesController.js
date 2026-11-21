const pool = require('../database');
const { codEmpresa } = require('../utils/empresa');

async function listarClientes(req, res) {
  try {
    const resultado = await pool.query('SELECT * FROM clientes WHERE cod_emp=$1 ORDER BY id', [codEmpresa(req)]);

    return res.status(200).json({
      sucesso: true,
      clientes: resultado.rows,
    });
  } catch (erro) {
    if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
    console.error('Erro ao listar clientes:', erro);
    return res.status(500).json({
      sucesso: false,
      mensagem: 'Erro interno do servidor.',
    });
  }
}

module.exports = { listarClientes };
