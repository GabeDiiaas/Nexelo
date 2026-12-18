const router = require('express').Router();
const c = require('../controllers/financeiroController');
const exigirCredencial = require('../middleware/exigirCredencial');
router.use('/planos/:empresa', require('./planos'));
router.delete('/limpeza/:area', exigirCredencial, c.limparRegistros);

router.get('/caixas', c.listarCaixas);
router.post('/caixas', c.abrirCaixa);
router.put('/caixas/:id/fechar', c.fecharCaixa);
router.put('/caixas/:id/reabrir', c.reabrirCaixa);
router.delete('/caixas/:id', c.excluirCaixa);
router.get('/receitas', c.listarReceitas);
router.get('/movimentacoes', c.listarMovimentacoes);
router.get('/relatorio-funcionarios', c.relatorioFuncionarios);
router.post('/movimentacoes', c.criarMovimentacao);
router.put('/movimentacoes/:id', c.editarMovimentacao);
router.delete('/movimentacoes/:id', c.excluirMovimentacao);

module.exports = router;
