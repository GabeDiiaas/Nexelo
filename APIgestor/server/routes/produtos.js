const express = require('express');
const { excluirProduto } = require('../controllers/exclusaoController');
const { listarProdutos, salvarProduto } = require('../controllers/produtosController');
const exigirAdministrador = require('../middleware/exigirAdministrador');

const router = express.Router();
router.get('/', listarProdutos);
router.post('/edicao-administrador', exigirAdministrador, (req, res, next) => {
  if (req.body?.id == null) return res.status(400).json({ sucesso: false, mensagem: 'Informe o produto para edição.' });
  return next();
}, salvarProduto);
router.post('/', salvarProduto);
router.delete('/:id', excluirProduto);

module.exports = router;
