const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const { listarProdutos, salvarProduto } = require('../server/controllers/produtosController');

function resposta() {
  return {
    status(codigo) { this.codigo = codigo; return this; },
    json(corpo) { this.corpo = corpo; return this; },
  };
}
const valido = () => ({ nome: 'Produto', preco_custo: '10.50', preco_venda: '15.90', ativo: false, comissao: '2.50' });
beforeEach(() => { pool.query = async () => ({ rows: [] }); });

test('lista produtos e aceita lista vazia', async () => {
  const res = resposta();
  await listarProdutos({ query: { cod_emp: '1' } }, res);
  assert.equal(res.codigo, 200);
  assert.deepEqual(res.corpo, { sucesso: true, produtos: [] });
});

test('cadastra preservando decimais e ativo false', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /INSERT INTO produtos/);
    assert.equal(valores[5], '10.50');
    assert.equal(valores[8], false);
    assert.equal(valores[9], '2.50');
    assert.match(sql, /comissao/);
    return { rows: [{ id: '1', ...valido() }] };
  };
  const res = resposta();
  await salvarProduto({ query: { cod_emp: '1' }, body: valido() }, res);
  assert.equal(res.codigo, 201);
  assert.equal(res.corpo.produto.id, '1');
});

test('edita usando ID parametrizado e mantém data de criação', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /UPDATE produtos/);
    assert.doesNotMatch(sql, /criado_em/);
    assert.equal(valores[9], '2.50');
    assert.equal(valores[10], null);
    assert.equal(valores[11], false);
    assert.equal(valores[12], null);
    assert.equal(valores[13], '9007199254740993');
    assert.match(sql, /comissao = \$10/);
    assert.match(sql, /cod_categoria = \$11/);
    assert.match(sql, /CASE WHEN \$12 THEN \$13::bytea ELSE imagem END/);
    return { rows: [{ id: valores[13], comissao: valores[9] }] };
  };
  const res = resposta();
  await salvarProduto({ query: { cod_emp: '1' }, body: { ...valido(), id: '9007199254740993' } }, res);
  assert.equal(res.codigo, 200);
  assert.equal(res.corpo.produto.comissao, '2.50');
});

test('produto inexistente retorna 404 sem cadastrar', async () => {
  const res = resposta();
  await salvarProduto({ query: { cod_emp: '1' }, body: { ...valido(), id: 99 } }, res);
  assert.equal(res.codigo, 404);
});

test('dados inválidos são rejeitados antes de consultar o banco', async () => {
  pool.query = async () => { assert.fail('Não deve consultar o banco'); };
  for (const body of [null, {}, { ...valido(), preco_venda: -1 },
    { ...valido(), id: '9223372036854775808' }, { ...valido(), ativo: 'false' },
    { ...valido(), comissao: -1 }, { ...valido(), comissao: 'abc' },
    { ...valido(), comissao: null }, { ...valido(), imagem: 'data:image/svg+xml;base64,PHN2Zz4=' }]) {
    const res = resposta();
    await salvarProduto({ query: { cod_emp: '1' }, body }, res);
    assert.equal(res.codigo, 400);
  }
});

test('conflito de unicidade retorna 409', async () => {
  pool.query = async () => { throw Object.assign(new Error('duplicado'), { code: '23505' }); };
  const res = resposta();
  await salvarProduto({ query: { cod_emp: '1' }, body: valido() }, res);
  assert.equal(res.codigo, 409);
});

test('busca retorna a comissão do produto', async () => {
  pool.query = async () => ({ rows: [{ id: '1', ...valido() }] });
  const res = resposta();
  await listarProdutos({ query: { cod_emp: '1' } }, res);
  assert.equal(res.corpo.produtos[0].comissao, '2.50');
});

test('grava imagem no bytea e devolve data URL na resposta', async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
  const imagem = `data:image/png;base64,${png.toString('base64')}`;
  pool.query = async (sql, valores) => {
    assert.match(sql, /comissao, cod_categoria, imagem/);
    assert.ok(Buffer.isBuffer(valores[11]));
    return { rows: [{ id: '2', ...valido(), imagem: valores[11] }] };
  };
  const res = resposta();
  await salvarProduto({ query: { cod_emp: '1' }, body: { ...valido(), imagem } }, res);
  assert.equal(res.codigo, 201);
  assert.equal(res.corpo.produto.imagem, imagem);
});

test('listagem converte bytea em imagem Base64', async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  pool.query = async () => ({ rows: [{ id: '1', ...valido(), imagem: png }] });
  const res = resposta();
  await listarProdutos({ query: { cod_emp: '1' } }, res);
  assert.equal(res.corpo.produtos[0].imagem, `data:image/png;base64,${png.toString('base64')}`);
});

test('edição sem imagem preserva o bytea e null remove a imagem', async () => {
  let chamada = 0;
  pool.query = async (sql, valores) => {
    chamada += 1;
    assert.match(sql, /imagem = CASE/);
    assert.equal(valores[11], chamada === 2);
    assert.equal(valores[12], null);
    return { rows: [{ id: valores[13], ...valido(), imagem: null }] };
  };
  await salvarProduto({ query: { cod_emp: '1' }, body: { ...valido(), id: '1' } }, resposta());
  await salvarProduto({ query: { cod_emp: '1' }, body: { ...valido(), id: '1', imagem: null } }, resposta());
});

test('vincula produto à categoria da empresa', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /cod_categoria, imagem, cod_emp/);
    assert.equal(valores[10], '7');
    assert.equal(valores[12], '1');
    return { rows: [{ id: '3', ...valido(), cod_categoria: '7' }] };
  };
  const res = resposta();
  await salvarProduto({ query: { cod_emp: '1' }, body: { ...valido(), cod_categoria: '7' } }, res);
  assert.equal(res.codigo, 201);
  assert.equal(res.corpo.produto.cod_categoria, '7');
});
