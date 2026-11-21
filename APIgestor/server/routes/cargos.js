const express = require('express');
const c = require('../controllers/cargosController');

const router = express.Router();
router.get('/', c.listarCargos);
router.get('/:id', c.buscarCargo);
router.post('/', c.criarCargo);
router.put('/:id', c.editarCargo);
router.delete('/:id', c.excluirCargo);

module.exports = router;
