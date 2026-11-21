const express = require('express');
const { excluirServico } = require('../controllers/exclusaoController');
const { listarServicos, salvarServico } = require('../controllers/servicosController');

const router = express.Router();
router.get('/', listarServicos);
router.post('/', salvarServico);
router.delete('/:id', excluirServico);

module.exports = router;
