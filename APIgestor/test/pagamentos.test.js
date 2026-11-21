const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const c = require('../server/controllers/pagamentosController');
const resposta = () => ({ codigo: 200, status(n) { this.codigo=n; return this; }, json(v) { this.corpo=v; return this; } });
const body = () => ({ venda_id:'10', recebido_por:'7', forma_pagamento:'PIX', valor:'10.50' });
const req = (dados = body()) => ({ query:{cod_emp:'1'}, params:{id:'9007199254740993'}, body:dados });
beforeEach(() => { pool.query=async()=>({rows:[]}); });

test('lista pagamentos com filtros parametrizados de empresa, venda e recebedor', async()=>{
  pool.query=async(sql,valores)=>{
    assert.deepEqual(valores,['1','10','7']);
    assert.match(sql,/pg\.cod_emp=\$1 AND pg\.venda_id=\$2 AND pg\.recebido_por=\$3/);
    assert.match(sql,/INNER JOIN usuarios u/);
    return {rows:[]};
  };
  const requisicao=req(); Object.assign(requisicao.query,{venda_id:'10',recebido_por:'7'});
  const res=resposta(); await c.listarPagamentos(requisicao,res);
  assert.deepEqual(res.corpo.pagamentos,[]);
});

test('lista funcionários que possuem usuário vinculado na empresa', async()=>{
  pool.query=async(sql,valores)=>{
    assert.deepEqual(valores,['1']);
    assert.match(sql,/INNER JOIN funcionarios f\s+ON f\.cod_usu=u\.cod_usu AND f\.cod_emp=\$1/);
    assert.match(sql,/usuario_empresas ue/);
    return {rows:[{usuario_id:'7',funcionario_id:'3',nome:'Lucas',perfil_codigo:'PROFISSIONAL'}]};
  };
  const res=resposta(); await c.listarFuncionariosPagamento(req(),res);
  assert.equal(res.codigo,200);
  assert.equal(res.corpo.funcionarios[0].usuario_id,'7');
});

test('lista pagamentos do funcionário vinculado ao usuário do login', async()=>{
  let consulta=0;
  pool.query=async(sql,valores)=>{
    consulta+=1;
    assert.deepEqual(valores,['1','7']);
    assert.match(sql,/LEFT JOIN funcionarios f/);
    assert.match(sql,/LEFT JOIN funcoes pf/);
    assert.match(sql,/pf\.cod_fun AS perfil_codigo/);
    if(consulta===1){
      assert.match(sql,/FROM usuarios u/);
      assert.match(sql,/f\.cod_usu=u\.cod_usu AND f\.cod_emp=\$1/);
      assert.match(sql,/AND u\.id=\$2/);
      return {rows:[{usuario_id:'7',funcionario_id:'3',nome_funcionario:'Lucas',perfil_codigo:'PROFISSIONAL',nome_perfil:'Profissional'}]};
    }
    assert.match(sql,/INNER JOIN usuarios u/);
    assert.match(sql,/u\.id=pg\.recebido_por/);
    assert.match(sql,/pg\.cod_emp=\$1\s+AND u\.id=\$2/);
    return {rows:[{id:'5',usuario_id:'7',funcionario_id:'3',nome_funcionario:'Lucas',perfil_codigo:'PROFISSIONAL',nome_perfil:'Profissional'}]};
  };
  const requisicao=req(); requisicao.params={usuarioId:'7'};
  const res=resposta(); await c.listarPagamentosFuncionario(requisicao,res);
  assert.equal(res.codigo,200);
  assert.equal(res.corpo.usuario.funcionario_id,'3');
  assert.equal(res.corpo.usuario.cod_fun,'PROFISSIONAL');
  assert.equal(res.corpo.pagamentos[0].nome_funcionario,'Lucas');
});

test('retorna o vínculo do login mesmo sem pagamentos', async()=>{
  let consulta=0;
  pool.query=async()=>({rows:++consulta===1?[{usuario_id:'7',funcionario_id:null,nome_funcionario:'Gabriel',perfil_codigo:'ADMIN',nome_perfil:'Administrador'}]:[]});
  const requisicao=req(); requisicao.params={usuarioId:'7'};
  const res=resposta(); await c.listarPagamentosFuncionario(requisicao,res);
  assert.equal(res.codigo,200);
  assert.equal(res.corpo.usuario.nome,'Gabriel');
  assert.equal(res.corpo.usuario.cod_fun,'ADMIN');
  assert.deepEqual(res.corpo.pagamentos,[]);
});

