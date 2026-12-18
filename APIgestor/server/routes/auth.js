const express = require('express');
const { consultarSessao, logout } = require('../controllers/usuariosController');
const pool = require('../database');
const { obterSessao } = require('../session');

const router = express.Router();
router.get('/session', consultarSessao);
router.post('/logout', logout);

function tipoFoto(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
  if (buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'image/jpeg';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

function fotoDataUrl(buffer) {
  const tipo = tipoFoto(buffer);
  return tipo ? `data:${tipo};base64,${buffer.toString('base64')}` : null;
}

router.get('/foto', (req, res) => gerenciarFoto(req, res, false));
router.put('/foto', (req, res) => gerenciarFoto(req, res, true));

async function gerenciarFoto(req, res, salvar) {
  res.set('Cache-Control', 'no-store');
  const usuario = obterSessao(req)?.usuario;
  if (!usuario) return res.status(401).json({ mensagem: 'Sessão não encontrada.' });
  let foto = null;
  if (salvar && req.body?.foto !== null) {
    const valor = req.body?.foto;
    const match = typeof valor === 'string' && valor.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
    foto = match ? Buffer.from(match[2], 'base64') : null;
    if (!foto || tipoFoto(foto) !== match[1] || foto.length > 2 * 1024 * 1024) {
      return res.status(400).json({ mensagem: 'Escolha uma imagem JPG, PNG ou WebP de até 2 MB.' });
    }
  }
  try {
    const result = salvar
      ? await pool.query('UPDATE usuarios SET foto_perfil=$2 WHERE id=$1 RETURNING foto_perfil', [usuario.id, foto])
      : await pool.query('SELECT foto_perfil FROM usuarios WHERE id=$1', [usuario.id]);
    if (!result.rowCount) return res.status(404).json({ mensagem: 'Usuário não encontrado.' });
    return res.json({ foto: fotoDataUrl(result.rows[0].foto_perfil) });
  } catch (erro) {
    if (erro.code === '42703') {
      return salvar
        ? res.status(503).json({ mensagem: 'O banco precisa da atualização database/usuarios_foto_perfil.sql.' })
        : res.json({ foto: null });
    }
    console.error('Foto do usuário:', erro.code || erro.name);
    return res.status(500).json({ mensagem: 'Não foi possível acessar a foto do usuário.' });
  }
}

module.exports = router;
