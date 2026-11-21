const { beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const { listarClientes } = require('../server/controllers/clientesController');
const { salvarCliente } = require('../server/controllers/salvarClienteController');

beforeEach(() => {
  pool.query = async () => ({ rows: [] });
});

function criarResposta() {
  return {
    statusCode: 200,
    corpo: undefined,
    status(codigo) {
      this.statusCode = codigo;
      return this;
    },
    json(corpo) {
      this.corpo = corpo;
      return this;
    },
  };
}

test('lista todos os clientes', async () => {
  const clientes = [
    { id_cliente: 1, nome: 'Maria' },
    { id_cliente: 2, nome: 'João' },
  ];

  pool.query = async (sql, valores) => {
    assert.equal(sql, 'SELECT * FROM clientes WHERE cod_emp=$1 ORDER BY id');
    assert.deepEqual(valores, ['1']);
    return { rows: clientes };
  };

  const resposta = criarResposta();
  await listarClientes({ query: { cod_emp: '1' } }, resposta);

  assert.equal(resposta.statusCode, 200);
  assert.deepEqual(resposta.corpo, {
    sucesso: true,
    clientes,
  });
});

test('retorna uma lista vazia quando não há clientes', async () => {
  const resposta = criarResposta();
  await listarClientes({ query: { cod_emp: '1' } }, resposta);

  assert.equal(resposta.statusCode, 200);
  assert.deepEqual(resposta.corpo.clientes, []);
});

test('retorna erro interno quando a consulta falha', async () => {
  pool.query = async () => {
    throw new Error('Falha no banco');
  };

  const resposta = criarResposta();
  const consoleErrorOriginal = console.error;
  console.error = () => {};

  try {
    await listarClientes({ query: { cod_emp: '1' } }, resposta);
  } finally {
    console.error = consoleErrorOriginal;
  }

  assert.equal(resposta.statusCode, 500);
  assert.deepEqual(resposta.corpo, {
    sucesso: false,
    mensagem: 'Erro interno do servidor.',
  });
});

test('cadastra cliente com valores padrão e documentos normalizados', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /INSERT INTO clientes/);
    assert.equal(valores[1], 'F');
    assert.equal(valores[2], '12345678901');
    assert.equal(valores[5], '60000000');
    assert.equal(valores[12], true);
    return { rows: [{ id: '1', nome: valores[0] }] };
  };
  const res = criarResposta();
  await salvarCliente({ query: { cod_emp: '1' }, body: { nome: 'Maria', cpf_cnpj: '123.456.789-01', cep: '60000-000' } }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(res.corpo.cliente.id, '1');
});

test('edita cliente jurídico preservando ativo false e data de criação', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /UPDATE clientes/);
    assert.doesNotMatch(sql, /criado_em/);
    assert.equal(valores[1], 'J');
    assert.equal(valores[2], '12345678000190');
    assert.equal(valores[12], false);
    assert.equal(valores[13], '9007199254740993');
    return { rows: [{ id: valores[13], ativo: valores[12] }] };
  };
  const res = criarResposta();
  await salvarCliente({ query: { cod_emp: '1' }, body: {
    id: '9007199254740993', nome: 'Empresa', tipo_pessoa: 'J',
    cpf_cnpj: '12.345.678/0001-90', ativo: false,
  } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.corpo.cliente.ativo, false);
});

test('rejeita dados inválidos sem consultar o banco', async () => {
  pool.query = async () => { assert.fail('Não deve consultar'); };
  for (const body of [null, {}, { nome: 'Maria', id: '0' },
    { nome: 'Maria', cpf_cnpj: '123' }, { nome: 'Maria', ativo: 'true' },
    { nome: 'Maria', tipo_pessoa: 'X' }, { nome: 'Maria', cep: 'abc' }]) {
    const res = criarResposta();
    await salvarCliente({ query: { cod_emp: '1' }, body }, res);
    assert.equal(res.statusCode, 400);
  }
});

test('edição inexistente retorna 404', async () => {
  const res = criarResposta();
  await salvarCliente({ query: { cod_emp: '1' }, body: { id: 99, nome: 'Maria' } }, res);
  assert.equal(res.statusCode, 404);
});

test('conflito de cadastro retorna 409', async () => {
  pool.query = async () => { throw Object.assign(new Error('duplicado'), { code: '23505' }); };
  const res = criarResposta();
  await salvarCliente({ query: { cod_emp: '1' }, body: { nome: 'Maria' } }, res);
  assert.equal(res.statusCode, 409);
});
