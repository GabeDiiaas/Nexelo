const {test}=require('node:test');
const assert=require('node:assert/strict');
const pool=require('../database');
const router=require('./entregador');
const handler=path=>router.stack.find(layer=>layer.route?.path===path).route.stack[0].handle;
const response=()=>({codigo:200,status(value){this.codigo=value;return this},json(value){this.body=value;return this}});

test('aceite exige permissão e reserva o pedido com bloqueio e vínculo único',async()=>{
  const aceitar=handler('/:empresa/:pedido/aceitar'),negada=response();
  await aceitar({entregador:{id:'7',inserir:false,administrador:false},params:{empresa:'1',pedido:'11'}},negada);
  assert.equal(negada.codigo,403);
  const comandos=[];let liberado=false;
  pool.connect=async()=>({release(){liberado=true},async query(sql,args){comandos.push({sql,args});if(sql.includes('FOR UPDATE'))return {rows:[{id:'11',tipo_entrega:'ENTREGA',endereco_entrega:'Rua A',bairro_entrega:'Centro',status:'APROVADO',cliente_nome:'Cliente',telefone:'12345678',taxa_entrega:'6.00'}]};if(sql.includes('INSERT INTO app_web_entregas'))return {rowCount:1,rows:[{id:'1'}]};return {rows:[]}}});
  const ok=response();await aceitar({entregador:{id:'7',inserir:true},params:{empresa:'1',pedido:'11'}},ok);
  assert.equal(ok.codigo,200);const insercao=comandos.find(c=>c.sql.includes('INSERT INTO app_web_entregas'));assert.match(insercao.sql,/ON CONFLICT\(pedido_id\) DO NOTHING/);assert.equal(insercao.args[7],'Centro');assert.deepEqual(comandos.at(-1),{sql:'COMMIT',args:undefined});assert.equal(liberado,true);
});

test('aceite concorrente é recusado e transação revertida',async()=>{
  const comandos=[];pool.connect=async()=>({release(){},async query(sql){comandos.push(sql);if(sql.includes('FOR UPDATE'))return {rows:[{id:'11',tipo_entrega:'ENTREGA',endereco_entrega:'Rua A',status:'PRONTO'}]};if(sql.includes('INSERT INTO app_web_entregas'))return {rowCount:0,rows:[]};return {rows:[]}}});
  const res=response();await handler('/:empresa/:pedido/aceitar')({entregador:{id:'7',inserir:true},params:{empresa:'1',pedido:'11'}},res);
  assert.equal(res.codigo,409);assert.equal(comandos.at(-1),'ROLLBACK');
});

test('atualização exige permissão e restringe entrega ao próprio usuário',async()=>{
  const atualizar=handler('/:empresa/:pedido/:acao'),negada=response();await atualizar({entregador:{id:'7',editar:false},params:{empresa:'1',pedido:'11',acao:'sair'}},negada);assert.equal(negada.codigo,403);
  const comandos=[];pool.connect=async()=>({release(){},async query(sql,args){comandos.push({sql,args});if(sql.includes('FOR UPDATE'))return {rows:[]};return {rows:[]}}});
  const res=response();await atualizar({entregador:{id:'7',editar:true},params:{empresa:'1',pedido:'11',acao:'sair'}},res);
  assert.equal(res.codigo,409);const busca=comandos.find(c=>c.sql.includes('FOR UPDATE'));assert.match(busca.sql,/e\.entregador_id=\$3/);assert.deepEqual(busca.args,['11','1','7']);assert.equal(comandos.at(-1).sql,'ROLLBACK');
});

test('só permite sair quando o pedido está pronto',async()=>{
  const comandos=[];pool.connect=async()=>({release(){},async query(sql){comandos.push(sql);if(sql.includes('FOR UPDATE'))return {rows:[{status:'PREPARO',entrega_status:'ACEITA',entrega_id:'2'}]};return {rows:[]}}});
  const res=response();await handler('/:empresa/:pedido/:acao')({entregador:{id:'7',editar:true},params:{empresa:'1',pedido:'11',acao:'sair'}},res);
  assert.equal(res.codigo,409);assert.equal(comandos.at(-1),'ROLLBACK');
});

