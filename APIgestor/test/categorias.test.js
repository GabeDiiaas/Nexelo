const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const controller = require('../server/controllers/categoriasController');

const resposta = () => ({ codigo: 200, status(valor) { this.codigo = valor; return this; }, json(corpo) { this.corpo = corpo; return this; } });
const req = (body = {}) => ({ query: { cod_emp: '1' }, params: { codCategoria: '7' }, body });
beforeEach(() => { pool.query = async () => ({ rows: [] }); });

test('lista categorias da empresa com total de produtos', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /LEFT JOIN produtos/);
    assert.match(sql, /p\.cod_emp=c\.cod_emp/);
    assert.deepEqual(valores, ['1']);
    return { rows: [{ cod_categoria: '7', nome: 'Shampoos', total_produtos: 2 }] };
  };
  const res = resposta(); await controller.listarCategorias(req(), res);
  assert.equal(res.corpo.categorias[0].total_produtos, 2);
});

test('cria e edita categoria respeitando a empresa', async () => {
  let chamada = 0;
  pool.query = async (sql, valores) => {
    chamada += 1;
    if (chamada === 1) {
      assert.match(sql, /INSERT INTO categorias/);
      assert.deepEqual(valores, ['7', 'Shampoos', 'Produtos capilares', '1']);
    } else {
      assert.match(sql, /UPDATE categorias/);
      assert.deepEqual(valores, ['7', 'Cuidados', null, '7', '1']);
    }
    return { rows: [{ cod_categoria: '7', nome: valores[1] }] };
  };
  const criado = resposta(); await controller.criarCategoria(req({ cod_categoria: '7', nome: 'Shampoos', descricao: 'Produtos capilares' }), criado);
  assert.equal(criado.codigo, 201);
  const editado = resposta(); await controller.editarCategoria(req({ cod_categoria: '7', nome: 'Cuidados' }), editado);
  assert.equal(editado.codigo, 200);
});

test('exclui categoria preservando os produtos sem categoria', async () => {
  const chamadas = [];
  pool.connect = async () => ({ release() {}, async query(sql, valores) {
    chamadas.push({ sql, valores });
    if (sql.startsWith('DELETE FROM categorias')) return { rows: [{ cod_categoria: '7' }] };
    return { rows: [] };
  } });
  const res = resposta(); await controller.excluirCategoria(req(), res);
  assert.equal(res.codigo, 200);
  assert.ok(chamadas.some(chamada=>chamada.sql.startsWith('UPDATE produtos SET cod_categoria=NULL')));
  assert.equal(chamadas.at(-1).sql, 'COMMIT');
  assert.match(res.corpo.mensagem, /sem categoria/);
});

test('valida código e nome antes de consultar o banco', async () => {
  pool.query = async () => { assert.fail('Não deve consultar o banco'); };
  for (const body of [{ cod_categoria: '0', nome: 'Teste' }, { cod_categoria: '1', nome: '' }]) {
    const res = resposta(); await controller.criarCategoria(req(body), res);
    assert.equal(res.codigo, 400);
  }
});
