const express = require('express');
const c = require('../controllers/funcoesController');

const router = express.Router();
router.get('/', c.listarFuncoes);
router.get('/:id', c.buscarFuncao);
router.post('/', c.criarFuncao);
router.put('/:id', c.editarFuncao);
router.delete('/:id', c.excluirFuncao);

module.exports = router;
