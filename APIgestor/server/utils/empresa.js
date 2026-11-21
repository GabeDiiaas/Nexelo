function codEmpresa(req) {
  const valor = req.query?.cod_emp ?? req.body?.cod_emp;
  if (!['string', 'number'].includes(typeof valor)
    || (typeof valor === 'number' && !Number.isSafeInteger(valor))
    || !/^[1-9]\d*$/.test(String(valor))
    || BigInt(valor) > 9223372036854775807n) {
    throw Object.assign(new Error('cod_emp deve ser um inteiro positivo válido.'), { status: 400 });
  }
  return String(valor);
}

module.exports = { codEmpresa };
