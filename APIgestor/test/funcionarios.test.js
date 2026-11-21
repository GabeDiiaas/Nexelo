const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const c = require('../server/controllers/funcionariosController');

const resposta = () => ({ codigo:200, status(n){this.codigo=n;return this;}, json(v){this.corpo=v;return this;} });
const req = (body={nome:'Lucas',cpf:'123.456.789-01',email:'LUCAS@EXEMPLO.COM',ativo:true}) => ({query:{cod_emp:'1'},params:{id:'7'},body});
beforeEach(()=>{pool.query=async()=>({rows:[]});});

test('lista funcionários com cargo e perfil',async()=>{
  pool.query=async(sql,valores)=>{
    assert.deepEqual(valores,['1']);
    assert.match(sql,/LEFT JOIN cargos c/);
    assert.match(sql,/LEFT JOIN funcoes p/);
    assert.match(sql,/p\.cod_fun AS perfil_codigo/);
    return {rows:[{id:'1',nome:'Lucas',cargo_nome:'Barbeiro',perfil_nome:'Profissional'}]};
  };
  const res=resposta(); await c.listarFuncionarios(req(),res);
  assert.equal(res.corpo.funcionarios[0].cargo_nome,'Barbeiro');
});

test('filtra funcionários ativos com parâmetro booleano',async()=>{
  pool.query=async(sql,valores)=>{
    assert.match(sql,/WHERE f\.cod_emp=\$1 AND f\.ativo=\$2/);
    assert.deepEqual(valores,['1',true]); return {rows:[]};
  };
  const requisicao=req(); requisicao.query.ativo='true';
  const res=resposta(); await c.listarFuncionarios(requisicao,res);
  assert.deepEqual(res.corpo.funcionarios,[]);
});

test('cadastra usando o ID identity do banco e normaliza CPF e email',async()=>{
  pool.query=async(sql,valores)=>{
    assert.match(sql,/INSERT INTO funcionarios \(cargo_id,nome/);
    assert.doesNotMatch(sql,/INSERT INTO funcionarios \(id/);
    assert.deepEqual(valores,[null,'Lucas','12345678901','lucas@exemplo.com',null,null,null,null,null,true,null,'1']);
    return {rows:[{id:'1',nome:'Lucas'}]};
  };
  const res=resposta(); await c.criarFuncionario(req(),res);
  assert.equal(res.codigo,201);
  assert.equal(res.corpo.funcionario.id,'1');
});

test('edita cadastro completo preservando criado_em',async()=>{
  pool.query=async(sql,valores)=>{
    assert.match(sql,/UPDATE funcionarios/);
    assert.doesNotMatch(sql,/criado_em=/);
    assert.equal(valores[11],'7');
    return {rows:[{id:'7',nome:'Lucas atualizado'}]};
  };
  const res=resposta(); await c.editarFuncionario(req({nome:'Lucas atualizado',salario:'1500.50',ativo:false,cod_perfil:2}),res);
  assert.equal(res.corpo.funcionario.nome,'Lucas atualizado');
});

test('rejeita dados inválidos antes de consultar o banco',async()=>{
  pool.query=async()=>{assert.fail('Não deve consultar o banco');};
  for(const body of [null,{}, {nome:'X',cpf:'123'}, {nome:'X',email:'invalido'},
    {nome:'X',salario:'-1'}, {nome:'X',ativo:'true'}, {nome:'X',data_admissao:'28/10/2026'}]) {
    const res=resposta(); await c.criarFuncionario(req(body),res); assert.equal(res.codigo,400);
  }
});

test('busca e exclusão usam ID parametrizado e retornam 404',async()=>{
  pool.query=async(sql,valores)=>{assert.deepEqual(valores,['7','1']);assert.match(sql,/id=\$1/);return {rows:[]};};
  for(const handler of [c.buscarFuncionario,c.excluirFuncionario]) {
    const res=resposta(); await handler(req(),res); assert.equal(res.codigo,404);
  }
});

test('exclusão vinculada retorna conflito',async()=>{
  pool.query=async()=>{throw Object.assign(new Error('vínculo'),{code:'23503'});};
  const res=resposta(); await c.excluirFuncionario(req(),res);
  assert.equal(res.codigo,409);
});
