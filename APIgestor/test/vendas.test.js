const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const c = require('../server/controllers/vendasController');
const res = () => ({ codigo: 200, status(n) { this.codigo=n; return this; }, json(v) { this.corpo=v; return this; } });
const req = (body) => ({ query: { cod_emp: '1', cod_usu: '9' }, params: { codVenda: '100', id: '20' }, body });
let chamadas;
let liberado;
beforeEach(() => {
  chamadas=[]; liberado=false;
  pool.connect = async () => ({
    release() { liberado=true; },
    async query(sql, valores) {
      chamadas.push({ sql, valores });
      if (sql.startsWith('SELECT * FROM vendas')) return { rows: [{ id: '10', cod_venda: '100', cod_emp: '1' }] };
      if (sql.startsWith('UPDATE produtos SET estoque=ROUND(estoque-')) return { rows: [{ id: '1', estoque: '98.00' }] };
      if (sql.startsWith('UPDATE vendas SET valor_venda')) return { rows: [{ id: '10', valor_venda: '20.00', comissao: '1.00' }] };
      return { rows: [] };
    },
  });
});

test('listagem exige empresa e usuário e parametriza ambos', async () => {
  pool.query=async (sql, valores) => {
    assert.deepEqual(valores, ['1','9']);
    assert.match(sql, /v.cod_usu = \$2/);
    assert.match(sql, /i.venda_id = v.id/);
    return { rows: [{ cod_venda: '100', itens: [] }] };
  };
  const resposta=res();
  await c.listarVendas(req(),resposta);
  assert.equal(resposta.corpo.vendas[0].cod_venda,'100');
  const invalido=req(); invalido.query={};
  await c.listarVendas(invalido,resposta);
  assert.equal(resposta.codigo,400);
});

test('listagem da empresa retorna vendas de todos os usuários', async () => {
  pool.query=async (sql,valores)=>{
    assert.deepEqual(valores,['1']);
    assert.match(sql,/v\.cod_emp=\$1/);
    assert.doesNotMatch(sql,/v\.cod_usu/);
    assert.match(sql,/i\.cod_emp=v\.cod_emp/);
    return {rows:[{cod_venda:'100',cod_usu:'9',itens:[]},{cod_venda:'101',cod_usu:'10',itens:[]}]};
  };
  const resposta=res(); await c.listarVendasEmpresa(req(),resposta);
  assert.equal(resposta.corpo.vendas.length,2);
});

test('busca por cod_venda retorna itens vinculados ao ID interno', async () => {
  const resposta=res();
  await c.buscarVenda(req(),resposta);
  const busca=chamadas.find(x=>x.sql.startsWith('SELECT * FROM vendas'));
  assert.deepEqual(busca.valores,['1','9','100']);
  const itens=chamadas.find(x=>x.sql.startsWith('SELECT * FROM venda_itens'));
  assert.deepEqual(itens.valores,['10','1']);
  assert.deepEqual(resposta.corpo.venda.itens,[]);
  assert.equal(chamadas.at(-1).sql,'COMMIT');
  assert.ok(liberado);
});

test('excluir item de outra venda não altera dados e faz rollback', async () => {
  const resposta=res();
  await c.excluirItem(req(),resposta);
  assert.equal(resposta.codigo,404);
  assert.deepEqual(chamadas.find(x=>x.sql.startsWith('DELETE')).valores,['10','20','1']);
  assert.equal(chamadas.at(-1).sql,'ROLLBACK');
  assert.ok(liberado);
});

test('falha ao excluir venda reverte exclusão dos itens', async () => {
  pool.connect=async()=>({release(){liberado=true;},async query(sql) {
    chamadas.push({sql});
    if(sql.startsWith('SELECT * FROM vendas')) return { rows:[{id:'10',cod_emp:'1'}] };
    if(sql.startsWith('DELETE FROM vendas')) throw Object.assign(new Error('vínculo'),{code:'23503'});
    return {rows:[]};
  }});
  const resposta=res();
  await c.excluirVenda(req(),resposta);
  assert.equal(resposta.codigo,409);
  assert.ok(chamadas.some(x=>x.sql.startsWith('DELETE FROM venda_itens')));
  assert.equal(chamadas.at(-1).sql,'ROLLBACK');
});

