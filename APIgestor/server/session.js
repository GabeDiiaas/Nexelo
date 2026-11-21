const { createHmac, timingSafeEqual } = require('node:crypto');
const { deflateRawSync, inflateRawSync } = require('node:zlib');
const path = require('node:path');

require('dotenv').config({
  path: [path.resolve(__dirname, '../.env'), path.resolve(__dirname, '../../.env')],
  quiet: true,
});

const nomeCookie = 'b3digital_session';
const dozeHoras = 12 * 60 * 60;
const trintaDias = 30 * 24 * 60 * 60;
const tokensRevogados = new Map();

function cookies(req) {
  const resultado = {};
  for (const parte of String(req.headers?.cookie || '').split(';')) {
    const separador = parte.indexOf('=');
    if (separador < 1) continue;
    try { resultado[parte.slice(0, separador).trim()] = decodeURIComponent(parte.slice(separador + 1).trim()); } catch { /* ignora cookie inválido */ }
  }
  return resultado;
}

function segredoSessao() {
  const segredo = String(process.env.SESSION_SECRET || '');
  if (segredo.length >= 32) return segredo;
  if (process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET deve possuir pelo menos 32 caracteres.');
  return 'b3digital-development-session-secret-2026';
}

function assinatura(conteudo) {
  return createHmac('sha256', segredoSessao()).update(conteudo).digest('base64url');
}

function criarToken(usuario, duracao) {
  const conteudo = deflateRawSync(Buffer.from(JSON.stringify({ usuario, expiraEm: Date.now() + duracao * 1000 }))).toString('base64url');
  return `${conteudo}.${assinatura(conteudo)}`;
}

function lerToken(token) {
  if (!token || tokensRevogados.has(token)) return null;
  const separador = token.lastIndexOf('.');
  if (separador < 1) return null;
  const conteudo = token.slice(0, separador);
  const recebida = Buffer.from(token.slice(separador + 1), 'base64url');
  const esperada = Buffer.from(assinatura(conteudo), 'base64url');
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null;
  try {
    const sessao = JSON.parse(inflateRawSync(Buffer.from(conteudo, 'base64url'), { maxOutputLength: 64 * 1024 }).toString('utf8'));
    if (!sessao?.usuario || !Number.isFinite(sessao.expiraEm) || sessao.expiraEm <= Date.now()) return null;
    return sessao;
  } catch {
    return null;
  }
}

function opcoesCookie(maxAge) {
  const seguro = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${seguro}`;
}

function criarSessao(res, usuario, continuarConectado) {
  const duracao = continuarConectado ? trintaDias : dozeHoras;
  const token = criarToken(usuario, duracao);
  // Max-Age é suficiente em navegadores modernos; Expires mantém a sessão
  // persistente também em navegadores que exigem uma data absoluta.
  const persistencia = continuarConectado ? `; Max-Age=${duracao}; Expires=${new Date(Date.now() + duracao * 1000).toUTCString()}` : '';
  const seguro = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${nomeCookie}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/${persistencia}${seguro}`);
}

function obterSessao(req) {
  return lerToken(cookies(req)[nomeCookie]);
}

function excluirSessao(req, res) {
  const token = cookies(req)[nomeCookie];
  const sessao = lerToken(token);
  if (token && sessao) tokensRevogados.set(token, sessao.expiraEm);
  const agora = Date.now();
  for (const [revogado, expiraEm] of tokensRevogados) if (expiraEm <= agora) tokensRevogados.delete(revogado);
  res.setHeader('Set-Cookie', `${nomeCookie}=; ${opcoesCookie(0)}`);
}

module.exports = { criarSessao, obterSessao, excluirSessao };
