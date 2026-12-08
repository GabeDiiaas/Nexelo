const {test}=require('node:test');
const assert=require('node:assert/strict');
const pool=require('../database');
const router=require('./appWeb');
const handler=router.stack.find(layer=>layer.route?.path==='/admin/:empresa/entregas'&&layer.route.methods.put).route.stack[0].handle;
const response=()=>({codigo:200,status(value){this.codigo=value;return this},json(value){this.body=value;return this}});
test('a ativação altera somente a opção de entrega da empresa indicada',async()=>{
  let chamada;pool.query=async(sql,args)=>{chamada={sql,args};return {rowCount:1,rows:[{aceita_entregas:true}]}};
  const res=response();await handler({params:{empresa:'2'},body:{aceita_entregas:true}},res);
  assert.equal(res.codigo,200);assert.deepEqual(chamada.args,['2',true]);assert.match(chamada.sql,/ON CONFLICT\(cod_emp\) DO UPDATE SET aceita_entregas/);
});
test('rejeita ativação que não seja booleana',async()=>{
  let consultou=false;pool.query=async()=>{consultou=true};const res=response();
  await handler({params:{empresa:'2'},body:{aceita_entregas:'true'}},res);
  assert.equal(res.codigo,400);assert.equal(consultou,false);
});
