const { beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const controller = require('../server/controllers/solicitacoesComissaoController');

function resposta() {
  return { statusCode:200, corpo:null, status(codigo){this.statusCode=codigo;return this;}, json(corpo){this.corpo=corpo;return this;} };
}

beforeEach(() => {
  pool.query = async () => ({ rows: [] });
});

test('lista solicitações do funcionário e calcula o saldo confirmado', async () => {
  const consultas = [];
  pool.query = async (sql, parametros) => {
    consultas.push([sql, parametros]);
    if (/SELECT s\.id/.test(sql)) return { rows:[{ id:'3',cod_usu:'7',valor:'20.00',status:'PENDENTE',funcionario_nome:'Felipe' }] };
    return { rows:[{ total_comissoes:'125.50',total_aprovado:'25.00' }] };
  };
  const res = resposta();
  await controller.listarSolicitacoes({ query:{ cod_emp:'1',cod_usu:'7' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.corpo.saldo.saldo_disponivel, '100.50');
  assert.deepEqual(consultas[0][1], ['1','7']);
  assert.deepEqual(consultas[1][1], ['1','7']);
});

test('administrador lista todas as solicitações mas recebe o próprio saldo', async () => {
  const consultas = [];
  pool.query = async (sql, parametros) => {
    consultas.push([sql, parametros]);
    if (/SELECT s\.id/.test(sql)) return { rows:[] };
    return { rows:[{ total_comissoes:'42.00',total_aprovado:'2.00' }] };
  };
  const res = resposta();
  await controller.listarSolicitacoes({ query:{ cod_emp:'1',saldo_cod_usu:'9' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.corpo.saldo.saldo_disponivel, '40.00');
  assert.deepEqual(consultas[0][1], ['1']);
  assert.deepEqual(consultas[1][1], ['1','9']);
  assert.match(consultas[1][0], /vi\.cod_emp=v\.cod_emp/);
});

test('cria solicitação somente até o saldo disponível', async () => {
  pool.query = async (sql, parametros) => {
    if (/SELECT 1 FROM usuarios/.test(sql)) return { rows:[{ '?column?':1 }] };
    if (/SUM\(vi\.comissao_valor\)/.test(sql)) return { rows:[{ total_comissoes:'80.00',total_aprovado:'20.00' }] };
    assert.match(sql, /INSERT INTO solicitacoes/);
    assert.deepEqual(parametros, ['1','7','50.00','PIX']);
    return { rows:[{ id:'4',cod_emp:'1',cod_usu:'7',valor:'50.00',status:'PENDENTE' }] };
  };
  const res = resposta();
  await controller.criarSolicitacao({ query:{},body:{ cod_emp:'1',cod_usu:'7',valor:'50',forma_pagamento:'Pix' } }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(res.corpo.solicitacao.status, 'PENDENTE');
});

test('recusa solicitação acima do saldo disponível', async () => {
  pool.query = async (sql) => {
    if (/SELECT 1 FROM usuarios/.test(sql)) return { rows:[{}] };
    return { rows:[{ total_comissoes:'30.00',total_aprovado:'10.00' }] };
  };
  const res = resposta();
  await controller.criarSolicitacao({ query:{},body:{ cod_emp:'1',cod_usu:'7',valor:'25.00' } }, res);
  assert.equal(res.statusCode, 409);
  assert.match(res.corpo.mensagem, /maior que o saldo/);
});

test('administrador aprova em transação e desconta do saldo', async () => {
  const comandos = [];
  const client = {
    async query(sql, parametros = []) {
      comandos.push(sql.trim().split(/\s+/).slice(0,3).join(' '));
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows:[] };
      if (/SELECT 1 FROM usuarios u INNER JOIN funcoes/.test(sql)) return { rows:[{}] };
      if (/SELECT \* FROM solicitacoes/.test(sql)) return { rows:[{ id:'9',cod_emp:'1',cod_usu:'7',valor:'40.00',status:'PENDENTE' }] };
      if (/SUM\(vi\.comissao_valor\)/.test(sql)) {
        const aprovado = comandos.filter(valor=>valor.startsWith('UPDATE solicitacoes SET')).length ? '60.00' : '20.00';
        return { rows:[{ total_comissoes:'100.00',total_aprovado:aprovado }] };
      }
      if (/UPDATE solicitacoes/.test(sql)) {
        assert.deepEqual(parametros, ['APROVADA','9','1']);
        return { rows:[{ id:'9',cod_emp:'1',cod_usu:'7',valor:'40.00',status:'APROVADA' }] };
      }
      return { rows:[] };
    },
    release() {},
  };
  pool.connect = async () => client;
  const res = resposta();
  await controller.analisarSolicitacao({ params:{ id:'9' },query:{},body:{ cod_emp:'1',analisado_por:'1',status:'APROVADA' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.corpo.saldo.saldo_disponivel, '40.00');
  assert.ok(comandos.includes('COMMIT'));
});

test('impede análise por usuário que não é administrador', async () => {
  let rollback = false;
  pool.connect = async () => ({
    async query(sql) {
      if (sql === 'ROLLBACK') rollback = true;
      return { rows:[] };
    },
    release() {},
  });
  const res = resposta();
  await controller.analisarSolicitacao({ params:{ id:'2' },query:{},body:{ cod_emp:'1',analisado_por:'8',status:'RECUSADA' } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(rollback, true);
});
