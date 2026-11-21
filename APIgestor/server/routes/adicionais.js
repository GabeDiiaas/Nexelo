const express = require('express');
const c = require('../controllers/adicionaisController');

const router = express.Router();
router.get('/', c.listarAdicionais);
router.get('/:id', c.buscarAdicional);
router.post('/', c.criarAdicional);
router.put('/:id', c.editarAdicional);
router.delete('/:id', c.excluirAdicional);

module.exports = router;
