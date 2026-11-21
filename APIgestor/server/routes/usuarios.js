const express = require('express');
const c = require('../controllers/usuariosController');

const router = express.Router();

router.post('/login', c.login);
router.get('/funcoes', c.listarFuncoes);
router.get('/permissoes', c.listarPermissoes);
router.put('/permissoes/:codUsu', c.salvarPermissoes);
router.get('/:id/notificacoes', c.consultarPreferenciaNotificacoes);
router.put('/:id/notificacoes', c.atualizarPreferenciaNotificacoes);
router.get('/', c.listarUsuarios);
router.post('/', c.criarUsuario);
router.put('/:id', c.editarUsuario);
router.delete('/:id', c.excluirUsuario);

module.exports = router;
