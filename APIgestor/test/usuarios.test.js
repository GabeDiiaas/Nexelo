const { beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const { login, listarUsuarios, listarPermissoes, salvarPermissoes, criarUsuario, editarUsuario, excluirUsuario, alterarAcessoUsuario, consultarSessao, logout } = require('../server/controllers/usuariosController');
const { criarSessao } = require('../server/session');
const app = require('../server/app');

beforeEach(() => {
  pool.query = async () => ({ rows: [] });
});

function criarResposta() {
  return {
    statusCode: 200,
    corpo: undefined,
    status(codigo) {
      this.statusCode = codigo;
      return this;
    },
    json(corpo) {
      this.corpo = corpo;
      return this;
    },
    headers: {},
    setHeader(nome, valor) {
      this.headers[nome] = valor;
      return this;
    },
  };
}

function sessaoUsuario(id, versao_acesso = 0) {
  const resposta = criarResposta();
  criarSessao(resposta, { id, versao_acesso }, false);
  return { cookie: resposta.headers['Set-Cookie'].split(';')[0] };
}

async function executarLogin(corpo) {
  const resposta = criarResposta();
  await login({ body: corpo }, resposta);
  return resposta;
}

test('rejeita requisição sem email e senha', async () => {
  const resposta = await executarLogin({});
  assert.equal(resposta.statusCode, 400);
});

test('não informa se foi o email ou a senha que falhou', async () => {
  const resposta = await executarLogin({
    email: 'inexistente@gmail.com',
    senha: 'incorreta',
  });

  assert.equal(resposta.statusCode, 401);
  assert.equal(resposta.corpo.mensagem, 'Email ou senha inválidos.');
});

test('autentica pela chave de acesso sem exigir email ou senha', async () => {
  pool.query = async (sql, parametros) => {
    if (/FROM usuarios_permissoes/.test(sql)) return { rows: [] };
    assert.match(sql, /u\.chave_acesso=\$1/);
    assert.doesNotMatch(sql, /u\.senha_hash=\$2/);
    assert.deepEqual(parametros, ['CHAVE-SEGURA']);
    return { rows: [{ id:'1',nome:'Maria',email:'maria@teste.com',cod_emp:'10',cod_usu:'1',empresas:[],
      perfil_id:'1',cod_fun:'ADMIN',nome_perfil:'Administrador',funcionario_id:null }] };
  };
  const resposta = await executarLogin({ chave_acesso:' CHAVE-SEGURA ' });
  assert.equal(resposta.statusCode, 200);
  assert.equal(resposta.corpo.usuario.perfil.cod_fun, 'ADMIN');
  assert.equal('chave_acesso' in resposta.corpo.usuario, false);
});

test('rejeita chave de acesso inválida com mensagem genérica', async () => {
  const resposta = await executarLogin({ chave_acesso:'CHAVE-INEXISTENTE' });
  assert.equal(resposta.statusCode, 401);
  assert.equal(resposta.corpo.mensagem, 'Chave de acesso inválida.');
});

test('autentica comparando email e senha diretamente no PostgreSQL', async () => {
  pool.query = async (sql, parametros) => {
    if (/FROM usuarios_permissoes/.test(sql)) {
      assert.deepEqual(parametros, ['10', '1']);
      return { rows: [{ id: '1', cod_usu: '1', cod_tela: '2', codigo_tela: '1', visualizar: true,
        inserir: false, editar: false, excluir: false }] };
    }
    assert.match(sql, /INNER JOIN funcoes p/);
    assert.match(sql, /ON p\.id=u\.cod_perfil/);
    assert.match(sql, /LEFT JOIN funcionarios f/);
    assert.match(sql, /p\.cod_fun/);
    assert.match(sql, /p\.nome AS nome_perfil/);
    assert.match(sql, /u\.cod_emp/);
    assert.match(sql, /WHERE LOWER\(u\.email\)=\$1/);
    assert.match(sql, /u\.senha_hash=\$2/);
    assert.deepEqual(parametros, ['maria@gmail.com', '123456']);
    return {
      rows: [{
        id: 1,
        nome: 'Maria',
        email: 'maria@gmail.com',
        cod_emp: 10,
        cod_usu: 1,
        empresas: [{ id_empresa: 10, nome_fantasia: 'Empresa teste', razao_social: 'Empresa teste', ativo: true }],
        funcionario_id: 3,
        funcionario_nome: 'Maria Funcionária',
        perfil_id: 2,
        cod_fun: 'ADMIN',
        nome_perfil: 'Administrador',
      }],
    };
  };

  const resposta = await executarLogin({
    gmail: ' Maria@Gmail.com ',
    senha: '123456',
  });

  assert.equal(resposta.statusCode, 200);
  assert.deepEqual(resposta.corpo, {
    sucesso: true,
    usuario: {
      id: 1,
      nome: 'Maria',
      email: 'maria@gmail.com',
      cod_emp: 10,
      cod_usu: 1,
      empresas: [{ id_empresa: 10, nome_fantasia: 'Empresa teste', razao_social: 'Empresa teste', ativo: true }],
      funcionario: { id: 3, nome: 'Maria Funcionária' },
      perfil: {
        id: 2,
        cod_fun: 'ADMIN',
        nome: 'Administrador',
      },
      permissoes: [{ id: '1', cod_usu: '1', cod_tela: '2', codigo_tela: '1', visualizar: true,
        inserir: false, editar: false, excluir: false }],
    },
  });
});

test('restaura e encerra a sessão criada pelo login', async () => {
  pool.query = async (sql) => {
    if (/FROM usuarios_permissoes/.test(sql)) return { rows: [] };
    return { rows: [{ id:'1',nome:'Maria',email:'maria@teste.com',cod_emp:'10',cod_usu:'1',empresas:[{ id_empresa:'10' }],
      perfil_id:'1',cod_fun:'ADMIN',nome_perfil:'Administrador',funcionario_id:null }] };
  };
  const respostaLogin = await executarLogin({ email:'maria@teste.com',senha:'123456',conectarAutomaticamente:true });
  assert.match(respostaLogin.headers['Set-Cookie'], /b3digital_session=/);
  assert.match(respostaLogin.headers['Set-Cookie'], /Max-Age=/);
  const cookie = respostaLogin.headers['Set-Cookie'].split(';')[0];
  const respostaSessao = criarResposta();
  await consultarSessao({ headers:{ cookie } }, respostaSessao);
  assert.equal(respostaSessao.statusCode, 200);
  assert.equal(respostaSessao.corpo.user.id, '1');
  assert.equal(respostaSessao.corpo.user.userCode, '1');
  assert.deepEqual(respostaSessao.corpo.user.companyIds, ['10']);
  delete require.cache[require.resolve('../server/session')];
  const sessaoAposReinicio = require('../server/session').obterSessao({ headers:{ cookie } });
  assert.equal(sessaoAposReinicio.usuario.id, '1');
  const respostaLogout = criarResposta();
  await logout({ headers:{ cookie } }, respostaLogout);
  const respostaExpirada = criarResposta();
  await consultarSessao({ headers:{ cookie } }, respostaExpirada);
  assert.equal(respostaExpirada.statusCode, 401);
});

test('lista telas e permissões por usuário', async () => {
  pool.query = async (sql, parametros = []) => {
    if (/FROM telas/.test(sql)) {
      assert.deepEqual(parametros, ['10']);
      return { rows: [{ id: '2', cod_tela: '1', cod_usu: null, cod_emp: '10' }] };
    }
    assert.match(sql, /FROM usuarios_permissoes/);
    assert.deepEqual(parametros, ['10', '7']);
    return { rows: [{ cod_usu: '7', cod_tela: '2', codigo_tela: '1', visualizar: true,
      inserir: false, editar: false, excluir: false }] };
  };
  const resposta = criarResposta();
  await listarPermissoes({ query: { cod_emp: '10', cod_usu: '7' } }, resposta);
  assert.equal(resposta.statusCode, 200);
  assert.equal(resposta.corpo.telas[0].cod_tela, '1');
  assert.equal(resposta.corpo.permissoes[0].visualizar, true);
});

test('substitui as permissões do usuário em transação', async () => {
  const consultas = [];
  const client = {
    async query(sql, parametros = []) {
      consultas.push([sql, parametros]);
      if (/SELECT id FROM usuarios WHERE cod_usu/.test(sql)) {
        assert.deepEqual(parametros, ['7', '10']);
        return { rows: [{ id: '3' }] };
      }
      if (/SELECT id FROM telas/.test(sql)) return { rows: [{ id: '2' }] };
      return { rows: [] };
    },
    release() {},
  };
  pool.connect = async () => client;
  pool.query = async (sql, parametros) => {
    assert.match(sql, /FROM usuarios_permissoes/);
    assert.deepEqual(parametros, ['10', '7']);
    return { rows: [{ cod_usu: '7', cod_tela: '2', codigo_tela: '1', visualizar: true,
      inserir: true, editar: false, excluir: false }] };
  };
  const resposta = criarResposta();
  await salvarPermissoes({ query: { cod_emp: '10' }, params: { codUsu: '7' }, body: { permissoes: [{ cod_tela: 2,
    visualizar: false, inserir: true, editar: false, excluir: false }] } }, resposta);
  assert.equal(resposta.statusCode, 200);
  assert.ok(consultas.some(([sql]) => /DELETE FROM usuarios_permissoes/.test(sql)));
  const insert = consultas.find(([sql]) => /INSERT INTO usuarios_permissoes/.test(sql));
  assert.deepEqual(insert[1], ['7', '2', true, true, false, false, '10']);
  const exclusao = consultas.find(([sql]) => /DELETE FROM usuarios_permissoes/.test(sql));
  assert.deepEqual(exclusao[1], ['7', '10']);
  assert.match(exclusao[0], /cod_emp=\$2 OR cod_emp IS NULL/);
  assert.ok(consultas.some(([sql]) => sql === 'COMMIT'));
});

test('lista usuários com funcionário e perfil sem retornar senha', async () => {
  pool.query = async (sql, parametros) => {
    assert.match(sql, /LEFT JOIN funcionarios f ON f\.cod_usu=u\.cod_usu AND f\.cod_emp=\$1/);
    assert.match(sql, /LEFT JOIN funcoes p ON p\.id=u\.cod_perfil/);
    assert.match(sql, /p\.cod_fun AS perfil_codigo/);
    assert.deepEqual(parametros, ['10']);
    return { rows: [{ id: '1', nome: 'Maria', email: 'maria@teste.com', cod_emp: '10', cod_usu: '1', funcionario_id: '3',
      funcionario_nome: 'Maria Funcionária', funcionario_ativo: true, cod_perfil: '2',
      perfil_codigo: 'PROF', perfil_nome: 'Profissional', perfil_ativo: true }] };
  };
  const resposta = criarResposta();
  await listarUsuarios({ query: { cod_emp: '10' } }, resposta);
  assert.equal(resposta.statusCode, 200);
  assert.equal(resposta.corpo.usuarios[0].funcionario.id, '3');
  assert.equal(resposta.corpo.usuarios[0].perfil.nome, 'Profissional');
  assert.equal('senha_hash' in resposta.corpo.usuarios[0], false);
  assert.equal('chave_acesso' in resposta.corpo.usuarios[0], false);
});

test('cria usuário vinculando funcionário ao mesmo perfil', async () => {
  pool.query = async (sql, parametros) => {
    if (/FROM funcoes p LEFT JOIN funcionarios f/.test(sql)) {
      assert.match(sql, /FROM funcoes p LEFT JOIN funcionarios f/);
      assert.deepEqual(parametros, ['2', '3', '10']);
      return { rows: [{ perfil_id: '2', perfil_ativo: true, funcionario_id: '3', funcionario_ativo: true, funcionario_perfil_id: '2' }] };
    }
    if (/SELECT u\.id FROM usuarios u INNER JOIN funcionarios f/.test(sql)) return { rows: [] };
    if (/INSERT INTO usuarios/.test(sql)) {
      assert.match(sql, /INSERT INTO usuarios/);
      assert.doesNotMatch(sql, /cod_fun/);
      assert.deepEqual(parametros, ['Maria', 'maria@teste.com', '123456', null, '2', null, '10']);
      return { rows: [{ id: '8' }] };
    }
    if (/UPDATE usuarios SET cod_usu=COALESCE/.test(sql)) return { rows: [{ cod_usu: '8' }] };
    if (/UPDATE funcionarios SET cod_usu=\$1/.test(sql)) {
      assert.deepEqual(parametros, ['8', '3', '10']);
      return { rows: [{ id: '3' }] };
    }
    return { rows: [{ id: '8', nome: 'Maria', email: 'maria@teste.com', cod_emp: '10', cod_usu: '8', funcionario_id: '3',
      funcionario_nome: 'Maria Funcionária', funcionario_ativo: true, cod_perfil: '2',
      perfil_codigo: 'PROF', perfil_nome: 'Profissional', perfil_ativo: true }] };
  };
  const resposta = criarResposta();
  await criarUsuario({ query: { cod_emp: '10' }, body: { nome: 'Maria', email: 'MARIA@teste.com', senha: '123456', cod_fun: 3, cod_perfil: 2 } }, resposta);
  assert.equal(resposta.statusCode, 201);
  assert.equal(resposta.corpo.usuario.funcionario.id, '3');
});

test('cria os vínculos de empresas usando cod_usu sem duplicações', async () => {
  const consultas = [];
  pool.query = async (sql, parametros = []) => {
    consultas.push([sql, parametros]);
    if (/FROM funcoes p LEFT JOIN funcionarios f/.test(sql)) {
      assert.deepEqual(parametros, ['2', null, '10']);
      return { rows: [{ perfil_id: '2', perfil_ativo: true, funcionario_id: null }] };
    }
    if (/INSERT INTO usuarios/.test(sql)) return { rows: [{ id: '8' }] };
    if (/UPDATE usuarios SET cod_usu=COALESCE/.test(sql)) return { rows: [{ cod_usu: '80' }] };
    if (/SELECT id_empresa FROM empresa/.test(sql)) return { rows: [{ id_empresa: '10' }, { id_empresa: '11' }] };
    if (/WITH inseridas AS/.test(sql)) return { rows: [] };
    return { rows: [{ id: '8', nome: 'Maria', email: 'maria@teste.com', cod_emp: '10', cod_usu: '80',
      cod_fun: null, cod_perfil: '2', perfil_codigo: 'PROF', perfil_nome: 'Profissional', perfil_ativo: true,
      empresas: [{ id_empresa: '10' }, { id_empresa: '11' }] }] };
  };
  const resposta = criarResposta();
  await criarUsuario({ query: { cod_emp: '10' }, body: { nome: 'Maria', email: 'maria@teste.com', senha: '123456',
    cod_fun: null, cod_perfil: 2, empresas: [10, 11, '11'] } }, resposta);
  assert.equal(resposta.statusCode, 201);
  const vinculos = consultas.find(([sql]) => /WITH inseridas AS/.test(sql));
  assert.deepEqual(vinculos[1], ['80', ['10', '11']]);
  assert.match(vinculos[0], /ON CONFLICT \(emp_codi,cod_usu\) DO NOTHING/);
  assert.match(vinculos[0], /NOT \(emp_codi=ANY\(\$2::bigint\[\]\)\)/);
  assert.deepEqual(resposta.corpo.usuario.empresas, [{ id_empresa: '10' }, { id_empresa: '11' }]);
});

test('rejeita perfil diferente do perfil do funcionário', async () => {
  pool.query = async () => ({ rows: [{ perfil_id: '2', perfil_ativo: true, funcionario_id: '3', funcionario_ativo: true, funcionario_perfil_id: '4' }] });
  const resposta = criarResposta();
  await criarUsuario({ query: { cod_emp: '10' }, body: { nome: 'Maria', email: 'maria@teste.com', senha: '123456', cod_fun: 3, cod_perfil: 2 } }, resposta);
  assert.equal(resposta.statusCode, 400);
  assert.match(resposta.corpo.mensagem, /mesma função/);
});

test('edita preservando a senha quando ela não é enviada', async () => {
  let chamada = 0;
  pool.query = async (sql, parametros) => {
    chamada += 1;
    if (chamada === 1) return { rows: [{ perfil_id: '2', perfil_ativo: true, funcionario_id: null }] };
    if (chamada === 2) {
      assert.match(sql, /CASE WHEN \$3::text IS NULL THEN senha_hash/);
      assert.match(sql, /CASE WHEN \$4::text IS NULL THEN chave_acesso/);
      assert.equal(parametros[2], null);
      assert.equal(parametros[3], null);
      return { rows: [{ id: '8' }] };
    }
    return { rows: [{ id: '8', nome: 'Maria', email: 'maria@teste.com', cod_emp: '10', cod_fun: null,
      cod_perfil: '2', perfil_codigo: 'PROF', perfil_nome: 'Profissional', perfil_ativo: true }] };
  };
  const resposta = criarResposta();
  await editarUsuario({ query: { cod_emp: '10' }, params: { id: '8' }, body: { nome: 'Maria', email: 'maria@teste.com', cod_fun: null, cod_perfil: 2 } }, resposta);
  assert.equal(resposta.statusCode, 200);
});

test('edita a chave de acesso sem retorná-la na resposta', async () => {
  let chamada = 0;
  pool.query = async (sql, parametros) => {
    chamada += 1;
    if (chamada === 1) return { rows: [{ perfil_id: '2', perfil_ativo: true, funcionario_id: null }] };
    if (chamada === 2) {
      assert.match(sql, /chave_acesso=CASE WHEN \$4::text IS NULL THEN chave_acesso ELSE \$4 END/);
      assert.equal(parametros[3], 'NOVA-CHAVE');
      return { rows: [{ id: '8', cod_usu: '8' }] };
    }
    return { rows: [{ id: '8', nome: 'Maria', email: 'maria@teste.com', cod_emp: '10', cod_usu: '8',
      cod_perfil: '2', perfil_codigo: 'PROF', perfil_nome: 'Profissional', perfil_ativo: true }] };
  };
  const resposta = criarResposta();
  await editarUsuario({ query: { cod_emp: '10' }, params: { id: '8' }, body: {
    nome: 'Maria', email: 'maria@teste.com', cod_fun: null, cod_perfil: 2, chave_acesso: ' NOVA-CHAVE ',
  } }, resposta);
  assert.equal(resposta.statusCode, 200);
  assert.equal('chave_acesso' in resposta.corpo.usuario, false);
});

test('exclui usuário somente dentro da empresa', async () => {
  pool.query = async (sql, parametros) => {
    assert.match(sql, /DELETE FROM usuarios WHERE cod_emp=\$1 AND id=\$2/);
    assert.deepEqual(parametros, ['10', '8']);
    return { rows: [{ id: '8' }] };
  };
  const resposta = criarResposta();
  await excluirUsuario({ headers: sessaoUsuario(1), query: { cod_emp: '10' }, params: { id: '8' } }, resposta);
  assert.equal(resposta.statusCode, 200);
});

test('acesso do usuário pode ser alterado sem permitir a desativação da própria conta', async () => {
  const headers = sessaoUsuario(1);
  let consultas = 0;
  pool.query = async (sql, params) => {
    consultas++;
    assert.match(sql, /UPDATE usuarios SET acesso_ativo/);
    assert.match(sql, /versao_acesso=versao_acesso\+CASE/);
    assert.deepEqual(params, ['8', false]);
    return { rowCount: 1, rows: [{ acesso_ativo: false }] };
  };
  const outro = criarResposta();
  await alterarAcessoUsuario({ headers, params: { id: '8' }, body: { ativo: false } }, outro);
  assert.equal(outro.statusCode, 200);
  assert.equal(outro.corpo.ativo, false);
  const proprio = criarResposta();
  await alterarAcessoUsuario({ headers, params: { id: '1' }, body: { ativo: false } }, proprio);
  assert.equal(proprio.statusCode, 403);
  assert.equal(consultas, 1);
});

test('sessão anterior não recupera acesso quando a conta é reativada', async () => {
  const validar = app.router.stack.find(layer => layer.name === 'validarAcessoSessao').handle;
  pool.query = async () => ({ rows: [{ acesso_ativo: true, versao_acesso: 2 }] });
  const antiga = criarResposta();
  await validar({ path: '/auth/session', headers: sessaoUsuario(8) }, antiga, () => assert.fail('Sessão antiga aceita'));
  assert.equal(antiga.statusCode, 401);
  const nova = criarResposta();
  let liberado = false;
  await validar({ path: '/auth/session', headers: sessaoUsuario(8, 2) }, nova, () => { liberado = true; });
  assert.equal(liberado, true);
});

test('informa corretamente quando o código interno pertence a outro usuário', async () => {
  pool.query = async () => { throw Object.assign(new Error('duplicado'), { code:'23505', constraint:'usuarios_codigo_key' }); };
  const resposta = criarResposta();
  await editarUsuario({ query:{ cod_emp:'10' }, params:{ id:'8' }, body:{ nome:'Maria',email:'maria@teste.com',cod_fun:null,cod_perfil:2 } }, resposta);
  assert.equal(resposta.statusCode, 409);
  assert.equal(resposta.corpo.mensagem, 'Este código interno já pertence a outro usuário.');
});
