const express = require('express');
const {
  atualizarEmpresa,
  buscarEmpresa,
  listarEmpresas,
  criarEmpresa,
  excluirEmpresa,
  exigirAdministrador,
} = require('../controllers/empresasController');

const router = express.Router();
const pool = require('../database');
const { obterSessao } = require('../session');

router.patch('/:idEmpresa/status', async (req, res) => {
  const usuario = obterSessao(req)?.usuario;
  if (!usuario) return res.status(401).json({ mensagem: 'Entre novamente para continuar.' });
  const { idEmpresa } = req.params;
  const ativo = req.body?.ativo;
  if (!/^[1-9]\d{0,17}$/.test(idEmpresa) || typeof ativo !== 'boolean') {
    return res.status(400).json({ mensagem: 'Loja ou situação inválida.' });
  }
  try {
    const result = await pool.query(
      `UPDATE empresa SET ativo=$1, data_atualizacao=CURRENT_TIMESTAMP
       WHERE id_empresa=$2 AND EXISTS (
         SELECT 1 FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil
         WHERE u.id=$3 AND (u.cod_perfil=1 OR f.cod_fun::text='1')
         AND (EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$2)
           OR (u.cod_emp=$2 AND NOT EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu)))
       ) RETURNING ativo`, [ativo, idEmpresa, usuario.id]);
    if (!result.rowCount) return res.status(403).json({ mensagem: 'Sem permissão para alterar esta loja.' });
    return res.json(result.rows[0]);
  } catch {
    return res.status(500).json({ mensagem: 'Não foi possível atualizar a loja.' });
  }
});

router.get('/', listarEmpresas);
router.post('/', exigirAdministrador, criarEmpresa);
router.get('/:idEmpresa', buscarEmpresa);
router.put('/:idEmpresa', exigirAdministrador, atualizarEmpresa);
router.delete('/:idEmpresa', exigirAdministrador, excluirEmpresa);

module.exports = router;
