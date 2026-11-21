const router = require('express').Router();
const controller = require('../controllers/categoriasController');

router.get('/', controller.listarCategorias);
router.post('/', controller.criarCategoria);
router.put('/:codCategoria', controller.editarCategoria);
router.delete('/:codCategoria', controller.excluirCategoria);

module.exports = router;
