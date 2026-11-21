const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const c = require('../server/controllers/funcoesController');

const resposta = () => ({ codigo: 200, status(n) { this.codigo=n; return this; }, json(v) { this.corpo=v; return this; } });
const req = (body = { nome:'Atendente', descricao:'Atendimento ao cliente', ativo:true, cod_fun:'ATEND' }) => ({ query:{ cod_emp:'1' }, params:{ id:'7' }, body });
beforeEach(() => { pool.query=async()=>({ rows:[] }); });

test('lista funções da empresa e permite filtrar ativas', async () => {
  pool.query=async(sql,valores)=>{assert.match(sql,/FROM funcoes WHERE \(cod_emp=\$1 OR cod_emp IS NULL\) AND ativo=\$2/);assert.deepEqual(valores,['1',true]);return { rows:[] };};
  const requisicao=req();requisicao.query.ativo='true';const res=resposta();await c.listarFuncoes(requisicao,res);
  assert.deepEqual(res.corpo.funcoes,[]);
});

test('cria função deixando o PostgreSQL gerar a identidade', async () => {
  pool.query=async(sql,valores)=>{assert.match(sql,/INSERT INTO funcoes \(nome,descricao,ativo,cod_fun,cod_emp,criado_em\)/);assert.doesNotMatch(sql,/INSERT INTO funcoes \(id/);assert.deepEqual(valores,['Atendente','Atendimento ao cliente',true,'ATEND','1']);return { rows:[{ id:'8',nome:'Atendente' }] };};
  const res=resposta();await c.criarFuncao(req(),res);assert.equal(res.codigo,201);assert.equal(res.corpo.funcao.id,'8');
});

test('edita função somente dentro da empresa', async () => {
  pool.query=async(sql,valores)=>{assert.match(sql,/WHERE id=\$5 AND \(cod_emp=\$6 OR cod_emp IS NULL\)/);assert.deepEqual(valores,['Atendente','Atendimento ao cliente',true,'ATEND','7','1']);return { rows:[{ id:'7',nome:'Atendente' }] };};
  const res=resposta();await c.editarFuncao(req(),res);assert.equal(res.corpo.funcao.nome,'Atendente');
});

test('valida os dados antes de consultar o banco', async () => {
  pool.query=async()=>{assert.fail('Não deve consultar o banco');};
  for (const body of [null,{}, { nome:'X',ativo:'true' }, { nome:'X',cod_fun:'X'.repeat(101) }]) {
    const res=resposta();await c.criarFuncao(req(body),res);assert.equal(res.codigo,400);
  }
});

test('busca e exclusão respeitam id e empresa', async () => {
  pool.query=async(sql,valores)=>{assert.deepEqual(valores,['7','1']);assert.match(sql,/id=\$1 AND \(cod_emp=\$2 OR cod_emp IS NULL\)/);return { rows:[] };};
  for (const handler of [c.buscarFuncao,c.excluirFuncao]) { const res=resposta();await handler(req(),res);assert.equal(res.codigo,404); }
});

test('impede excluir função vinculada', async () => {
  pool.query=async()=>{throw Object.assign(new Error('vínculo'),{ code:'23503' });};
  const res=resposta();await c.excluirFuncao(req(),res);assert.equal(res.codigo,409);assert.match(res.corpo.mensagem,/vinculada/);
});
