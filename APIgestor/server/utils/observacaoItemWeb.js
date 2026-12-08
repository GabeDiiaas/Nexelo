function observacaoItemWeb(valor) {
  if (valor == null || valor === '') return '';
  if (typeof valor !== 'string' || valor.trim().length > 300) throw new Error('A observação do item deve ter até 300 caracteres.');
  return valor.trim();
}
module.exports = { observacaoItemWeb };
