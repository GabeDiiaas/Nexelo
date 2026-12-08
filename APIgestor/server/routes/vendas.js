const router = require('express').Router();
const controller = require('../controllers/vendasController');
const exigirCredencial = require('../middleware/exigirCredencial');

router.get('/', controller.listarVendas);
router.post('/', controller.criarVenda);
router.get('/empresa', controller.listarVendasEmpresa);
router.get('/todas-empresas', controller.listarVendasTodasEmpresas);
router.get('/minhas', controller.listarMinhasVendas);
router.delete('/empresa', exigirCredencial, controller.resetarVendasEmpresa);
router.delete('/empresa/:idVenda', controller.excluirVendaEmpresa);
router.put('/empresa/:idVenda/itens/:id/verificar', controller.verificarItemEmpresa);
router.get('/:codVenda', controller.buscarVenda);
router.put('/:codVenda', controller.editarVenda);
router.delete('/:codVenda', controller.excluirVenda);
router.get('/:codVenda/itens', controller.listarItens);
router.post('/:codVenda/itens', controller.criarItem);
router.get('/:codVenda/itens/:id', controller.buscarItem);
router.put('/:codVenda/itens/:id', controller.editarItem);
router.delete('/:codVenda/itens/:id', controller.excluirItem);

module.exports = router;
