const { beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../server/database');
const {
  atualizarEmpresa,
  buscarEmpresa,
  listarEmpresas,
  criarEmpresa,
  excluirEmpresa,
  exigirAdministrador,
} = require('../server/controllers/empresasController');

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
  };
}

function corpoValido() {
  return {
    razao_social: 'Empresa Exemplo Ltda',
    nome_fantasia: 'Empresa Exemplo',
    cnpj: '12.345.678/0001-90',
    inscricao_estadual: '123456789',
    inscricao_municipal: '987654',
    email: 'contato@exemplo.com.br',
    telefone: '(85) 3333-3333',
    celular: '(85) 99999-9999',
    site: 'https://exemplo.com.br',
    cep: '60000-000',
    logradouro: 'Rua Exemplo',
    numero: '100',
    complemento: 'Sala 1',
    bairro: 'Centro',
    cidade: 'Fortaleza',
    estado: 'ce',
    codigo_ibge: '2304400',
    logo_url: 'https://exemplo.com.br/logo.png',
    regime_tributario: 'Simples Nacional',
    observacoes: 'Cadastro revisado',
    chave_pix: 'financeiro@exemplo.com.br',
    ativo: false,
  };
}

async function executar(corpo, idEmpresa = '1') {
  const resposta = criarResposta();
  await atualizarEmpresa({ body: corpo, params: { idEmpresa } }, resposta);
  return resposta;
}

async function executarBusca(idEmpresa = '1') {
  const resposta = criarResposta();
  await buscarEmpresa({ params: { idEmpresa } }, resposta);
  return resposta;
}

test('lista empresas disponíveis para vincular ao usuário', async () => {
  pool.query = async (sql, parametros = []) => {
    assert.match(sql, /SELECT id_empresa,cod_emp,razao_social,nome_fantasia/);
    assert.match(sql, /ORDER BY COALESCE\(nome_fantasia,razao_social\)/);
    assert.deepEqual(parametros, []);
    return { rows: [{ id_empresa: '1', razao_social: 'Empresa Exemplo Ltda', nome_fantasia: 'Empresa Exemplo', ativo: true }] };
  };
  const resposta = criarResposta();
  await listarEmpresas({}, resposta);
  assert.equal(resposta.statusCode, 200);
  assert.equal(resposta.corpo.empresas[0].id_empresa, '1');
});

test('restringe o gerenciamento de empresas ao cod_perfil 1', async () => {
  pool.query = async (sql, parametros) => {
    assert.match(sql, /cod_perfil=1/);
    assert.deepEqual(parametros, ['2']);
    return { rows: [] };
  };
  const resposta = criarResposta();
  let continuou = false;
  await exigirAdministrador({ get: () => '2' }, resposta, () => { continuou = true; });
  assert.equal(resposta.statusCode, 403);
  assert.equal(continuou, false);
});

test('cria empresa e vincula o administrador em uma transação', async () => {
  const consultas = [];
  pool.connect = async () => ({
    release() {},
    async query(sql, parametros = []) {
      consultas.push([sql, parametros]);
      if (/INSERT INTO empresa/.test(sql)) return { rows: [{ id_empresa: '12', razao_social: 'Empresa Exemplo Ltda', imagem: null }] };
      if (/UPDATE usuarios SET cod_usu/.test(sql)) return { rows: [{ cod_usu: '7' }] };
      return { rows: [] };
    },
  });
  const resposta = criarResposta();
  await criarEmpresa({ body: corpoValido(), usuarioAdministrador: { id: '7' } }, resposta);
  assert.equal(resposta.statusCode, 201);
  assert.equal(resposta.corpo.empresa.id_empresa, '12');
  assert.ok(consultas.some(([sql, valores]) => /INSERT INTO usuario_empresas/.test(sql)
    && valores[0] === '12' && valores[1] === '7'));
  assert.equal(consultas.at(-1)[0], 'COMMIT');
});

test('impede excluir empresa com dados vinculados', async () => {
  const consultas = [];
  pool.connect = async () => ({
    release() {},
    async query(sql, parametros = []) {
      consultas.push([sql, parametros]);
      if (/AS possui_vinculos/.test(sql)) return { rows: [{ possui_vinculos: true }] };
      return { rows: [] };
    },
  });
  const resposta = criarResposta();
  await excluirEmpresa({ params: { idEmpresa: '12' } }, resposta);
  assert.equal(resposta.statusCode, 409);
  assert.ok(consultas.some(([sql]) => sql === 'ROLLBACK'));
  assert.equal(consultas.some(([sql]) => /DELETE FROM empresa/.test(sql)), false);
});

test('busca uma empresa pelo identificador', async () => {
  const empresa = {
    id_empresa: '1',
    razao_social: 'Empresa Exemplo Ltda',
    cnpj: '12345678000190',
    ativo: true,
  };

  pool.query = async (sql, parametros) => {
    assert.match(sql, /FROM empresa/);
    assert.match(sql, /chave_pix/);
    assert.match(sql, /WHERE id_empresa = \$1/);
    assert.deepEqual(parametros, ['1']);
    return { rows: [empresa] };
  };

  const resposta = await executarBusca();
  assert.equal(resposta.statusCode, 200);
  assert.deepEqual(resposta.corpo, { sucesso: true, empresa });
});