test('criar item valida tipo e quantidade e reverte a transação', async () => {
  const resposta=res();
  await c.criarItem(req({tipo_item:'PRODUTO',produto_id:'1',descricao:'Teste',quantidade:0,valor_unitario:'10'}),resposta);
  assert.equal(resposta.codigo,400);
  assert.equal(chamadas.at(-1).sql,'ROLLBACK');
});

test('item é criado com cálculo decimal no banco e totais recalculados', async () => {
  const resposta=res();
  await c.criarItem(req({tipo_item:'PRODUTO',produto_id:'1',descricao:'Teste',quantidade:'2',valor_unitario:'10.25',comissao_percentual:'5'}),resposta);
  assert.equal(resposta.codigo,201);
  const baixa=chamadas.find(x=>x.sql.startsWith('UPDATE produtos SET estoque=ROUND(estoque-'));
  assert.deepEqual(baixa.valores,['1','1','2']);
  assert.match(baixa.sql,/estoque >= \$3::numeric/);
  const insert=chamadas.find(x=>x.sql.includes('INSERT INTO venda_itens'));
  assert.deepEqual(insert.valores,['10','PRODUTO','1',null,'Teste','2','10.25','5','0','PENDENTE',null,'1']);
  assert.match(insert.sql,/ROUND/);
  assert.ok(chamadas.some(x=>x.sql.startsWith('UPDATE vendas SET valor_venda')));
  assert.ok(chamadas.some(x=>x.sql.includes('valor_venda = t.total, comissao = t.comissao')));
  assert.ok(chamadas.some(x=>x.sql.includes('COALESCE(SUM(comissao_valor),0) AS comissao')));
  assert.equal(chamadas.at(-1).sql,'COMMIT');
});

test('impede venda com estoque insuficiente e desfaz a transação', async () => {
  pool.connect=async()=>({release(){liberado=true;},async query(sql,valores){
    chamadas.push({sql,valores});
    if(sql.startsWith('SELECT * FROM vendas'))return {rows:[{id:'10',cod_venda:'100',cod_emp:'1'}]};
    return {rows:[]};
  }});
  const resposta=res();
  await c.criarItem(req({tipo_item:'PRODUTO',produto_id:'1',descricao:'Produto',quantidade:'101',valor_unitario:'10'}),resposta);
  assert.equal(resposta.codigo,409);
  assert.match(resposta.corpo.mensagem,/estoque insuficiente/);
  assert.ok(!chamadas.some(x=>x.sql.includes('INSERT INTO venda_itens')));
  assert.equal(chamadas.at(-1).sql,'ROLLBACK');
});

test('item aceita comissão fixa em reais sem tratar como percentual', async () => {
  const resposta=res();
  await c.criarItem(req({tipo_item:'SERVICO',servico_id:'3',descricao:'Corte',quantidade:'2',
    valor_unitario:'40.00',comissao_valor:'10.00'}),resposta);
  assert.equal(resposta.codigo,201);
  const insert=chamadas.find(x=>x.sql.includes('INSERT INTO venda_itens'));
  assert.deepEqual(insert.valores,['10','SERVICO',null,'3','Corte','2','40.00','0','10.00','PENDENTE',null,'1']);
  assert.match(insert.sql,/CASE WHEN \$9::numeric > 0 THEN \$9::numeric/);
});

