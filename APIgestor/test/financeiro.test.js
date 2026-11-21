const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const c = require('../server/controllers/financeiroController');

const resposta = () => ({ codigo: 200, status(n) { this.codigo = n; return this; }, json(v) { this.corpo = v; return this; } });
const req = (body = {}) => ({ query: { cod_emp: '1' }, params: { id: '9' }, body });
beforeEach(() => { pool.query = async () => ({ rows: [] }); });

test('lista caixas com saldo e totais calculados', async () => {
  pool.query = async (sql, valores) => {
    assert.deepEqual(valores, ['1']);
    assert.match(sql, /saldo_dinheiro/);
    assert.match(sql, /mf\.forma_pagamento='DINHEIRO'/);
    assert.match(sql, /ve\.caixa_id=c\.id/);
    assert.match(sql, /ve\.status IN \('PENDENTE','PARCIAL','CONFIRMADA'\)/);
    assert.match(sql, /total_vendas_dinheiro/);
    assert.match(sql, /COALESCE\(SUM\(ve\.troco\),0\) AS total_trocos/);
    assert.match(sql, /c\.saldo_inicial \+ COALESCE\(m\.entradas_dinheiro,0\)/);
    assert.match(sql, /COALESCE\(v\.total_vendas_dinheiro,0\) AS saldo_esperado/);
    return { rows: [{ id: '1', saldo_dinheiro: '150.00' }] };
  };
  const res = resposta(); await c.listarCaixas(req(), res);
  assert.equal(res.corpo.caixas[0].saldo_dinheiro, '150.00');
});

test('abre somente um caixa por empresa e valida o usuário', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /NOT EXISTS \(SELECT 1 FROM caixa/);
    assert.match(sql, /u\.cod_usu=\$3/);
    assert.deepEqual(valores, ['1', 'Caixa principal', '7', '100.00', null]);
    return { rows: [{ id: '2', status: 'ABERTO' }] };
  };
  const res = resposta(); await c.abrirCaixa(req({ nome: 'Caixa principal', cod_usu: '7', saldo_inicial: '100' }), res);
  assert.equal(res.codigo, 201);
});

test('fecha caixa aberto registrando usuário e saldo informado', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /status='FECHADO'/);
    assert.match(sql, /status='ABERTO'/);
    assert.deepEqual(valores, ['1', '9', '7', '125.50']);
    return { rows: [{ id: '9', status: 'FECHADO' }] };
  };
  const res = resposta(); await c.fecharCaixa(req({ usuario_id: '7', saldo_final_informado: '125.50' }), res);
  assert.equal(res.corpo.caixa.status, 'FECHADO');
});

test('reabre caixa somente quando não existe outro aberto', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /status='ABERTO'/);
    assert.match(sql, /status='FECHADO'/);
    assert.match(sql, /NOT EXISTS \(SELECT 1 FROM caixa aberto/);
    assert.deepEqual(valores, ['1', '9']);
    return { rows: [{ id: '9', status: 'ABERTO', saldo_final_informado: null }] };
  };
  const res = resposta(); await c.reabrirCaixa(req(), res);
  assert.equal(res.corpo.caixa.status, 'ABERTO');
});

test('exclui caixa sem vínculos dentro da empresa', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /DELETE FROM caixa WHERE cod_emp=\$1 AND id=\$2/);
    assert.deepEqual(valores, ['1', '9']);
    return { rows: [{ id: '9' }] };
  };
  const res = resposta(); await c.excluirCaixa(req(), res);
  assert.equal(res.codigo, 200);
  assert.match(res.corpo.mensagem, /excluído/);
});

test('retorna conflito quando o caixa está vinculado a vendas com restrição', async () => {
  pool.query = async () => { throw Object.assign(new Error('caixa vinculado'), { code: '23001' }); };
  const res = resposta(); await c.excluirCaixa(req(), res);
  assert.equal(res.codigo, 409);
  assert.match(res.corpo.mensagem, /vendas ou movimentações vinculadas/);
});

test('lista movimentações com filtros parametrizados', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /m\.cod_emp=\$1 AND m\.tipo=\$2 AND m\.status=\$3/);
    assert.deepEqual(valores, ['1', 'ENTRADA', 'PAGO']);
    return { rows: [] };
  };
  const requisicao = req(); Object.assign(requisicao.query, { tipo: 'entrada', status: 'pago' });
  const res = resposta(); await c.listarMovimentacoes(requisicao, res);
  assert.deepEqual(res.corpo.movimentacoes, []);
});

test('gera relatório de vendas por funcionário e empresa', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /v\.cod_usu/);
    assert.match(sql, /fun\.cod_usu=v\.cod_usu/);
    assert.match(sql, /v\.caixa_id=\$2/);
    assert.match(sql, /status_verificacao='CONFIRMADA'/);
    assert.deepEqual(valores, ['1', '3', '2026-11-01', '2026-11-30']);
    return { rows: [{ cod_usu: '7', funcionario_nome: 'Felipe', quantidade_vendas: 4 }] };
  };
  const requisicao = req();
  Object.assign(requisicao.query, { caixa_id: '3', data_inicio: '2026-11-01', data_fim: '2026-11-30' });
  const res = resposta(); await c.relatorioFuncionarios(requisicao, res);
  assert.equal(res.corpo.funcionarios[0].funcionario_nome, 'Felipe');
});

test('rejeita período invertido no relatório de funcionários', async () => {
  pool.query = async () => { assert.fail('Não deve consultar o banco'); };
  const requisicao = req();
  Object.assign(requisicao.query, { data_inicio: '2026-11-30', data_fim: '2026-11-01' });
  const res = resposta(); await c.relatorioFuncionarios(requisicao, res);
  assert.equal(res.codigo, 400);
});

test('cria entrada paga com vínculos da mesma empresa', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /INSERT INTO movimentacoes_financeiras/);
    assert.match(sql, /u\.id=\$5 AND u\.cod_emp=\$1/);
    assert.match(sql, /CASE WHEN \$11='PAGO' THEN CURRENT_TIMESTAMP/);
    assert.deepEqual(valores, ['1', null, null, null, '7', 'ENTRADA', 'Venda', 'Recebimento Pix',
      '50.00', 'PIX', 'PAGO', null, null, null]);
    return { rows: [{ id: '1', valor: '50.00', status: 'PAGO' }] };
  };
  const res = resposta(); await c.criarMovimentacao(req({ usuario_id: '7', tipo: 'ENTRADA', categoria: 'Venda',
    descricao: 'Recebimento Pix', valor: '50', forma_pagamento: 'PIX', status: 'PAGO' }), res);
  assert.equal(res.codigo, 201);
});

test('rejeita movimentações incompatíveis antes do banco', async () => {
  pool.query = async () => { assert.fail('Não deve consultar o banco'); };
  const invalidos = [null, {}, { usuario_id: '7', tipo: 'X', descricao: 'Teste', valor: '1' },
    { usuario_id: '7', tipo: 'SAIDA', descricao: 'Teste', valor: '0' },
    { usuario_id: '7', tipo: 'SAIDA', descricao: 'Teste', valor: '10', status: 'PAGO' }];
  for (const body of invalidos) {
    const res = resposta(); await c.criarMovimentacao(req(body), res); assert.equal(res.codigo, 400);
  }
});

test('exclui movimentação somente dentro da empresa', async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /WHERE cod_emp=\$1 AND id=\$2/);
    assert.deepEqual(valores, ['1', '9']); return { rows: [{ id: '9' }] };
  };
  const res = resposta(); await c.excluirMovimentacao(req(), res);
  assert.equal(res.codigo, 200);
});
