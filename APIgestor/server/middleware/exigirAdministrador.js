const pool = require('../database');
const { obterSessao } = require('../session');

module.exports = async function exigirAdministrador(req, res, next) {
  try {
    const usuario = obterSessao(req)?.usuario;
    if (!usuario?.id) return res.status(401).json({ sucesso: false, mensagem: 'Sessão não encontrada.' });
    const resultado = await pool.query(
      `SELECT 1 FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil
       WHERE u.id=$1 AND (u.cod_perfil=1 OR f.cod_fun::text IN ('0','1')
         OR UPPER(COALESCE(f.nome,''))='ADMINISTRADOR')`, [usuario.id],
    );
    if (!resultado.rowCount) return res.status(403).json({ sucesso: false, mensagem: 'Somente administradores podem editar registros de outra empresa.' });
    return next();
  } catch (erro) {
    console.error('Erro ao validar administrador:', erro);
    return res.status(500).json({ sucesso: false, mensagem: 'Não foi possível validar a permissão.' });
  }
};
