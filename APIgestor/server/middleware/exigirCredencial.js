const pool = require('../database');
const { obterSessao } = require('../session');

module.exports = async function exigirCredencial(req, res, next) {
  const usuario = obterSessao(req)?.usuario;
  if (!usuario?.id) return res.status(401).json({ sucesso: false, mensagem: 'Sessão não encontrada. Entre novamente.' });
  const credencial = req.body?.credencial;
  if (typeof credencial !== 'string' || !credencial || credencial.length > 255) {
    return res.status(400).json({ sucesso: false, mensagem: 'Informe sua senha ou chave de acesso.' });
  }
  try {
    const resultado = await pool.query(
      'SELECT 1 FROM usuarios WHERE id=$1 AND (senha_hash=$2 OR (chave_acesso IS NOT NULL AND chave_acesso=$2))',
      [usuario.id, credencial],
    );
    if (!resultado.rowCount) return res.status(403).json({ sucesso: false, mensagem: 'Senha ou chave de acesso inválida.' });
    req.usuarioConfirmado = usuario;
    return next();
  } catch (erro) {
    console.error('Erro ao validar credencial:', erro);
    return res.status(500).json({ sucesso: false, mensagem: 'Não foi possível validar sua credencial.' });
  }
};
