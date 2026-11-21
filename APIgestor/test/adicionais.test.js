const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const c = require('../server/controllers/adicionaisController');

const resposta = () => ({ codigo: 200, status(n) { this.codigo = n; return this; }, json(v) { this.corpo = v; return this; } });
const req = (body = { cod_adicional: 'HIDRA', nome: 'Hidratação', preco: '12.50', ativo: true }) => ({ body, query: { cod_emp: '1' }, params: { id: '4' } });
beforeEach(() => { pool.query = async () => ({ rows: [] }); });

test('lista adicionais com filtro de ativos', async () => {
  pool.query = async (sql, valores) => { assert.match(sql, /WHERE cod_emp=\$1 AND ativo=\$2/); assert.deepEqual(valores, ['1', true]); return { rows: [{ id: '1', nome: 'Hidratação' }] }; };
  const request = req(); request.query.ativo = 'true'; const res = resposta(); await c.listarAdicionais(request, res);
  assert.equal(res.corpo.adicionais[0].nome, 'Hidratação');
});

test('cadastra sem enviar valor para a identidade', async () => {
  pool.query = async (sql, valores) => { assert.match(sql, /INSERT INTO adicionais \(cod_adicional/); assert.doesNotMatch(sql, /\(id/); assert.deepEqual(valores, ['HIDRA', 'Hidratação', '12.50', true, '1']); return { rows: [{ id: '1', nome: valores[1] }] }; };
  const res = resposta(); await c.criarAdicional(req(), res); assert.equal(res.codigo, 201);
});

test('edita adicional e atualiza timestamp', async () => {
  pool.query = async (sql, valores) => { assert.match(sql, /atualizado_em=CURRENT_TIMESTAMP/); assert.equal(valores[4], '4'); return { rows: [{ id: '4', nome: valores[1] }] }; };
  const res = resposta(); await c.editarAdicional(req(), res); assert.equal(res.corpo.adicional.id, '4');
});

test('valida campos antes de acessar o banco', async () => {
  pool.query = async () => { assert.fail('Não deve consultar o banco'); };
  for (const body of [null, {}, { cod_adicional: 'X', nome: 'Y', preco: '-1' }, { cod_adicional: 'X', nome: 'Y', preco: '1.999' }, { cod_adicional: 'X', nome: 'Y', preco: '1', ativo: 'true' }]) {
    const res = resposta(); await c.criarAdicional(req(body), res); assert.equal(res.codigo, 400);
  }
});

test('consulta e exclusão retornam 404', async () => {
  pool.query = async (_sql, valores) => { assert.deepEqual(valores, ['4', '1']); return { rows: [] }; };
  for (const handler of [c.buscarAdicional, c.excluirAdicional]) { const res = resposta(); await handler(req(), res); assert.equal(res.codigo, 404); }
});
