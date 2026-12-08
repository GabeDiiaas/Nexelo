const { randomBytes, createHash } = require('node:crypto');
function hashAcompanhamento(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null;
  return createHash('sha256').update(token).digest('hex');
}
function criarAcompanhamento() {
  const token = randomBytes(32).toString('hex');
  return { token, hash: hashAcompanhamento(token) };
}
module.exports = { criarAcompanhamento, hashAcompanhamento };
