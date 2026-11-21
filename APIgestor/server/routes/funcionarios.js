const router = require('express').Router();
const c = require('../controllers/funcionariosController');

router.get('/', c.listarFuncionarios);
router.get('/:id', c.buscarFuncionario);
router.post('/', c.criarFuncionario);
router.put('/:id', c.editarFuncionario);
router.delete('/:id', c.excluirFuncionario);

module.exports = router;
