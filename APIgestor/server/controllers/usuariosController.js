const pool = require('../database');
const { criarSessao, obterSessao, excluirSessao } = require('../session');

async function consultarSenhaUsuario(req, res) {
  try {
    const sessao = obterSessao(req);
    if (!sessao?.usuario) falhar('Sessão não encontrada.', 401);
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const usuarioId = id(req.params.id, 'id');
    const administrador = await pool.query(
      `SELECT 1 FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil
       WHERE u.id=$1 AND (u.cod_perfil=1 OR f.cod_fun::text IN ('0','1')
       OR UPPER(COALESCE(f.nome,''))='ADMINISTRADOR')
       AND (u.cod_emp=$2 OR EXISTS
       (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$2))`,
      [sessao.usuario.id, empresa],
    );
    if (!administrador.rowCount) falhar('Somente administradores da empresa podem consultar a senha.', 403);
    const resultado = await pool.query(
      `SELECT senha_hash FROM usuarios u WHERE u.id=$1 AND (u.cod_emp=$2 OR EXISTS
       (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$2))`,
      [usuarioId, empresa],
    );
    if (!resultado.rowCount) falhar('Usuário não encontrado nesta empresa.', 404);
    const senha = resultado.rows[0].senha_hash;
    if (!senha || /^\$2[aby]\$|^\$argon2/i.test(senha)) falhar('A senha armazenada não pode ser exibida. Cadastre uma nova senha.', 409);
    res.set('Cache-Control', 'no-store, private');
    return res.json({ sucesso: true, senha });
  } catch (erro) { return responderErro(res, erro); }
}

function falhar(mensagem, status = 400) { throw Object.assign(new Error(mensagem), { status }); }
function id(valor, campo, opcional = false) {
  if (opcional && (valor === undefined || valor === null || valor === '')) return null;
  if (!['string', 'number'].includes(typeof valor) || (typeof valor === 'number' && !Number.isSafeInteger(valor))
    || !/^[1-9]\d*$/.test(String(valor)) || BigInt(valor) > 9223372036854775807n) {
    falhar(`${campo} deve ser um inteiro positivo válido.`);
  }
  return String(valor);
}
function texto(valor, campo, limite, obrigatorio = false) {
  if ((valor === undefined || valor === null) && !obrigatorio) return null;
  if (typeof valor !== 'string' || (obrigatorio && !valor.trim()) || valor.trim().length > limite) falhar(`${campo} inválido.`);
  return valor.trim() || null;
}
function normalizarEmail(valor) {
  return texto(valor, 'email ou login', 150, true).toLowerCase();
}

function booleano(valor, campo) {
  if (typeof valor !== 'boolean') falhar(`${campo} deve ser verdadeiro ou falso.`);
  return valor;
}

function normalizarPermissoes(valor) {
  if (!Array.isArray(valor)) falhar('permissoes deve ser uma lista.');
  const telas = new Set();
  return valor.map((permissao, indice) => {
    if (!permissao || typeof permissao !== 'object' || Array.isArray(permissao)) falhar(`permissoes[${indice}] inválida.`);
    const codTela = id(permissao.cod_tela, `permissoes[${indice}].cod_tela`);
    if (telas.has(codTela)) falhar(`A tela ${codTela} foi informada mais de uma vez.`);
    telas.add(codTela);
    const inserir = booleano(permissao.inserir ?? false, `permissoes[${indice}].inserir`);
    const editar = booleano(permissao.editar ?? false, `permissoes[${indice}].editar`);
    const excluir = booleano(permissao.excluir ?? false, `permissoes[${indice}].excluir`);
    return { codTela, visualizar: booleano(permissao.visualizar ?? false, `permissoes[${indice}].visualizar`) || inserir || editar || excluir,
      inserir, editar, excluir };
  });
}

