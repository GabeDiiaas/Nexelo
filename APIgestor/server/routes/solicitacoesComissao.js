const router = require('express').Router();
const controller = require('../controllers/solicitacoesComissaoController');

router.get('/', controller.listarSolicitacoes);
router.post('/', controller.criarSolicitacao);
router.post('/ajustar-saldo', controller.ajustarSaldo);
router.post('/resetar', controller.resetarSaques);
router.put('/:id/analisar', controller.analisarSolicitacao);

module.exports = router;
