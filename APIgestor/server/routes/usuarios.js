const express = require('express');
const c = require('../controllers/usuariosController');
const exigirAdministrador = require('../middleware/exigirAdministrador');

const router = express.Router();

router.post('/login', c.login);
router.get('/funcoes', c.listarFuncoes);
router.get('/permissoes', c.listarPermissoes);
router.put('/edicao-administrador/permissoes/:codUsu', exigirAdministrador, c.salvarPermissoes);
router.put('/edicao-administrador/:id', exigirAdministrador, c.editarUsuario);
router.put('/permissoes/:codUsu', c.salvarPermissoes);
router.get('/:id/senha', c.consultarSenhaUsuario);
router.get('/:id/notificacoes', c.consultarPreferenciaNotificacoes);
router.put('/:id/notificacoes', c.atualizarPreferenciaNotificacoes);
router.get('/', c.listarUsuarios);
router.post('/', c.criarUsuario);
router.put('/:id', c.editarUsuario);
router.patch('/:id/acesso', exigirAdministrador, c.alterarAcessoUsuario);
router.delete('/:id', exigirAdministrador, c.excluirUsuario);

module.exports = router;