test('cria venda em dinheiro persistindo o troco informado', async () => {
  pool.connect=async()=>({release(){liberado=true;},async query(sql,valores){
    chamadas.push({sql,valores});
    if(sql.startsWith('INSERT INTO vendas')) return {rows:[{id:'10',cod_emp:'1',cod_venda:'100',troco:'20.00'}]};
    if(sql.startsWith('UPDATE vendas SET valor_venda')) return {rows:[{id:'10',cod_emp:'1',cod_venda:'100',valor_venda:'0.00',comissao:'0.00',troco:'20.00'}]};
    if(sql.startsWith('SELECT * FROM venda_itens')) return {rows:[]};
    return {rows:[]};
  }});
  const requisicao=req({cod_venda:'100',cod_perfil:'7',forma_pagamento:'PIX',troco:'20.00',observacoes:'Cliente pediu conferência.',itens:[]});
  const resposta=res();
  await c.criarVenda(requisicao,resposta);
  const insert=chamadas.find(x=>x.sql.startsWith('INSERT INTO vendas'));
  assert.equal(resposta.codigo,201);
  assert.match(insert.sql,/forma_pagamento,observacoes,troco,valor_venda,comissao/);
  assert.deepEqual(insert.valores,['1','7','9','100',null,null,'0','PENDENTE','PIX','Cliente pediu conferência.','20.00']);
  assert.equal(resposta.corpo.venda.troco,'20.00');
  assert.ok(liberado);
});

test('venda em dinheiro soma o valor líquido ao saldo do caixa aberto', async () => {
  pool.connect=async()=>({release(){liberado=true;},async query(sql,valores){
    chamadas.push({sql,valores});
    if(sql.startsWith('INSERT INTO vendas')) return {rows:[{id:'10',cod_emp:'1',cod_venda:'100'}]};
    if(sql.startsWith('UPDATE vendas SET valor_venda')) return {rows:[{
      id:'10',cod_emp:'1',cod_venda:'100',caixa_id:'4',troco:'20.00',
      forma_pagamento:'DINHEIRO',observacoes:'Conferir uma diferença.',valor_venda:'30.00',comissao:'0.00',desconto:'0.00',
    }]};
    if(sql.startsWith('UPDATE caixa')) return {rows:[{id:'4',saldo_inicial:'100.00',saldo_final_informado:'130.00'}]};
    if(sql.startsWith('SELECT * FROM venda_itens')) return {rows:[]};
    return {rows:[]};
  }});
  const resposta=res();
  await c.criarVenda(req({cod_venda:'100',cod_perfil:'7',caixa_id:'4',troco:'20.00',
    forma_pagamento:'DINHEIRO',observacoes:'Conferir uma diferença.',itens:[]}),resposta);
  const baixa=chamadas.find(x=>x.sql.startsWith('UPDATE caixa'));
  assert.equal(resposta.codigo,201);
  assert.deepEqual(baixa.valores,['4','1','30.00']);
  assert.match(baixa.sql,/COALESCE\(saldo_final_informado, saldo_inicial\) \+ \$3::numeric/);
  assert.equal(chamadas.at(-1).sql,'COMMIT');
});

test('venda em dinheiro com caixa fechado faz rollback', async () => {
  pool.connect=async()=>({release(){liberado=true;},async query(sql,valores){
    chamadas.push({sql,valores});
    if(sql.startsWith('INSERT INTO vendas')) return {rows:[{id:'10',cod_emp:'1',cod_venda:'100'}]};
    if(sql.startsWith('UPDATE vendas SET valor_venda')) return {rows:[{
      id:'10',cod_emp:'1',cod_venda:'100',caixa_id:'4',troco:'20.00',
      forma_pagamento:'DINHEIRO',observacoes:null,valor_venda:'30.00',comissao:'0.00',desconto:'0.00',
    }]};
    if(sql.startsWith('UPDATE caixa')) return {rows:[]};
    return {rows:[]};
  }});
  const resposta=res();
  await c.criarVenda(req({cod_venda:'100',cod_perfil:'7',caixa_id:'4',troco:'20.00',
    forma_pagamento:'DINHEIRO',observacoes:null,itens:[]}),resposta);
  assert.equal(resposta.codigo,409);
  assert.match(resposta.corpo.mensagem,/não existe ou já está fechado/);
  assert.equal(chamadas.at(-1).sql,'ROLLBACK');
});

