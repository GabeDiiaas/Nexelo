const { test } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../database');
const { hashAcompanhamento } = require('../utils/acompanhamentoPedido');
const router = require('./appWeb');
const handler = router.stack.find(layer => layer.route?.path === '/publico/:empresa/pedidos/:id').route.stack[0].handle;
const response = () => ({ codigo:200, set(){return this}, status(value){this.codigo=value;return this}, json(value){this.body=value;return this} });

test('vitrine pode usar produtos do catálogo próprio sem consultar produtos de estoque',async()=>{
  const aplicar=router.stack.find(layer=>layer.route?.path==='/publico/:empresa/cupom').route.stack[0].handle;
  const id='58b33382-d49a-40f8-95b2-5bc877cbb936';
  const original=pool.query;
  pool.query=async(sql,args)=>{
    assert.equal(args[0],'7');
    if (sql.includes('FROM app_web_config')) return {rows:[{ativo:true,somente_catalogo_proprio:true,produtos:['3'],servicos:[]}]};
    if (sql.includes('FROM app_web_catalogo')) {
      assert.match(sql,/WHERE cod_emp=\$1 AND ativo/);
      return {rows:[{id,nome:'Produto exclusivo',valor:'16.00',estoque:3}]};
    }
    if (sql.includes('FROM servicos')) return {rows:[]};
    if (sql.includes('FROM cupons')) return {rows:[{geral:true,codigo:'WEB10',percentual:10}]};
    assert.fail('Consulta inesperada: '+sql);
  };
  try {
    const res=response();
    await aplicar({params:{empresa:'7'},body:{cupom:'WEB10',itens:[{id,tipo:'produto'}]}},res);
    assert.equal(res.codigo,200);
    assert.equal(res.body.itens[0].id,id);
    assert.equal(res.body.itens[0].valor,14.4);
  }finally{pool.query=original;}
});

test('produto do catálogo é cadastrado e editado na empresa selecionada',async()=>{
  const path='/admin/:empresa/catalogo';
  const criar=router.stack.find(layer=>layer.route?.path===path&&layer.route.methods.post).route.stack[0].handle;
  const editar=router.stack.find(layer=>layer.route?.path===path+'/:id').route.stack[0].handle;
  const original=pool.query;
  const produto={nome:'Produto web',valor:'19.90',estoque:2,ativo:true};
  pool.query=async(sql,args)=>{
    assert.match(sql,/INSERT INTO app_web_catalogo/);
    assert.deepEqual(args.slice(1,8),['7','Produto web','','','19.90',2,true]);
    return {rowCount:1,rows:[{id:args[0],...produto}]};
  };
  try {
    const created=response();
    await criar({params:{empresa:'7'},body:produto},created);
    assert.equal(created.codigo,201);
    assert.match(created.body.produto.id,/^[a-f0-9-]{36}$/);
    pool.query=async(sql,args)=>{
      assert.match(sql,/WHERE id=\$1 AND cod_emp=\$2/);
      assert.deepEqual(args.slice(0,2),[created.body.produto.id,'8']);
      return {rowCount:0,rows:[]};
    };
    const denied=response();
    await editar({params:{empresa:'8',id:created.body.produto.id},body:produto},denied);
    assert.equal(denied.codigo,404);
  }finally{pool.query=original;}
});

test('dados do cliente só são consultados com a chave do pedido e da empresa', async()=>{
  const token='a'.repeat(64),chamadas=[];
  pool.query=async(sql,args)=>{chamadas.push({sql,args});return {rowCount:1,rows:[{id:'3',cliente_nome:'Cliente',telefone:'85999999999',total_pedidos_cliente:'2',itens:[{preco_original:10,valor:8.5,quantidade:3}]}]}};
  const res=response();await handler({params:{empresa:'1',id:'3'},get:()=>token},res);
  assert.equal(res.codigo,200);assert.deepEqual(chamadas[0].args,['1','3',hashAcompanhamento(token)]);assert.match(chamadas[0].sql,/p\.acompanhamento_hash=\$3/);assert.match(chamadas[0].sql,/outro\.cod_emp=p\.cod_emp/);assert.equal(res.body.pedido.total_pedidos_cliente,'2');assert.equal(res.body.pedido.desconto,4.5);assert.equal(res.body.pedido.itens,undefined);
});
test('uma chave inválida não consulta ou revela dados do cliente',async()=>{
  let consultou=false;pool.query=async()=>{consultou=true;return {rowCount:0,rows:[]}};
  const res=response();await handler({params:{empresa:'1',id:'3'},get:()=> 'incorreta'},res);
  assert.equal(res.codigo,404);assert.equal(consultou,false);
});

const cancelar = router.stack.find(layer=>layer.route?.path==='/publico/:empresa/pedidos/:id/cancelar').route.stack[0].handle;

