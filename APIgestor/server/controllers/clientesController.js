const pool = require('../database');
const { codEmpresa } = require('../utils/empresa');

async function listarClientes(req, res) {
  try {
    const resultado = await pool.query(`
      SELECT c.*, COALESCE(v.total, 0) AS total_vendas, COALESCE(v.gasto, 0) AS gasto_vendas
      FROM clientes c
      LEFT JOIN (
        SELECT cliente_id, COUNT(*) AS total,
          SUM(GREATEST(0, valor_venda - COALESCE(desconto, 0))) FILTER (WHERE status='CONFIRMADA') AS gasto
        FROM vendas
        WHERE cod_emp=$1 AND cliente_id IS NOT NULL
        GROUP BY cliente_id
      ) v ON v.cliente_id=c.id
      WHERE c.cod_emp=$1
      ORDER BY c.id`, [codEmpresa(req)]);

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
