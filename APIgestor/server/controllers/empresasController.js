const pool = require('../database');

const CAMPOS_TEXTO = {
  razao_social: 200,
  nome_fantasia: 200,
  cnpj: null,
  inscricao_estadual: 20,
  inscricao_municipal: 20,
  email: 150,
  telefone: 20,
  celular: 20,
  site: 200,
  cep: null,
  logradouro: 200,
  numero: 20,
  complemento: 100,
  bairro: 100,
  cidade: 100,
  estado: 2,
  codigo_ibge: null,
  logo_url: null,
  regime_tributario: 50,
  observacoes: null,
  chave_pix: 255,
};
const LIMITE_IMAGEM = 5 * 1024 * 1024;
const TIPOS_IMAGEM = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

function tipoImagem(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 4).toString() === 'GIF8') return 'image/gif';
  if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return 'application/octet-stream';
}

function imagemParaBuffer(valor) {
  if (valor === undefined) return undefined;
  if (valor === null || valor === '') return null;
  if (typeof valor !== 'string') throw new Error('imagem deve ser uma imagem válida em Base64.');
  const correspondencia = valor.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!correspondencia || !TIPOS_IMAGEM.has(correspondencia[1])) {
    throw new Error('imagem deve ser PNG, JPEG, WEBP ou GIF.');
  }
  const buffer = Buffer.from(correspondencia[2], 'base64');
  if (!buffer.length || buffer.length > LIMITE_IMAGEM) throw new Error('imagem deve possuir no máximo 5 MB.');
  if (tipoImagem(buffer) !== correspondencia[1]) throw new Error('O conteúdo do arquivo não corresponde ao formato da imagem.');
  return buffer;
}

function serializarEmpresa(empresa) {
  if (!empresa || !Buffer.isBuffer(empresa.imagem)) return empresa;
  return { ...empresa, imagem: `data:${tipoImagem(empresa.imagem)};base64,${empresa.imagem.toString('base64')}` };
}

