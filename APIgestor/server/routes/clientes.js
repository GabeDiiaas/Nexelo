const express = require('express');
const { excluirCliente } = require('../controllers/exclusaoController');
const { listarClientes } = require('../controllers/clientesController');
const { salvarCliente } = require('../controllers/salvarClienteController');

const router = express.Router();

router.get('/', listarClientes);
router.post('/', salvarCliente);
router.delete('/:id', excluirCliente);

module.exports = router;
