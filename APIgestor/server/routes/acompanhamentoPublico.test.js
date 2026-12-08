const { test } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../database');
const { hashAcompanhamento } = require('../utils/acompanhamentoPedido');
const router = require('./appWeb');
const handler = router.stack.find(layer => layer.route?.path === '/publico/:empresa/pedidos/:id').route.stack[0].handle;
const response = () => ({ codigo:200, set(){return this}, status(value){this.codigo=value;return this}, json(value){this.body=value;return this} });

test('dados do cliente só são consultados com a chave do pedido e da empresa', async()=>{
  const token='a'.repeat(64),chamadas=[];
  pool.query=async(sql,args)=>{chamadas.push({sql,args});return {rowCount:1,rows:[{id:'3',cliente_nome:'Cliente',telefone:'85999999999',total_pedidos_cliente:'2'}]}};
  const res=response();await handler({params:{empresa:'1',id:'3'},get:()=>token},res);
  assert.equal(res.codigo,200);assert.deepEqual(chamadas[0].args,['1','3',hashAcompanhamento(token)]);assert.match(chamadas[0].sql,/p\.acompanhamento_hash=\$3/);assert.match(chamadas[0].sql,/outro\.cod_emp=p\.cod_emp/);assert.equal(res.body.pedido.total_pedidos_cliente,'2');
});
test('uma chave inválida não consulta ou revela dados do cliente',async()=>{
  let consultou=false;pool.query=async()=>{consultou=true;return {rowCount:0,rows:[]}};
  const res=response();await handler({params:{empresa:'1',id:'3'},get:()=> 'incorreta'},res);
  assert.equal(res.codigo,404);assert.equal(consultou,false);
});
