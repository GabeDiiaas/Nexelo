const express = require('express');
const { consultarSessao, logout } = require('../controllers/usuariosController');

const router = express.Router();
router.get('/session', consultarSessao);
router.post('/logout', logout);

module.exports = router;
