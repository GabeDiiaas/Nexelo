const express = require('express');
const { excluirServico } = require('../controllers/exclusaoController');
const { listarServicos, salvarServico } = require('../controllers/servicosController');
const exigirAdministrador = require('../middleware/exigirAdministrador');

const router = express.Router();
router.get('/', listarServicos);
router.post('/edicao-administrador', exigirAdministrador, (req, res, next) => {
  if (req.body?.id == null) return res.status(400).json({ sucesso: false, mensagem: 'Informe o serviço para edição.' });
  return next();
}, salvarServico);
router.post('/', salvarServico);
router.delete('/:id', excluirServico);

module.exports = router;
