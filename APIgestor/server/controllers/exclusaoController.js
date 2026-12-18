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
    let client;
    try {
      const args = [id, codEmpresa(req)];
      const vinculo = tabela === 'produtos' ? 'produtos_empresas' : 'servicos_empresas';
      const coluna = tabela === 'produtos' ? 'cod_prod' : 'cod_servico';
      if (tabela !== 'clientes') {
        client = await pool.connect();
        await client.query('BEGIN');
        const dono = await client.query(`SELECT id FROM ${tabela} WHERE id=$1 AND cod_emp=$2 FOR UPDATE`, args);
        if (dono.rowCount) {
          await client.query(`DELETE FROM ${vinculo} WHERE ${coluna}=$1 AND cod_emp=$2`, args);
        }
      }
      const resultado = await (client || pool).query(`DELETE FROM ${tabela} WHERE id = $1 AND cod_emp = $2 RETURNING id`, args);
      if (client) await client.query('COMMIT');
      if (!resultado.rows.length) {
        return res.status(404).json({ sucesso: false, mensagem: `${entidade} não encontrado.` });
      }
      return res.status(200).json({ sucesso: true, mensagem: `${entidade} excluído com sucesso.`, id: resultado.rows[0].id });
    } catch (erro) {
      if (client) await client.query('ROLLBACK').catch(()=>{});
      if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
      if (erro.code === '23503' || erro.code === '23001') {
        if (['produtos_empresas','servicos_empresas'].includes(erro.table)) {
          return res.status(409).json({ sucesso:false, mensagem:'Remova o vínculo com as outras lojas antes de excluir este item.' });
        }
        return res.status(409).json({ sucesso: false, mensagem: `${entidade} possui vínculos com outros registros e não pode ser excluído.` });
      }
      console.error(`Erro ao excluir ${entidade}:`, erro);
      return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
    } finally {
      client?.release();
    }
  };
}

module.exports = {
  excluirCliente: criarExclusao('clientes', 'Cliente'),
  excluirProduto: criarExclusao('produtos', 'Produto'),
  excluirServico: criarExclusao('servicos', 'Serviço'),
};