test('cadastro preserva decimal e valida vínculos da empresa no SQL',async()=>{
  pool.query=async(sql,valores)=>{
    assert.match(sql,/INSERT INTO pagamentos/);
    assert.match(sql,/\$7::varchar/);
    assert.match(sql,/v.id=\$2 AND v.cod_emp=\$1/);
    assert.match(sql,/u.id=\$4 AND/);
    assert.match(sql,/usuario_empresas ue/);
    assert.match(sql,/c.id=\$3 AND c.cod_emp=\$1/);
    assert.deepEqual(valores,['1','10',null,'7','PIX','10.50','PENDENTE',null,null,null,null,null,null]);
    return {rows:[{id:'1',valor:'10.50'}]};
  };
  const res=resposta(); await c.criarPagamento(req(),res);
  assert.equal(res.codigo,201);
  assert.equal(res.corpo.pagamento.valor,'10.50');
});

test('cadastro por funcionário usa o usuário escolhido na URL', async()=>{
  pool.query=async(sql,valores)=>{
    assert.match(sql,/INSERT INTO pagamentos/);
    assert.equal(valores[3],'8');
    return {rows:[{id:'2',recebido_por:'8'}]};
  };
  const requisicao=req({...body(),recebido_por:'999'}); requisicao.params={usuarioId:'8'};
  const res=resposta(); await c.criarPagamentoFuncionario(requisicao,res);
  assert.equal(res.codigo,201);
  assert.equal(res.corpo.pagamento.recebido_por,'8');
});

test('edição usa ID bigint sem perder precisão e preserva criado_em',async()=>{
  pool.query=async(sql,valores)=>{
    assert.match(sql,/UPDATE pagamentos/);
    assert.doesNotMatch(sql,/criado_em/);
    assert.equal(valores[13],'9007199254740993');
    assert.equal(valores[6],'CONFIRMADO');
    assert.match(sql,/CASE WHEN \$7::varchar='CONFIRMADO' THEN COALESCE\(\$10::timestamptz,CURRENT_TIMESTAMP\)/);
    return {rows:[{id:valores[13],status:'CONFIRMADO'}]};
  };
  const res=resposta(); await c.editarPagamento(req({...body(),status:'PAGO'}),res);
  assert.equal(res.codigo,200);
});

test('rejeita valor inválido, datas inconsistentes e IDs inválidos antes do banco',async()=>{
  pool.query=async()=>{assert.fail('Não deve consultar');};
  for(const dados of [null,{}, {...body(),valor:0},{...body(),valor:-1},
    {...body(),recebido_por:'0'},{...body(),status:'X'},
    {...body(),pago_em:'2026-10-21T10:00:00Z'},
    {...body(),status:'PAGO',pago_em:'invalida'},
    {...body(),status:'CANCELADO',pago_em:'2026-10-21T10:00:00Z',cancelado_em:'2026-10-20T10:00:00Z'}]) {
    const res=resposta(); await c.criarPagamento(req(dados),res); assert.equal(res.codigo,400);
  }
});

test('consulta e exclusão respeitam a empresa e retornam 404',async()=>{
  pool.query=async(sql,valores)=>{
    assert.match(sql,/WHERE cod_emp=\$1 AND id=\$2/);
    assert.deepEqual(valores,['1','9007199254740993']); return {rows:[]};
  };
  for(const handler of [c.buscarPagamento,c.excluirPagamento]) {
    const res=resposta(); await handler(req(),res); assert.equal(res.codigo,404);
  }
});

test('cadastro com vínculo inexistente retorna 404 e exclusão vinculada retorna 409',async()=>{
  const res=resposta(); await c.criarPagamento(req(),res); assert.equal(res.codigo,404);
  pool.query=async()=>{throw Object.assign(new Error('vínculo'),{code:'23503'});};
  await c.excluirPagamento(req(),res); assert.equal(res.codigo,409);
});