function textoObrigatorio(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

function textoOpcional(valor) {
  if (valor === undefined || valor === null) return null;
  const texto = String(valor).trim();
  return texto || null;
}

function somenteDigitosFormatados(valor, caracteresPermitidos) {
  const texto = textoObrigatorio(valor);
  const formato = new RegExp(`^[0-9${caracteresPermitidos}]+$`);
  if (!formato.test(texto)) return '';
  return texto.replace(/\D/g, '');
}

function validarEmpresa(corpo) {
  const erros = [];
  const empresa = {};

  for (const [campo, limite] of Object.entries(CAMPOS_TEXTO)) {
    empresa[campo] = textoOpcional(corpo[campo]);
    if (limite && empresa[campo] && empresa[campo].length > limite) {
      erros.push(`${campo} deve ter no máximo ${limite} caracteres.`);
    }
  }

  empresa.razao_social = textoObrigatorio(corpo.razao_social);
  const cnpjInformado = corpo.cnpj !== undefined && corpo.cnpj !== null && String(corpo.cnpj).trim() !== '';
  empresa.cnpj = cnpjInformado ? somenteDigitosFormatados(corpo.cnpj, '.\\/\\-\\s') : null;
  empresa.cep = corpo.cep == null || corpo.cep === ''
    ? null
    : somenteDigitosFormatados(corpo.cep, '\\-\\s');
  empresa.codigo_ibge = corpo.codigo_ibge == null || corpo.codigo_ibge === ''
    ? null
    : textoObrigatorio(corpo.codigo_ibge);
  empresa.estado = empresa.estado ? empresa.estado.toUpperCase() : null;

  if (!empresa.razao_social) erros.push('razao_social é obrigatório.');
  if (cnpjInformado && (!empresa.cnpj || !/^\d{14}$/.test(empresa.cnpj))) {
    erros.push('cnpj deve conter 14 dígitos.');
  }
  if (empresa.cep && !/^\d{8}$/.test(empresa.cep)) {
    erros.push('cep deve conter 8 dígitos.');
  }
  if (empresa.estado && !/^[A-Z]{2}$/.test(empresa.estado)) {
    erros.push('estado deve conter uma UF com 2 letras.');
  }
  if (empresa.codigo_ibge && !/^\d{7}$/.test(empresa.codigo_ibge)) {
    erros.push('codigo_ibge deve conter 7 dígitos.');
  }
  if (empresa.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(empresa.email)) {
    erros.push('email inválido.');
  }
  if (typeof corpo.ativo !== 'boolean') {
    erros.push('ativo deve ser um valor booleano.');
  }
  try { imagemParaBuffer(corpo.imagem); } catch (erro) { erros.push(erro.message); }
  empresa.ativo = corpo.ativo;

  return { empresa, erros };
}

function idEmpresaValido(valor) {
  const idEmpresa = String(valor || '');
  return /^\d+$/.test(idEmpresa) && BigInt(idEmpresa) >= 1n;
}

async function exigirAdministrador(req, res, next) {
  const usuarioId = String(req.get('x-usuario-id') || '');
  if (!/^\d+$/.test(usuarioId) || BigInt(usuarioId) < 1n) {
    return res.status(401).json({ sucesso: false, mensagem: 'Usuário administrador não informado.' });
  }
  try {
    const resultado = await pool.query(
      'SELECT id,cod_usu FROM usuarios WHERE id=$1 AND cod_perfil=1 LIMIT 1',
      [usuarioId],
    );
    if (!resultado.rows.length) {
      return res.status(403).json({ sucesso: false, mensagem: 'Somente usuários com cod_perfil = 1 podem gerenciar empresas.' });
    }
    req.usuarioAdministrador = resultado.rows[0];
    return next();
  } catch (erro) {
    console.error('Erro ao validar administrador da empresa:', erro);
    return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
  }
}

async function buscarEmpresa(req, res) {
  const idEmpresa = String(req.params.idEmpresa || '');

  if (!idEmpresaValido(idEmpresa)) {
    return res.status(400).json({
      sucesso: false,
      mensagem: 'idEmpresa inválido.',
    });
  }

  try {
    const resultado = await pool.query(
      `SELECT id_empresa,
              cod_emp,
              razao_social,
              nome_fantasia,
              cnpj,
              inscricao_estadual,
              inscricao_municipal,
              email,
              telefone,
              celular,
              site,
              cep,
              logradouro,
              numero,
              complemento,
              bairro,
              cidade,
              estado,
              codigo_ibge,
              logo_url,
              regime_tributario,
              observacoes,
              chave_pix,
              imagem,
              ativo,
              data_cadastro,
              data_atualizacao
         FROM empresa
        WHERE id_empresa = $1
        LIMIT 1`,
      [idEmpresa],
    );

    const empresa = resultado.rows[0];
    if (!empresa) {
      return res.status(404).json({
        sucesso: false,
        mensagem: 'Empresa não encontrada.',
      });
    }

    return res.status(200).json({
      sucesso: true,
      empresa: serializarEmpresa(empresa),
    });
  } catch (erro) {
    console.error('Erro ao buscar empresa:', erro);
    return res.status(500).json({
      sucesso: false,
      mensagem: 'Erro interno do servidor.',
    });
  }
}

async function listarEmpresas(_req, res) {
  try {
    const resultado = await pool.query(
      `SELECT id_empresa,cod_emp,razao_social,nome_fantasia,cnpj,logo_url,imagem,ativo
         FROM empresa
        ORDER BY COALESCE(nome_fantasia,razao_social),id_empresa`,
    );
    return res.status(200).json({ sucesso: true, empresas: resultado.rows.map(serializarEmpresa) });
  } catch (erro) {
    console.error('Erro ao listar empresas:', erro);
    return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
  }
}

async function criarEmpresa(req, res) {
  const corpo = req.body;
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) {
    return res.status(400).json({ sucesso: false, mensagem: 'O corpo da requisição deve ser um objeto JSON.' });
  }
  const { empresa, erros } = validarEmpresa(corpo);
  if (erros.length) return res.status(400).json({ sucesso: false, mensagem: 'Dados da empresa inválidos.', erros });
  const campos = Object.keys(CAMPOS_TEXTO);
  const valores = campos.map((campo) => empresa[campo]);
  const imagem = imagemParaBuffer(corpo.imagem) ?? null;
  valores.push(empresa.ativo, imagem);
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const resultado = await client.query(
      `INSERT INTO empresa (${campos.join(',')},ativo,imagem,data_cadastro,data_atualizacao)
       VALUES (${valores.map((_, indice) => `$${indice + 1}`).join(',')},CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
       RETURNING *`,
      valores,
    );
    const usuarioId = String(req.usuarioAdministrador.id);
    const identidade = await client.query(
      'UPDATE usuarios SET cod_usu=COALESCE(cod_usu,id) WHERE id=$1 RETURNING cod_usu',
      [usuarioId],
    );
    await client.query(
      `INSERT INTO usuario_empresas (emp_codi,cod_usu) VALUES ($1,$2)
       ON CONFLICT (emp_codi,cod_usu) DO NOTHING`,
      [resultado.rows[0].id_empresa, identidade.rows[0].cod_usu],
    );
    await client.query('COMMIT');
    return res.status(201).json({ sucesso: true, mensagem: 'Empresa criada com sucesso.', empresa: serializarEmpresa(resultado.rows[0]) });
  } catch (erro) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    if (erro.code === '23505') return res.status(409).json({ sucesso: false, mensagem: 'Já existe uma empresa cadastrada com este CNPJ.' });
    console.error('Erro ao criar empresa:', erro);
    return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
  } finally { if (client) client.release(); }
}

