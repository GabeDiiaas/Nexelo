const express = require('express');
const { excluirProduto } = require('../controllers/exclusaoController');
const { listarProdutos, salvarProduto } = require('../controllers/produtosController');

const router = express.Router();
router.get('/', listarProdutos);
router.post('/', salvarProduto);
router.delete('/:id', excluirProduto);

module.exports = router;
