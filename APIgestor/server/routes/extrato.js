const router = require('express').Router();
const { listarExtrato } = require('../controllers/solicitacoesComissaoController');

router.get('/', listarExtrato);

module.exports = router;