async function excluirEmpresa(req, res) {
  const idEmpresa = String(req.params.idEmpresa || '');
  if (!idEmpresaValido(idEmpresa)) return res.status(400).json({ sucesso: false, mensagem: 'idEmpresa inválido.' });
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const uso = await client.query(
      `SELECT EXISTS(SELECT 1 FROM usuarios WHERE cod_emp=$1) OR
              EXISTS(SELECT 1 FROM vendas WHERE cod_emp=$1) OR
              EXISTS(SELECT 1 FROM pagamentos WHERE cod_emp=$1) OR
              EXISTS(SELECT 1 FROM caixa WHERE cod_emp=$1) OR
              EXISTS(SELECT 1 FROM movimentacoes_financeiras WHERE cod_emp=$1) AS possui_vinculos`,
      [idEmpresa],
    );
    if (uso.rows[0]?.possui_vinculos) {
      await client.query('ROLLBACK');
      return res.status(409).json({ sucesso: false, mensagem: 'A empresa possui usuários, vendas ou dados financeiros vinculados e não pode ser excluída.' });
    }
    await client.query('DELETE FROM usuario_empresas WHERE emp_codi=$1', [idEmpresa]);
    const resultado = await client.query('DELETE FROM empresa WHERE id_empresa=$1 RETURNING id_empresa', [idEmpresa]);
    if (!resultado.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sucesso: false, mensagem: 'Empresa não encontrada.' });
    }
    await client.query('COMMIT');
    return res.json({ sucesso: true, mensagem: 'Empresa excluída com sucesso.', id_empresa: resultado.rows[0].id_empresa });
  } catch (erro) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    if (erro.code === '23503') return res.status(409).json({ sucesso: false, mensagem: 'A empresa possui dados vinculados e não pode ser excluída.' });
    console.error('Erro ao excluir empresa:', erro);
    return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
  } finally { if (client) client.release(); }
}

async function atualizarEmpresa(req, res) {
  const idEmpresa = String(req.params.idEmpresa || '');

  if (!idEmpresaValido(idEmpresa)) {
    return res.status(400).json({
      sucesso: false,
      mensagem: 'idEmpresa inválido.',
    });
  }

  const corpo = req.body;
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) {
    return res.status(400).json({
      sucesso: false,
      mensagem: 'O corpo da requisição deve ser um objeto JSON.',
    });
  }

  const { empresa, erros } = validarEmpresa(corpo);
  if (erros.length) {
    return res.status(400).json({
      sucesso: false,
      mensagem: 'Dados da empresa inválidos.',
      erros,
    });
  }

  const campos = Object.keys(CAMPOS_TEXTO);
  const valores = campos.map((campo) => empresa[campo]);
  const imagemInformada = corpo.imagem !== undefined;
  const imagem = imagemParaBuffer(corpo.imagem);
  valores.push(empresa.ativo, imagemInformada, imagem ?? null, idEmpresa);

  try {
    const resultado = await pool.query(
      `UPDATE empresa
          SET razao_social = $1,
              nome_fantasia = $2,
              cnpj = $3,
              inscricao_estadual = $4,
              inscricao_municipal = $5,
              email = $6,
              telefone = $7,
              celular = $8,
              site = $9,
              cep = $10,
              logradouro = $11,
              numero = $12,
              complemento = $13,
              bairro = $14,
              cidade = $15,
              estado = $16,
              codigo_ibge = $17,
              logo_url = $18,
              regime_tributario = $19,
              observacoes = $20,
              chave_pix = $21,
              ativo = $22,
              imagem = CASE WHEN $23 THEN $24::bytea ELSE imagem END,
              data_atualizacao = CURRENT_TIMESTAMP
        WHERE id_empresa = $25
        RETURNING *`,
      valores,
    );

    const empresaAtualizada = resultado.rows[0];
    if (!empresaAtualizada) {
      return res.status(404).json({
        sucesso: false,
        mensagem: 'Empresa não encontrada.',
      });
    }

    return res.status(200).json({
      sucesso: true,
      mensagem: 'Empresa atualizada com sucesso.',
      empresa: serializarEmpresa(empresaAtualizada),
    });
  } catch (erro) {
    if (erro.code === '23505') {
      return res.status(409).json({
        sucesso: false,
        mensagem: 'Já existe uma empresa cadastrada com este CNPJ.',
      });
    }

    console.error('Erro ao atualizar empresa:', erro);
    return res.status(500).json({
      sucesso: false,
      mensagem: 'Erro interno do servidor.',
    });
  }
}

module.exports = { atualizarEmpresa, buscarEmpresa, listarEmpresas, criarEmpresa, excluirEmpresa, exigirAdministrador };