test('cliente cancela antes do preparo e libera a entrega aceita na mesma transação',async()=>{
  const token='a'.repeat(64);
  const chamadas=[];
  pool.connect=async()=>({release(){},async query(sql,args){
    chamadas.push({sql,args});
    if(sql.includes('FOR UPDATE'))return {rows:[{status:'APROVADO'}]};
    if(sql.startsWith('UPDATE app_web_pedidos'))return {rows:[{status:'CANCELADO'}]};
    return {rows:[]};
  }});
  const res=response();
  await cancelar({params:{empresa:'1',id:'3'},get:()=>token},res);
  assert.equal(res.body.pedido.status,'CANCELADO');
  assert.deepEqual(chamadas[1].args,['1','3',hashAcompanhamento(token)]);
  assert.match(chamadas[3].sql,/UPDATE app_web_entregas.*status='ACEITA'/);
  assert.equal(chamadas.at(-1).sql,'COMMIT');
});

test('bloqueia o cancelamento após o preparo ou sem vínculo com o pedido',async()=>{
  for(const status of ['PREPARO','PRONTO','SAIU_ENTREGA','ENTREGUE',null]){
    const chamadas=[];
    pool.connect=async()=>({release(){},async query(sql){
      chamadas.push(sql);
      return {rows:sql.includes('FOR UPDATE')&&status?[{status}]:[]};
    }});
    const res=response();
    await cancelar({params:{empresa:'1',id:'3'},get:()=>'a'.repeat(64)},res);
    assert.equal(res.codigo,status?409:404);
    assert.equal(chamadas.at(-1),'ROLLBACK');
    assert.equal(chamadas.some(sql=>sql.startsWith('UPDATE')),false);
  }
});

test('pedido do PDV sem cliente entra pendente com os preços do catálogo e do bairro',async()=>{
  const criar=router.stack.find(layer=>layer.route?.path==='/admin/:empresa/pedidos/pdv').route.stack[0].handle;
  const insercoes=[];
  const queryOriginal=pool.query;
  pool.query=async(sql,args)=>{
    if(sql.includes('FROM produtos p'))return {rows:[{id:'4',nome:'Produto',valor:'20.00',estoque:8}]};
    if(sql.includes('FROM servicos s'))return {rows:[]};
    if(sql.includes('FROM cupons c'))return {rows:[{produto_id:'4',codigo:'DEZ',percentual:10}]};
    if(sql.includes('FROM adicionais'))return {rows:[{id:'5',nome:'Adicional',preco:'4.00'}]};
    if(sql.includes('FROM public.app_web_bairros'))return {rows:[{id:'6',nome:'Centro',taxa:'3.00'}]};
    if(sql.includes('INSERT INTO app_web_pedidos')){insercoes.push({sql,args});return {rows:[{id:'13'}]};}
    throw new Error(`Consulta inesperada: ${sql}`);
  };
  try{
    const body={cliente_id:null,tipo_entrega:'ENTREGA',bairro_id:'6',endereco_entrega:'Rua A, 8',forma_pagamento:'DINHEIRO',
      cupom:'DEZ',total_esperado:55,troco_para:'60.00',
      itens:[{id:'4',tipo:'produto',quantidade:2,observacao:'Separar',adicionais:[{id:'5',quantidade:2}]}]};
    const res=response();
    await criar({params:{empresa:'1'},body},res);
    assert.equal(res.codigo,201);
    assert.equal(res.body.id,'13');
    assert.match(insercoes[0].sql,/'PENDENTE'/);
    assert.equal(insercoes[0].args[1],'Consumidor final');
    assert.equal(insercoes[0].args[5],'55.00');
    assert.equal(insercoes[0].args[10],'3.00');
    assert.deepEqual(JSON.parse(insercoes[0].args[4]),[
      {id:'4',tipo:'produto',nome:'Produto + 2× Adicional',quantidade:2,valor:26,preco_original:28,observacao:'Separar'},
    ]);
    const desatualizado=response();
    await criar({params:{empresa:'1'},body:{...body,total_esperado:54}},desatualizado);
    assert.equal(desatualizado.codigo,409);
    assert.equal(insercoes.length,1);
  }finally{pool.query=queryOriginal;}
});

test('filtro diário vale apenas para a fila e preserva a consulta do histórico',async()=>{
  const listar=router.stack.find(layer=>layer.route?.path==='/admin/:empresa/pedidos'&&layer.route.methods.get).route.stack[0].handle;
  const chamadas=[];
  const queryOriginal=pool.query;
  pool.query=async(sql,args)=>{
    chamadas.push({sql,args});
    return {rows:sql.includes('app_web_config')?[{somente_hoje:'true',titulo:'Dias Barbearia'}]:[]};
  };
  try{
    const fila=response();
    await listar({params:{empresa:'1'},query:{fila:'1'}},fila);
    assert.equal(fila.body.somente_hoje,true);
    assert.match(chamadas[1].sql,/WHERE criado_em >= .*America\/Fortaleza/);
    assert.match(chamadas[1].sql,/AND criado_em </);
    assert.deepEqual(chamadas[1].args,['1']);
    const historico=response();
    await listar({params:{empresa:'1'},query:{}},historico);
    assert.equal(historico.body.somente_hoje,false);
    assert.equal(fila.body.nome_vitrine,'Dias Barbearia');
    assert.equal(fila.body.recebendo_pedidos,false);
    assert.equal(historico.body.nome_vitrine,'Dias Barbearia');
    assert.equal(chamadas.length,4);
    assert.doesNotMatch(chamadas[3].sql,/WHERE criado_em >=/);
  }finally{pool.query=queryOriginal;}
});