test('retorna 404 ao buscar uma empresa inexistente', async () => {
  const resposta = await executarBusca('999');
  assert.equal(resposta.statusCode, 404);
  assert.equal(resposta.corpo.mensagem, 'Empresa não encontrada.');
});

test('rejeita identificador inválido na busca', async () => {
  const resposta = await executarBusca('abc');
  assert.equal(resposta.statusCode, 400);
});

test('rejeita identificador inválido', async () => {
  const resposta = await executar(corpoValido(), 'abc');
  assert.equal(resposta.statusCode, 400);
  assert.equal(resposta.corpo.mensagem, 'idEmpresa inválido.');
});

test('valida os campos obrigatórios e formatos', async () => {
  const resposta = await executar({
    razao_social: '',
    cnpj: '123',
    cep: '600',
    estado: 'Ceará',
    codigo_ibge: 'abc',
    email: 'email-invalido',
    ativo: 'true',
  });

  assert.equal(resposta.statusCode, 400);
  assert.ok(resposta.corpo.erros.length >= 7);
});

test('rejeita chave Pix acima de 255 caracteres', async () => {
  const corpo = corpoValido();
  corpo.chave_pix = 'x'.repeat(256);
  const resposta = await executar(corpo);
  assert.equal(resposta.statusCode, 400);
  assert.ok(resposta.corpo.erros.includes('chave_pix deve ter no máximo 255 caracteres.'));
});

test('aceita empresa sem CNPJ e envia null ao PostgreSQL', async () => {
  pool.query = async (sql, parametros) => {
    assert.match(sql, /^UPDATE empresa/m);
    assert.equal(parametros[2], null);
    return { rows: [{ id_empresa: '1', razao_social: 'Empresa Exemplo Ltda', cnpj: null }] };
  };
  const resposta = await executar({ ...corpoValido(), cnpj: '' });
  assert.equal(resposta.statusCode, 200);
  assert.equal(resposta.corpo.empresa.cnpj, null);
});

test('atualiza todos os campos e normaliza documentos e UF', async () => {
  const empresaRetornada = { id_empresa: '7', ...corpoValido() };

  pool.query = async (sql, parametros) => {
    assert.match(sql, /^UPDATE empresa/m);
    assert.match(sql, /data_atualizacao = CURRENT_TIMESTAMP/);
    assert.match(sql, /chave_pix = \$21/);
    assert.match(sql, /CASE WHEN \$23 THEN \$24::bytea ELSE imagem END/);
    assert.match(sql, /WHERE id_empresa = \$25/);
    assert.match(sql, /RETURNING \*/);
    assert.equal(parametros.length, 25);
    assert.equal(parametros[0], 'Empresa Exemplo Ltda');
    assert.equal(parametros[2], '12345678000190');
    assert.equal(parametros[9], '60000000');
    assert.equal(parametros[15], 'CE');
    assert.equal(parametros[20], 'financeiro@exemplo.com.br');
    assert.equal(parametros[21], false);
    assert.equal(parametros[22], false);
    assert.equal(parametros[23], null);
    assert.equal(parametros[24], '7');
    return { rows: [empresaRetornada] };
  };

  const resposta = await executar(corpoValido(), '7');
  assert.equal(resposta.statusCode, 200);
  assert.equal(resposta.corpo.sucesso, true);
  assert.deepEqual(resposta.corpo.empresa, empresaRetornada);
});

test('grava imagem da empresa no bytea e devolve data URL', async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
  const imagem = `data:image/png;base64,${png.toString('base64')}`;
  pool.query = async (sql, parametros) => {
    assert.match(sql, /imagem = CASE/);
    assert.equal(parametros[22], true);
    assert.ok(Buffer.isBuffer(parametros[23]));
    return { rows: [{ id_empresa: '1', imagem: parametros[23] }] };
  };
  const resposta = await executar({ ...corpoValido(), imagem });
  assert.equal(resposta.statusCode, 200);
  assert.equal(resposta.corpo.empresa.imagem, imagem);
});

test('busca converte a imagem bytea da empresa em data URL', async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  pool.query = async () => ({ rows: [{ id_empresa: '1', imagem: png }] });
  const resposta = await executarBusca();
  assert.equal(resposta.corpo.empresa.imagem, `data:image/png;base64,${png.toString('base64')}`);
});

test('rejeita formato de imagem não permitido', async () => {
  const resposta = await executar({ ...corpoValido(), imagem: 'data:image/svg+xml;base64,PHN2Zz4=' });
  assert.equal(resposta.statusCode, 400);
  assert.match(resposta.corpo.erros.join(' '), /PNG, JPEG, WEBP ou GIF/);
});

test('retorna 404 quando a empresa não existe', async () => {
  const resposta = await executar(corpoValido(), '999');
  assert.equal(resposta.statusCode, 404);
});

test('retorna conflito quando o CNPJ já pertence a outra empresa', async () => {
  pool.query = async () => {
    const erro = new Error('unique violation');
    erro.code = '23505';
    throw erro;
  };

  const resposta = await executar(corpoValido());
  assert.equal(resposta.statusCode, 409);
});
