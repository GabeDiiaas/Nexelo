const pool = require('../database');
const { codEmpresa } = require('../utils/empresa');

// Os nomes das tabelas são constantes internas, nunca valores da requisição.
function criarExclusao(tabela, entidade) {
  return async function excluir(req, res) {
    const id = req.params.id;
    if (typeof id !== 'string' || !/^[1-9]\d*$/.test(id)
      || id.length > 19 || BigInt(id) > 9223372036854775807n) {
      return res.status(400).json({ sucesso: false, mensagem: 'id deve ser um inteiro positivo válido.' });
    }
    try {
      const resultado = await pool.query(`DELETE FROM ${tabela} WHERE id = $1 AND cod_emp = $2 RETURNING id`, [id, codEmpresa(req)]);
      if (!resultado.rows.length) {
        return res.status(404).json({ sucesso: false, mensagem: `${entidade} não encontrado.` });
      }
      return res.status(200).json({ sucesso: true, mensagem: `${entidade} excluído com sucesso.`, id: resultado.rows[0].id });
    } catch (erro) {
      if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
      if (erro.code === '23503') {
        return res.status(409).json({ sucesso: false, mensagem: `${entidade} possui vínculos com outros registros e não pode ser excluído.` });
      }
      console.error(`Erro ao excluir ${entidade}:`, erro);
      return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
    }
  };
}

module.exports = {
  excluirCliente: criarExclusao('clientes', 'Cliente'),
  excluirProduto: criarExclusao('produtos', 'Produto'),
  excluirServico: criarExclusao('servicos', 'Serviço'),
};
