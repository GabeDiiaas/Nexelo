const { randomBytes, randomInt, scrypt: scryptCallback, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(scryptCallback);

async function criarCodigoEntrega() {
  const codigo = String(randomInt(0, 10000)).padStart(4, '0');
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(codigo, salt, 32);
  return { codigo, hash: `${salt}:${hash.toString('hex')}` };
}
async function verificarCodigoEntrega(codigo, armazenado) {
  if (typeof codigo !== 'string' || !/^\d{4}$/.test(codigo) || typeof armazenado !== 'string') return false;
  const partes = armazenado.split(':');
  if (partes.length !== 2 || !/^[a-f0-9]{32}$/.test(partes[0]) || !/^[a-f0-9]{64}$/.test(partes[1])) return false;
  const calculado = await scrypt(codigo, partes[0], 32);
  return timingSafeEqual(calculado, Buffer.from(partes[1], 'hex'));
}
module.exports = { criarCodigoEntrega, verificarCodigoEntrega };