async function consultarPermissoes(codUsu, codEmp, executor = pool) {
  const valores = codUsu === null ? [codEmp] : [codEmp, codUsu];
  const filtroUsuario = codUsu === null ? '' : ' AND up.cod_usu=$2';
  const resultado = await executor.query(
    `SELECT DISTINCT ON (up.cod_usu,up.cod_tela)
            up.id,up.cod_usu,up.cod_tela,t.cod_tela AS codigo_tela,
            COALESCE(up.visualizar,false) AS visualizar,COALESCE(up.inserir,false) AS inserir,
            COALESCE(up.editar,false) AS editar,COALESCE(up.excluir,false) AS excluir
       FROM usuarios_permissoes up INNER JOIN telas t ON t.id=up.cod_tela
      WHERE (up.cod_emp=$1 OR up.cod_emp IS NULL) AND (t.cod_emp=$1 OR t.cod_emp IS NULL)${filtroUsuario}
      ORDER BY up.cod_usu,up.cod_tela,up.id DESC`, valores,
  );
  return resultado.rows;
}

async function listarPermissoes(req, res) {
  try {
    const codEmp = id(req.query.cod_emp, 'cod_emp');
    const codUsu = req.query.cod_usu == null ? null : id(req.query.cod_usu, 'cod_usu');
    const [telas, permissoes] = await Promise.all([
      pool.query(`SELECT DISTINCT ON (cod_tela) id,cod_usu,cod_tela,cod_emp FROM telas
                   WHERE cod_emp=$1 OR cod_emp IS NULL
                   ORDER BY cod_tela,(cod_emp=$1) DESC,id`, [codEmp]),
      consultarPermissoes(codUsu, codEmp),
    ]);
    return res.json({ sucesso: true, telas: telas.rows, permissoes });
  } catch (erro) { return responderErro(res, erro); }
}