test('administrador exclui venda da empresa pelo ID interno sem depender do usuário responsável', async () => {
  const requisicao=req();
  requisicao.params={idVenda:'10'};
  requisicao.query={cod_emp:'1'};
  const resposta=res();
  await c.excluirVendaEmpresa(requisicao,resposta);
  const busca=chamadas.find(x=>x.sql.startsWith('SELECT * FROM vendas'));
  assert.deepEqual(busca.valores,['1','10']);
  assert.doesNotMatch(busca.sql,/cod_usu/);
  assert.ok(chamadas.some(x=>x.sql.startsWith('DELETE FROM vendas')));
  assert.equal(resposta.codigo,200);
  assert.equal(chamadas.at(-1).sql,'COMMIT');
});

test('administrador reseta todas as vendas da empresa em uma única transação', async () => {
  pool.connect=async()=>({release(){liberado=true;},async query(sql,valores){
    chamadas.push({sql,valores});
    if(sql.includes('FROM usuarios u LEFT JOIN funcoes')) return {rows:[{}]};
    if(sql.startsWith('SELECT * FROM vendas WHERE cod_emp')) return {rows:[
      {id:'10',cod_emp:'1'},{id:'11',cod_emp:'1'},
    ]};
    return {rows:[]};
  }});
  const requisicao=req();
  requisicao.query={cod_emp:'1',usuario_id:'2'};
  const resposta=res();
  await c.resetarVendasEmpresa(requisicao,resposta);
  assert.equal(resposta.codigo,200);
  assert.equal(resposta.corpo.total,2);
  assert.equal(chamadas.filter(x=>x.sql.startsWith('DELETE FROM vendas')).length,2);
  assert.equal(chamadas.at(-1).sql,'COMMIT');
  assert.ok(liberado);
});

test('reset de vendas é recusado para usuário sem perfil administrador', async () => {
  pool.connect=async()=>({release(){liberado=true;},async query(sql,valores){
    chamadas.push({sql,valores});
    return {rows:[]};
  }});
  const requisicao=req();
  requisicao.query={cod_emp:'1',usuario_id:'8'};
  const resposta=res();
  await c.resetarVendasEmpresa(requisicao,resposta);
  assert.equal(resposta.codigo,403);
  assert.ok(!chamadas.some(x=>x.sql.startsWith('DELETE')));
  assert.equal(chamadas.at(-1).sql,'ROLLBACK');
});

test('administrador confirma item pelo ID interno mesmo sem vínculo com usuário ativo', async () => {
  pool.connect=async()=>({release(){liberado=true;},async query(sql,valores){
    chamadas.push({sql,valores});
    if(sql.startsWith('SELECT * FROM vendas WHERE cod_emp')) return {rows:[{id:'10',cod_emp:'1',cod_venda:'100',cod_usu:null,status:'PENDENTE'}]};
    if(sql.startsWith('SELECT * FROM venda_itens')&&sql.includes('FOR UPDATE')) return {rows:[{id:'20',venda_id:'10',cod_emp:'1',tipo_item:'SERVICO',status_verificacao:'PENDENTE'}]};
    if(sql.startsWith('SELECT * FROM vendas WHERE id=')) return {rows:[{id:'10',cod_emp:'1',cod_venda:'100',cod_usu:null,status:'CONFIRMADA'}]};
    if(sql.startsWith('SELECT * FROM venda_itens')) return {rows:[{id:'20',status_verificacao:'CONFIRMADA'}]};
    return {rows:[]};
  }});
  const requisicao=req({status_verificacao:'CONFIRMADA',verificado_por:'1'});
  requisicao.params={idVenda:'10',id:'20'};
  requisicao.query={cod_emp:'1'};
  const resposta=res();
  await c.verificarItemEmpresa(requisicao,resposta);
  assert.equal(resposta.codigo,200);
  assert.equal(resposta.corpo.venda.status,'CONFIRMADA');
  assert.ok(chamadas.some(x=>x.sql.startsWith('UPDATE venda_itens SET status_verificacao')));
  assert.ok(chamadas.some(x=>x.sql.includes("BOOL_AND(status_verificacao='CONFIRMADA')")));
  assert.equal(chamadas.at(-1).sql,'COMMIT');
});
