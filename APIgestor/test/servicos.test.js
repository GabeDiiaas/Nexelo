const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const { listarServicos, salvarServico } = require('../server/controllers/servicosController');

const resposta = () => ({
  status(codigo) { this.codigo = codigo; return this; },
  json(corpo) { this.corpo = corpo; return this; },
});
beforeEach(() => { pool.query = async () => ({ rows: [] }); });

test('lista serviços e retorna lista vazia quando não há registros', async () => {
  const res = resposta();
  await listarServicos({ query: { cod_emp: '1' } }, res);
  assert.equal(res.codigo, 200);
  assert.deepEqual(res.corpo.servicos, []);
});

test('cadastro aplica valores padrão', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /INSERT INTO servicos/);
    assert.deepEqual(valores, [null, 'Instalação', null, 0, null, true, '0.00', '1']);
    return { rows: [{ id: '1', nome: valores[1] }] };
  };
  const res = resposta();
  await salvarServico({ query: { cod_emp: '1' }, body: { nome: 'Instalação' } }, res);
  assert.equal(res.codigo, 201);
  assert.equal(res.corpo.servico.id, '1');
});

test('edição preserva decimal, comissão, ativo false e data de criação', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /UPDATE servicos/);
    assert.doesNotMatch(sql, /criado_em/);
    assert.deepEqual(valores, ['S001', 'Instalação', null, '150.25', 60, false, '15.00', '9007199254740993', '1']);
    return { rows: [{ id: valores[7], valor: valores[3], comissao: valores[6], ativo: false }] };
  };
  const res = resposta();
  await salvarServico({ query: { cod_emp: '1' }, body: {
    id: '9007199254740993', codigo: 'S001', nome: 'Instalação',
    valor: '150.25', duracao_minutos: 60, comissao: 15, ativo: false,
  } }, res);
  assert.equal(res.codigo, 200);
  assert.equal(res.corpo.servico.valor, '150.25');
  assert.equal(res.corpo.servico.comissao, '15.00');
});

test('rejeita valores inválidos antes de acessar o banco', async () => {
  pool.query = async () => { assert.fail('Não deve consultar'); };
  for (const body of [null, {}, { nome: 'Teste', id: 'abc' },
    { nome: 'Teste', valor: -1 }, { nome: 'Teste', valor: null },
    { nome: 'Teste', duracao_minutos: 1.5 },
    { nome: 'Teste', duracao_minutos: 2147483648 }, { nome: 'Teste', ativo: 'true' },
    { nome: 'Teste', comissao: -1 }, { nome: 'Teste', comissao: 10000000000000 },
    { nome: 'Teste', comissao: 1.555 }, { nome: 'Teste', comissao: 'abc' }]) {
    const res = resposta();
    await salvarServico({ query: { cod_emp: '1' }, body }, res);
    assert.equal(res.codigo, 400);
  }
});

test('edição inexistente retorna 404', async () => {
  const res = resposta();
  await salvarServico({ query: { cod_emp: '1' }, body: { id: 99, nome: 'Teste' } }, res);
  assert.equal(res.codigo, 404);
});

test('conflito de unicidade retorna 409', async () => {
  pool.query = async () => { throw Object.assign(new Error('duplicado'), { code: '23505' }); };
  const res = resposta();
  await salvarServico({ query: { cod_emp: '1' }, body: { nome: 'Teste' } }, res);
  assert.equal(res.codigo, 409);
});