async function salvarPermissoes(req, res) {
  let client;
  try {
    const codUsu = id(req.params.codUsu, 'cod_usu');
    const codEmp = id(req.query.cod_emp, 'cod_emp');
    const permissoes = normalizarPermissoes(req.body?.permissoes);
    client = await pool.connect();
    await client.query('BEGIN');
    const usuario = await client.query(
      `SELECT id FROM usuarios WHERE cod_usu=$1 AND (cod_emp=$2 OR EXISTS
        (SELECT 1 FROM usuario_empresas WHERE cod_usu=$1 AND emp_codi=$2))`, [codUsu, codEmp],
    );
    if (!usuario.rows.length) falhar('Usuário não encontrado nesta empresa.', 404);
    if (permissoes.length) {
      const telas = await client.query(
        'SELECT id FROM telas WHERE id=ANY($1::integer[]) AND (cod_emp=$2 OR cod_emp IS NULL)',
        [permissoes.map(permissao => permissao.codTela), codEmp],
      );
      if (telas.rows.length !== permissoes.length) falhar('Uma ou mais telas não foram encontradas.');
    }
    await client.query(
      'DELETE FROM usuarios_permissoes WHERE cod_usu=$1 AND (cod_emp=$2 OR cod_emp IS NULL)',
      [codUsu, codEmp],
    );
    for (const permissao of permissoes) {
      await client.query(
        `INSERT INTO usuarios_permissoes (cod_usu,cod_tela,visualizar,inserir,editar,excluir,cod_emp)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [codUsu, permissao.codTela, permissao.visualizar, permissao.inserir, permissao.editar, permissao.excluir, codEmp],
      );
    }
    await client.query('COMMIT');
    return res.json({ sucesso: true, mensagem: 'Permissões do usuário atualizadas com sucesso.',
      permissoes: await consultarPermissoes(codUsu, codEmp) });
  } catch (erro) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    return responderErro(res, erro);
  } finally { if (client) client.release(); }
}

const consultaUsuarios = `SELECT u.id,u.nome,u.email,u.cod_emp,u.cod_usu,u.cod_perfil,u.codigo,u.criado_em,
  u.acesso_ativo,
  f.id AS funcionario_id,f.nome AS funcionario_nome,f.ativo AS funcionario_ativo,
  p.cod_fun AS perfil_codigo,p.nome AS perfil_nome,p.ativo AS perfil_ativo,
  COALESCE((SELECT json_agg(json_build_object('id_empresa',e.id_empresa,'nome_fantasia',e.nome_fantasia,
                    'razao_social',e.razao_social,'ativo',e.ativo) ORDER BY COALESCE(e.nome_fantasia,e.razao_social))
              FROM empresa e
             WHERE (u.cod_usu IS NOT NULL AND EXISTS
                    (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=e.id_empresa))
                OR (e.id_empresa=u.cod_emp AND NOT EXISTS
                    (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu))),
           '[]'::json) AS empresas
  FROM usuarios u LEFT JOIN funcionarios f ON f.cod_usu=u.cod_usu AND f.cod_emp=$1
  LEFT JOIN funcoes p ON p.id=u.cod_perfil`;

function serializarUsuario(usuario) {
  return { id: usuario.id, nome: usuario.nome, email: usuario.email, cod_emp: usuario.cod_emp, cod_usu: usuario.cod_usu,
    codigo: usuario.codigo || null, criado_em: usuario.criado_em, acesso_ativo: usuario.acesso_ativo !== false,
    empresas: Array.isArray(usuario.empresas) ? usuario.empresas : [],
    funcionario: usuario.funcionario_id == null ? null : { id: usuario.funcionario_id, nome: usuario.funcionario_nome, ativo: usuario.funcionario_ativo },
    perfil: usuario.cod_perfil == null ? null : { id: usuario.cod_perfil, cod_fun: usuario.perfil_codigo,
      nome: usuario.perfil_nome, ativo: usuario.perfil_ativo } };
}
function responderErro(res, erro) {
  if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
  if (erro.code === '23505') {
    if (erro.constraint === 'usuarios_email_key') return res.status(409).json({ sucesso: false, mensagem: 'Este e-mail já pertence a outro usuário.' });
    if (erro.constraint === 'usuarios_codigo_key') return res.status(409).json({ sucesso: false, mensagem: 'Este código interno já pertence a outro usuário.' });
    if (erro.constraint === 'pk_usuario_empresas') return res.status(409).json({ sucesso: false, mensagem: 'Esta empresa já está vinculada ao usuário.' });
    return res.status(409).json({ sucesso: false, mensagem: 'Já existe outro cadastro com um dos dados informados.' });
  }
  if (erro.code === '23503') return res.status(409).json({ sucesso: false, mensagem: 'Empresa, função ou funcionário vinculado não existe.' });
  console.error('Erro em usuários:', erro);
  return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
}
async function consultarVinculos(funcionarioId, codPerfil, empresa) {
  if (codPerfil === null) return;
  const resultado = await pool.query(
    `SELECT p.id AS perfil_id,p.ativo AS perfil_ativo,f.id AS funcionario_id,
            f.ativo AS funcionario_ativo,f.cod_perfil AS funcionario_perfil_id
       FROM funcoes p LEFT JOIN funcionarios f ON f.id=$2 AND f.cod_emp=$3
      WHERE p.id=$1 AND (p.cod_emp=$3 OR p.cod_emp IS NULL)`, [codPerfil, funcionarioId, empresa],
  );
  const vinculo = resultado.rows[0];
  if (!vinculo) falhar('Função não encontrada.', 404);
  if (vinculo.perfil_ativo === false) falhar('A função selecionada está inativa.');
  if (funcionarioId !== null) {
    if (!vinculo.funcionario_id) falhar('Funcionário não encontrado.', 404);
    if (vinculo.funcionario_ativo === false) falhar('O funcionário selecionado está inativo.');
    if (String(vinculo.funcionario_perfil_id || '') !== String(codPerfil)) {
      falhar('A função do usuário deve ser a mesma função vinculada ao funcionário.');
    }
  }
}
async function buscarUsuario(empresa, usuario) {
  const resultado = await pool.query(`${consultaUsuarios} WHERE u.id=$2 AND (u.cod_emp=$1 OR EXISTS
    (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1))`, [empresa, usuario]);
  return resultado.rows[0] ? serializarUsuario(resultado.rows[0]) : null;
}
async function listarUsuarios(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const resultado = await pool.query(
      `${consultaUsuarios} WHERE u.cod_emp=$1 OR (u.cod_usu IS NOT NULL AND EXISTS
        (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1))
       ORDER BY u.nome,u.id`, [empresa],
    );
    return res.json({ sucesso: true, usuarios: resultado.rows.map(serializarUsuario) });
  } catch (erro) { return responderErro(res, erro); }
}
async function consultarPreferenciaNotificacoes(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const usuarioId = id(req.params.id, 'id');
    const resultado = await pool.query(
      `SELECT receber_notificacoes FROM usuarios u
        WHERE u.id=$2 AND (u.cod_emp=$1 OR EXISTS
          (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1))`,
      [empresa, usuarioId],
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Usuário não encontrado nesta empresa.' });
    return res.json({ sucesso: true, receber_notificacoes: resultado.rows[0].receber_notificacoes === true });
  } catch (erro) { return responderErro(res, erro); }
}
async function atualizarPreferenciaNotificacoes(req, res) {
  try {
    const empresa = id(req.query.cod_emp ?? req.body?.cod_emp, 'cod_emp');
    const usuarioId = id(req.params.id, 'id');
    if (typeof req.body?.receber_notificacoes !== 'boolean') falhar('receber_notificacoes deve ser verdadeiro ou falso.');
    const resultado = await pool.query(
      `UPDATE usuarios u SET receber_notificacoes=$3
        WHERE u.id=$2 AND (u.cod_emp=$1 OR EXISTS
          (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1))
        RETURNING receber_notificacoes`,
      [empresa, usuarioId, req.body.receber_notificacoes],
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Usuário não encontrado nesta empresa.' });
    return res.json({ sucesso: true, receber_notificacoes: resultado.rows[0].receber_notificacoes });
  } catch (erro) { return responderErro(res, erro); }
}
async function listarFuncoes(req, res) {
  try {
    const resultado = await pool.query(
      'SELECT id,cod_fun,nome,descricao,ativo FROM funcoes WHERE cod_emp=$1 OR cod_emp IS NULL ORDER BY nome,id',
      [id(req.query.cod_emp, 'cod_emp')],
    );
    return res.json({ sucesso: true, funcoes: resultado.rows });
  } catch (erro) { return responderErro(res, erro); }
}
function dados(body, editar = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) falhar('Envie um objeto JSON.');
  const senha = body.senha === undefined && editar ? null : texto(body.senha, 'senha', 255, true);
  const chaveAcesso = body.chave_acesso === undefined || body.chave_acesso === ''
    ? null : texto(body.chave_acesso, 'chave_acesso', 255, true);
  let empresas = null;
  if (body.empresas !== undefined) {
    if (!Array.isArray(body.empresas) || !body.empresas.length) falhar('Selecione pelo menos uma empresa.');
    empresas = [...new Set(body.empresas.map((empresa, indice) => id(empresa, `empresas[${indice}]`)))];
  }
  return { nome: texto(body.nome, 'nome', 150, true), email: normalizarEmail(body.email), senha, chaveAcesso,
    funcionarioId: id(body.funcionario_id ?? body.cod_fun, 'funcionario_id', true), codPerfil: id(body.cod_perfil, 'cod_perfil', true),
    codigo: texto(body.codigo, 'codigo', 100), empresas };
}

async function salvarEmpresasUsuario(codUsu, empresas) {
  const existentes = await pool.query('SELECT id_empresa FROM empresa WHERE id_empresa=ANY($1::bigint[])', [empresas]);
  if (existentes.rows.length !== empresas.length) falhar('Uma ou mais empresas selecionadas não existem.', 404);
  await pool.query(
    `WITH inseridas AS (
       INSERT INTO usuario_empresas (emp_codi,cod_usu)
       SELECT empresa,$1 FROM unnest($2::bigint[]) AS empresa
       ON CONFLICT (emp_codi,cod_usu) DO NOTHING
     )
     DELETE FROM usuario_empresas
      WHERE cod_usu=$1 AND NOT (emp_codi=ANY($2::bigint[]))`,
    [codUsu, empresas],
  );
}
async function criarUsuario(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const usuario = dados(req.body);
    await consultarVinculos(usuario.funcionarioId, usuario.codPerfil, empresa);
    if (usuario.funcionarioId !== null) {
      const existente = await pool.query(
        `SELECT u.id FROM usuarios u INNER JOIN funcionarios f ON f.cod_usu=u.cod_usu
          WHERE f.cod_emp=$1 AND f.id=$2 LIMIT 1`, [empresa, usuario.funcionarioId],
      );
      if (existente.rows.length) falhar('Este funcionário já está vinculado a outro usuário.', 409);
    }
    const resultado = await pool.query(
      `INSERT INTO usuarios (nome,email,senha_hash,chave_acesso,cod_perfil,codigo,cod_emp,criado_em)
       VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_TIMESTAMP) RETURNING id`,
      [usuario.nome, usuario.email, usuario.senha, usuario.chaveAcesso, usuario.codPerfil, usuario.codigo, empresa],
    );
    const identidade = await pool.query('UPDATE usuarios SET cod_usu=COALESCE(cod_usu,id) WHERE id=$1 RETURNING cod_usu', [resultado.rows[0].id]);
    const codUsu = String(identidade.rows[0].cod_usu);
    if (usuario.funcionarioId !== null) {
      const vinculado = await pool.query(
        'UPDATE funcionarios SET cod_usu=$1,atualizado_em=CURRENT_TIMESTAMP WHERE id=$2 AND cod_emp=$3 RETURNING id',
        [codUsu, usuario.funcionarioId, empresa],
      );
      if (!vinculado.rows.length) falhar('Funcionário não encontrado.', 404);
    }
    if (usuario.empresas) await salvarEmpresasUsuario(codUsu, usuario.empresas);
    return res.status(201).json({ sucesso: true, mensagem: 'Usuário criado com sucesso.',
      usuario: await buscarUsuario(empresa, resultado.rows[0].id) });
  } catch (erro) { return responderErro(res, erro); }
}
async function editarUsuario(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const usuarioId = id(req.params.id, 'id');
    const usuario = dados(req.body, true);
    const atual = await pool.query(
      `SELECT cod_perfil FROM usuarios u WHERE u.id=$1 AND (u.cod_emp=$2 OR EXISTS
        (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$2))`,
      [usuarioId, empresa],
    );
    if (!atual.rowCount) return res.status(404).json({ sucesso: false, mensagem: 'Usuário não encontrado.' });
    const perfilMantido=usuario.codPerfil!==null&&String(atual.rows[0].cod_perfil)===String(usuario.codPerfil);
    if (!perfilMantido) await consultarVinculos(usuario.funcionarioId, usuario.codPerfil, empresa);
    else if (usuario.funcionarioId!==null) {
      const funcionario=await pool.query('SELECT cod_perfil,ativo FROM funcionarios WHERE id=$1 AND cod_emp=$2', [usuario.funcionarioId,empresa]);
      if (!funcionario.rowCount||funcionario.rows[0].ativo===false||String(funcionario.rows[0].cod_perfil||'')!==String(usuario.codPerfil))
        falhar('O funcionário deve estar ativo e possuir a mesma função do usuário.', 400);
    }
    if (usuario.funcionarioId !== null) {
      const existente = await pool.query(
        `SELECT u.id FROM usuarios u INNER JOIN funcionarios f ON f.cod_usu=u.cod_usu
          WHERE f.cod_emp=$1 AND f.id=$2 AND u.id<>$3 LIMIT 1`, [empresa, usuario.funcionarioId, usuarioId],
      );
      if (existente.rows.length) falhar('Este funcionário já está vinculado a outro usuário.', 409);
    }
    const resultado = await pool.query(
      `UPDATE usuarios SET nome=$1,email=$2,senha_hash=CASE WHEN $3::text IS NULL THEN senha_hash ELSE $3 END,
         chave_acesso=CASE WHEN $4::text IS NULL THEN chave_acesso ELSE $4 END,
         cod_perfil=$5,codigo=COALESCE($6,codigo) WHERE id=$8 AND (cod_emp=$7 OR EXISTS
           (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=usuarios.cod_usu AND ue.emp_codi=$7))
         RETURNING id,cod_usu`,
      [usuario.nome, usuario.email, usuario.senha, usuario.chaveAcesso, usuario.codPerfil, usuario.codigo, empresa, usuarioId],
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Usuário não encontrado.' });
    let codUsu = resultado.rows[0].cod_usu;
    if (codUsu == null) {
      const identidade = await pool.query('UPDATE usuarios SET cod_usu=id WHERE id=$1 RETURNING cod_usu', [usuarioId]);
      codUsu = identidade.rows[0].cod_usu;
    }
    await pool.query(
      `UPDATE funcionarios SET cod_usu=NULL,atualizado_em=CURRENT_TIMESTAMP
        WHERE cod_emp=$1 AND cod_usu=$2 AND ($3::bigint IS NULL OR id<>$3)`,
      [empresa, codUsu, usuario.funcionarioId],
    );
    if (usuario.funcionarioId !== null) {
      const vinculado = await pool.query(
        'UPDATE funcionarios SET cod_usu=$1,atualizado_em=CURRENT_TIMESTAMP WHERE id=$2 AND cod_emp=$3 RETURNING id',
        [codUsu, usuario.funcionarioId, empresa],
      );
      if (!vinculado.rows.length) falhar('Funcionário não encontrado.', 404);
    }
    if (usuario.empresas) {
      await salvarEmpresasUsuario(String(codUsu), usuario.empresas);
    }
    return res.json({ sucesso: true, mensagem: 'Usuário atualizado com sucesso.', usuario: await buscarUsuario(empresa, usuarioId) });
  } catch (erro) { return responderErro(res, erro); }
}
async function alterarAcessoUsuario(req, res) {
  try {
    const usuarioId = id(req.params.id, 'id');
    const administrador = obterSessao(req)?.usuario;
    if (!administrador) falhar('Sessão não encontrada.', 401);
    const ativo = req.body?.ativo;
    if (typeof ativo !== 'boolean') falhar('Informe se o acesso deve ficar ativo.');
    if (String(administrador.id) === String(usuarioId)) falhar('Você não pode alterar o acesso da própria conta em uso.', 403);
    const result = await pool.query(
      `UPDATE usuarios SET acesso_ativo=$2,
         versao_acesso=versao_acesso+CASE WHEN acesso_ativo<>$2 THEN 1 ELSE 0 END
       WHERE id=$1 RETURNING acesso_ativo`, [usuarioId, ativo],
    );
    if (!result.rowCount) falhar('Usuário não encontrado.', 404);
    return res.json({ sucesso: true, ativo: result.rows[0].acesso_ativo });
  } catch (erro) {
    if (erro.code === '42703') return res.status(503).json({ mensagem: 'Atualize o banco com database/usuarios_acesso_ativo.sql.' });
    return responderErro(res, erro);
  }
}
async function excluirUsuario(req, res) {
  try {
    const usuarioId = id(req.params.id, 'id');
    const administrador = obterSessao(req)?.usuario;
    if (!administrador) falhar('Sessão não encontrada.', 401);
    if (String(administrador.id) === String(usuarioId)) falhar('Você não pode excluir a própria conta em uso.', 403);
    const resultado = await pool.query(
      `WITH removido AS (DELETE FROM usuarios WHERE cod_emp=$1 AND id=$2 RETURNING id,cod_usu),
       desvinculados AS (
         UPDATE funcionarios SET cod_usu=NULL,atualizado_em=CURRENT_TIMESTAMP
          WHERE cod_emp=$1 AND cod_usu IN (SELECT cod_usu FROM removido WHERE cod_usu IS NOT NULL)
       ) SELECT id FROM removido`,
      [id(req.query.cod_emp, 'cod_emp'), usuarioId]);
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Usuário não encontrado.' });
    return res.json({ sucesso: true, mensagem: 'Usuário excluído com sucesso.', id: resultado.rows[0].id });
  } catch (erro) { return responderErro(res, erro); }
}
async function login(req, res) {
  const corpo = req.body || {};
  const loginEmail = String(corpo.email || corpo.gmail || '').trim().toLowerCase();
  const senha = String(corpo.senha || '');
  const chaveAcesso = String(corpo.chave_acesso || '').trim();
  const loginPorChave = Boolean(chaveAcesso);
  if (loginPorChave && chaveAcesso.length > 255) return res.status(400).json({ sucesso: false, mensagem: 'Chave de acesso inválida.' });
  if (!loginPorChave && (!loginEmail || !senha)) return res.status(400).json({ sucesso: false, mensagem: 'Informe o email e a senha.' });
  try {
    const filtro = loginPorChave ? 'u.chave_acesso=$1' : 'LOWER(u.email)=$1 AND u.senha_hash=$2';
    const parametros = loginPorChave ? [chaveAcesso] : [loginEmail, senha];
    const resultado = await pool.query(
      `SELECT u.id,u.nome,u.email,u.cod_emp,u.cod_usu,p.id AS perfil_id,p.cod_fun,
              u.versao_acesso,
              p.nome AS nome_perfil,f.id AS funcionario_id,f.nome AS funcionario_nome,
              COALESCE((SELECT json_agg(json_build_object('id_empresa',e.id_empresa,'nome_fantasia',e.nome_fantasia,
                                'razao_social',e.razao_social,'ativo',e.ativo) ORDER BY COALESCE(e.nome_fantasia,e.razao_social))
                          FROM empresa e
                         WHERE (u.cod_usu IS NOT NULL AND EXISTS
                                (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=e.id_empresa))
                            OR (e.id_empresa=u.cod_emp AND NOT EXISTS
                                (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu))),
                       '[]'::json) AS empresas
         FROM usuarios u LEFT JOIN funcoes p ON p.id=u.cod_perfil AND (p.cod_emp=u.cod_emp OR p.cod_emp IS NULL)
         LEFT JOIN funcionarios f ON f.cod_usu=u.cod_usu AND f.cod_emp=u.cod_emp
        WHERE (${filtro}) AND u.acesso_ativo LIMIT 1`, parametros,
    );
    const usuario = resultado.rows[0];
    if (!usuario) return res.status(401).json({ sucesso: false, mensagem: loginPorChave ? 'Chave de acesso inválida.' : 'Email ou senha inválidos.' });
    const permissoes = await consultarPermissoes(String(usuario.cod_usu), String(usuario.cod_emp));
    const usuarioAutenticado = { id: usuario.id, nome: usuario.nome, email: usuario.email, versao_acesso: usuario.versao_acesso,
      cod_emp: usuario.cod_emp, cod_usu: usuario.cod_usu, empresas: usuario.empresas || [], funcionario: usuario.funcionario_id == null ? null : { id: usuario.funcionario_id, nome: usuario.funcionario_nome },
      perfil: { id: usuario.perfil_id, cod_fun: usuario.cod_fun, nome: usuario.nome_perfil }, permissoes };
    criarSessao(res, usuarioAutenticado, corpo.conectarAutomaticamente === true || corpo.rememberMe === true);
    return res.json({ sucesso: true, usuario: usuarioAutenticado });
  } catch (erro) { return responderErro(res, erro); }
}

async function consultarSessao(req, res) {
  const sessao = obterSessao(req);
  if (!sessao) return res.status(401).json({ sucesso: false, mensagem: 'Sessão não encontrada.' });
  const usuario = sessao.usuario;
  return res.json({ sucesso: true, user: { id: usuario.id, name: usuario.nome, email: usuario.email,
    access: usuario.perfil?.nome || 'Consulta', companyId: usuario.cod_emp,
    companyIds: (usuario.empresas || []).map(empresa => empresa.id_empresa), profileId: usuario.perfil?.id,
    profileCode: usuario.perfil?.cod_fun, userCode: usuario.cod_usu,
    employeeId: usuario.funcionario?.id, permissoes: usuario.permissoes || [] } });
}
async function logout(req, res) {
  excluirSessao(req, res);
  return res.json({ sucesso: true });
}

module.exports = { consultarSenhaUsuario, login, listarUsuarios, listarFuncoes, listarPermissoes, salvarPermissoes,
  criarUsuario, editarUsuario, excluirUsuario, alterarAcessoUsuario, consultarPreferenciaNotificacoes, atualizarPreferenciaNotificacoes, consultarSessao, logout };
