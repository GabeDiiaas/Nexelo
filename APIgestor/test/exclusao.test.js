const { test } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const handlers = require('../server/controllers/exclusaoController');
const resposta = () => ({
  status(codigo) { this.codigo = codigo; return this; },
  json(corpo) { this.corpo = corpo; return this; },
});

for (const [nome, tabela] of [['excluirCliente', 'clientes'], ['excluirProduto', 'produtos'], ['excluirServico', 'servicos']]) {
  test(`${nome}: exclui somente o ID solicitado`, async () => {
    pool.query = async (sql, valores) => {
      assert.equal(sql, `DELETE FROM ${tabela} WHERE id = $1 AND cod_emp = $2 RETURNING id`);
      assert.deepEqual(valores, ['9007199254740993', '1']);
      return { rows: [{ id: valores[0] }] };
    };
    const res = resposta();
    await handlers[nome]({ query: { cod_emp: '1' }, params: { id: '9007199254740993' } }, res);
    assert.equal(res.codigo, 200);
    assert.equal(res.corpo.id, '9007199254740993');
  });
  test(`${nome}: rejeita ID inválido antes do banco`, async () => {
    pool.query = async () => { assert.fail('Não deve consultar'); };
    for (const id of ['0', '-1', '1 OR 1=1', '9223372036854775808']) {
      const res = resposta();
      await handlers[nome]({ query: { cod_emp: '1' }, params: { id } }, res);
      assert.equal(res.codigo, 400);
    }
  });
  test(`${nome}: diferencia inexistência e vínculos`, async () => {
    pool.query = async () => ({ rows: [] });
    const res = resposta();
    await handlers[nome]({ query: { cod_emp: '1' }, params: { id: '1' } }, res);
    assert.equal(res.codigo, 404);
    pool.query = async () => { throw Object.assign(new Error('vínculo'), { code: '23503' }); };
    const conflito = resposta();
    await handlers[nome]({ query: { cod_emp: '1' }, params: { id: '1' } }, conflito);
    assert.equal(conflito.codigo, 409);
  });
}

test('aplicação carrega todas as rotas', () => {
  assert.equal(typeof require('../server/app'), 'function');
});
