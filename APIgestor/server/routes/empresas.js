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

router.get('/', listarEmpresas);
router.post('/', exigirAdministrador, criarEmpresa);
router.get('/:idEmpresa', buscarEmpresa);
router.put('/:idEmpresa', exigirAdministrador, atualizarEmpresa);
router.delete('/:idEmpresa', exigirAdministrador, excluirEmpresa);

module.exports = router;
