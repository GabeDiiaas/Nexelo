const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const c = require('../server/controllers/cargosController');

const resposta = () => ({ codigo: 200, status(n) { this.codigo = n; return this; }, json(v) { this.corpo = v; return this; } });
const requisicao = (body = { nome: 'Barbeiro', descricao: 'Atendimento', salario_base: '1800.50', ativo: true, cod_cargo: 'BARB' }) => ({ body, query: { cod_emp: '1' }, params: { id: '7' } });
beforeEach(() => { pool.query = async () => ({ rows: [] }); });

test('lista cargos e permite filtrar ativos', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /FROM cargos WHERE cod_emp=\$1 AND ativo=\$2/);
    assert.deepEqual(valores, ['1', true]);
    return { rows: [{ id: '1', nome: 'Barbeiro' }] };
  };
  const req = requisicao(); req.query.ativo = 'true';
  const res = resposta(); await c.listarCargos(req, res);
  assert.equal(res.corpo.cargos[0].nome, 'Barbeiro');
});

test('cadastra deixando o PostgreSQL gerar o ID', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /INSERT INTO cargos \(nome,descricao/);
    assert.doesNotMatch(sql, /INSERT INTO cargos \(id/);
    assert.deepEqual(valores, ['Barbeiro', 'Atendimento', '1800.50', true, 'BARB', '1']);
    return { rows: [{ id: '1', nome: valores[0] }] };
  };
  const res = resposta(); await c.criarCargo(requisicao(), res);
  assert.equal(res.codigo, 201);
  assert.equal(res.corpo.cargo.id, '1');
});

test('edita cadastro completo preservando criado_em', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /UPDATE cargos/);
    assert.doesNotMatch(sql, /criado_em=/);
    assert.equal(valores[5], '7');
    return { rows: [{ id: '7', nome: valores[0] }] };
  };
  const res = resposta(); await c.editarCargo(requisicao(), res);
  assert.equal(res.corpo.cargo.nome, 'Barbeiro');
});

test('rejeita dados inválidos antes do banco', async () => {
  pool.query = async () => { assert.fail('Não deve consultar o banco'); };
  for (const body of [null, {}, { nome: 'X', salario_base: '-1' }, { nome: 'X', ativo: 'true' },
    { nome: 'X', cod_cargo: '123456789012345678901' }]) {
    const res = resposta(); await c.criarCargo(requisicao(body), res); assert.equal(res.codigo, 400);
  }
});

test('busca e exclusão retornam 404 para cargo inexistente', async () => {
  pool.query = async (_sql, valores) => { assert.deepEqual(valores, ['7', '1']); return { rows: [] }; };
  for (const handler of [c.buscarCargo, c.excluirCargo]) {
    const res = resposta(); await handler(requisicao(), res); assert.equal(res.codigo, 404);
  }
});

test('impede excluir cargo vinculado a funcionário', async () => {
  pool.query = async () => { throw Object.assign(new Error('vínculo'), { code: '23503' }); };
  const res = resposta(); await c.excluirCargo(requisicao(), res);
  assert.equal(res.codigo, 409);
  assert.match(res.corpo.mensagem, /funcionários/);
});