test('iniciar entrega atualiza pedido e entrega na mesma transação',async()=>{
  const comandos=[];pool.connect=async()=>({release(){},async query(sql,args){comandos.push({sql,args});if(sql.includes('FOR UPDATE'))return {rows:[{status:'PRONTO',entrega_status:'ACEITA',entrega_id:'2'}]};return {rows:[]}}});
  const res=response();await handler('/:empresa/:pedido/:acao')({entregador:{id:'7',editar:true},params:{empresa:'1',pedido:'11',acao:'sair'},body:{}},res);
  assert.equal(res.codigo,200);const pedido=comandos.find(c=>c.sql.startsWith('UPDATE app_web_pedidos')),entrega=comandos.find(c=>c.sql.startsWith('UPDATE app_web_entregas'));
  assert.equal(pedido.args[1],'SAIU_ENTREGA');assert.equal(entrega.args[1],'EM_ROTA');assert.match(entrega.sql,/status=\$2::varchar/);assert.match(entrega.sql,/WHEN \$2::varchar=/);assert.equal(comandos.at(-1).sql,'COMMIT');
});

test('entrega protegida exige código antes de confirmar ganho',async()=>{
  const comandos=[];pool.connect=async()=>({release(){},async query(sql){comandos.push(sql);if(sql.includes('FOR UPDATE'))return {rows:[{status:'SAIU_ENTREGA',entrega_status:'EM_ROTA',entrega_id:'2',codigo_entrega_hash:'hash',bloqueado:false}]};return {rows:[]}}});
  const res=response();await handler('/:empresa/:pedido/:acao')({entregador:{id:'7',editar:true},params:{empresa:'1',pedido:'11',acao:'entregar'},body:{}},res);
  assert.equal(res.codigo,400);assert.equal(comandos.at(-1),'ROLLBACK');assert.equal(comandos.some(sql=>sql.startsWith('UPDATE app_web_entregas')),false);
});

test('confirma a chegada em rota sem finalizar a entrega e preserva o primeiro horário',async()=>{
  const comandos=[];
  const chegada='2026-12-08T18:00:00.000Z';
  pool.connect=async()=>({release(){},async query(sql,args){
    comandos.push({sql,args});
    if(sql.includes('FOR UPDATE'))return {rows:[{status:'SAIU_ENTREGA',entrega_status:'EM_ROTA',entrega_id:'2',codigo_entrega_hash:'hash'}]};
    if(sql.startsWith('UPDATE app_web_entregas'))return {rows:[{chegada_em:chegada}]};
    return {rows:[]};
  }});
  const res=response();
  await handler('/:empresa/:pedido/:acao')({entregador:{id:'7',editar:true},params:{empresa:'1',pedido:'11',acao:'chegar'}},res);
  assert.equal(res.codigo,200);
  assert.equal(res.body.chegada_em,chegada);
  assert.match(comandos[2].sql,/COALESCE\(chegada_em,CURRENT_TIMESTAMP\)/);
  assert.deepEqual(comandos[2].args,['2']);
  assert.equal(comandos.some(({sql})=>sql.startsWith('UPDATE app_web_pedidos')),false);
  assert.equal(comandos.at(-1).sql,'COMMIT');
});

test('recusa confirmação de chegada para uma entrega fora de rota',async()=>{
  const comandos=[];
  pool.connect=async()=>({release(){},async query(sql){
    comandos.push(sql);
    return {rows:sql.includes('FOR UPDATE')?[{status:'PRONTO',entrega_status:'ACEITA',entrega_id:'2'}]:[]};
  }});
  const res=response();
  await handler('/:empresa/:pedido/:acao')({entregador:{id:'7',editar:true},params:{empresa:'1',pedido:'11',acao:'chegar'}},res);
  assert.equal(res.codigo,409);
  assert.equal(comandos.at(-1),'ROLLBACK');
});

test('limpeza restrita ao administrador e ao seu histórico encerrado na loja',async t=>{
  const clear=handler('/:empresa/historico');
  const query=t.mock.method(pool,'query',async()=>({rowCount:2}));
  const req={params:{empresa:'3'},entregador:{id:'7',administrador:false,editar:true}};
  const denied=response();
  await clear(req,denied);
  assert.equal(denied.codigo,403);
  assert.equal(query.mock.callCount(),0);
  req.entregador.administrador=true;
  const ok=response();
  await clear(req,ok);
  assert.deepEqual(ok.body,{total:2});
  assert.equal(query.mock.callCount(),1);
  const [sql,params]=query.mock.calls[0].arguments;
  assert.match(sql,/DELETE FROM app_web_entregas WHERE cod_emp=\$1 AND entregador_id=\$2 AND status IN \('CONCLUIDA','CANCELADA'\)/);
  assert.deepEqual(params,['3','7']);
});
