const pool = require('../database');
const { codEmpresa } = require('../utils/empresa');

let estoqueEmpresaSchema;
function garantirEstoquePorEmpresa() {
  if (!estoqueEmpresaSchema) {
    estoqueEmpresaSchema = pool.query(`
      CREATE TABLE IF NOT EXISTS public.produtos_empresas (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        cod_prod BIGINT NOT NULL REFERENCES public.produtos(id) ON DELETE RESTRICT,
        cod_emp BIGINT NOT NULL REFERENCES public.empresa(cod_emp) ON DELETE RESTRICT,
        ativo BOOLEAN NOT NULL DEFAULT TRUE,
        criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_produtos_empresas UNIQUE (cod_prod, cod_emp)
      );
      ALTER TABLE public.produtos_empresas ADD COLUMN IF NOT EXISTS estoque NUMERIC(15,2) NOT NULL DEFAULT 0;
    `).catch((erro) => {
      estoqueEmpresaSchema = null;
      throw erro;
    });
  }
  return estoqueEmpresaSchema;
}

const campos = [
  'cod_prod', 'codigo_barras', 'nome', 'descricao', 'unidade',
  'preco_custo', 'preco_venda', 'estoque', 'ativo', 'comissao', 'cod_categoria',
];
const limites = { cod_prod: 30, codigo_barras: 50, nome: 200, unidade: 10 };
const LIMITE_IMAGEM = 5 * 1024 * 1024;
const TIPOS_IMAGEM = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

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

function tipoImagem(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 4).toString() === 'GIF8') return 'image/gif';
  if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return 'application/octet-stream';
}

function serializarProduto(produto) {
  if (!produto || !Buffer.isBuffer(produto.imagem)) return produto;
  return { ...produto, imagem: `data:${tipoImagem(produto.imagem)};base64,${produto.imagem.toString('base64')}` };
}

function validar(corpo) {
  const erros = [];
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) {
    return ['Envie um objeto JSON com os dados do produto.'];
  }
  if (corpo.id !== undefined && (
    !['string', 'number'].includes(typeof corpo.id)
    || (typeof corpo.id === 'number' && !Number.isSafeInteger(corpo.id))
    || !/^[1-9]\d*$/.test(String(corpo.id))
    || BigInt(corpo.id) > 9223372036854775807n
  )) erros.push('id deve ser um inteiro positivo válido.');

  for (const campo of ['cod_prod', 'codigo_barras', 'nome', 'descricao', 'unidade']) {
    const valor = corpo[campo];
    if (valor != null && typeof valor !== 'string') {
      erros.push(`${campo} deve ser um texto.`);
    } else if (limites[campo] && valor && valor.trim().length > limites[campo]) {
      erros.push(`${campo} deve ter no máximo ${limites[campo]} caracteres.`);
    }
  }
  if (typeof corpo.nome !== 'string' || !corpo.nome.trim()) {
    erros.push('nome é obrigatório.');
  }
  for (const campo of ['preco_custo', 'preco_venda', 'estoque', 'comissao']) {
    const valor = corpo[campo];
    if (campo === 'estoque' && valor == null) continue;
    if (campo === 'comissao' && valor === undefined) continue;
    if (!['string', 'number'].includes(typeof valor)
      || !/^\d+(\.\d+)?$/.test(String(valor))) {
      erros.push(`${campo} deve ser um número maior ou igual a zero, usando ponto decimal.`);
    }
  }
  if (typeof corpo.ativo !== 'boolean') erros.push('ativo deve ser booleano.');
  if (corpo.cod_categoria != null && (
    !['string', 'number'].includes(typeof corpo.cod_categoria)
    || (typeof corpo.cod_categoria === 'number' && !Number.isSafeInteger(corpo.cod_categoria))
    || !/^[1-9]\d*$/.test(String(corpo.cod_categoria))
    || BigInt(corpo.cod_categoria) > 9223372036854775807n
  )) erros.push('cod_categoria deve ser um inteiro positivo válido.');
  try { imagemParaBuffer(corpo.imagem); } catch (erro) { erros.push(erro.message); }
  return erros;
}

async function listarProdutos(req, res) {
  try {
    await garantirEstoquePorEmpresa();
    const resultado = await pool.query(
      `SELECT p.*,c.nome AS categoria_nome,c.descricao AS categoria_descricao,
              CASE WHEN p.cod_emp=$1 THEN p.estoque ELSE COALESCE((SELECT pe.estoque FROM produtos_empresas pe WHERE pe.cod_prod=p.id AND pe.cod_emp=$1 AND pe.ativo=TRUE),p.estoque) END AS estoque,
              COALESCE((SELECT ARRAY_AGG(pe.cod_emp ORDER BY pe.cod_emp) FROM produtos_empresas pe WHERE pe.cod_prod=p.id AND pe.ativo=TRUE),'{}') AS empresa_ids,
              COALESCE((SELECT jsonb_object_agg(pe.cod_emp::text,pe.estoque) FROM produtos_empresas pe WHERE pe.cod_prod=p.id AND pe.ativo=TRUE),'{}'::jsonb) AS empresa_estoques
         FROM produtos p LEFT JOIN categorias c
           ON c.cod_categoria=p.cod_categoria AND c.cod_emp=p.cod_emp
        WHERE p.cod_emp=$1 OR EXISTS (
          SELECT 1 FROM produtos_empresas pe
           WHERE pe.cod_prod=p.id AND pe.cod_emp=$1 AND pe.ativo=TRUE
        ) ORDER BY c.nome NULLS LAST,p.nome,p.id`, [codEmpresa(req)],
    );
    return res.status(200).json({ sucesso: true, produtos: resultado.rows.map(serializarProduto) });
  } catch (erro) {
    if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
    console.error('Erro ao listar produtos:', erro);
    return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
  }
}

async function salvarProduto(req, res) {
  const erros = validar(req.body);
  if (erros.length) {
    return res.status(400).json({ sucesso: false, mensagem: 'Dados do produto inválidos.', erros });
  }
  const corpo = req.body;
  const valores = campos.map((campo) => {
    const valor = corpo[campo];
    if (campo === 'comissao' && valor === undefined) return 0;
    return typeof valor === 'string' ? valor.trim() : (valor ?? null);
  });
  const editar = corpo.id !== undefined;
  const imagemInformada = corpo.imagem !== undefined;
  const imagem = imagemParaBuffer(corpo.imagem);

  let client;
  try {
    await garantirEstoquePorEmpresa();
    const empresa = codEmpresa(req);
    client = await pool.connect();
    await client.query('BEGIN');
    let resultado;
    if (editar) {
      valores.push(imagemInformada, imagem ?? null, String(corpo.id), empresa);
      resultado = await client.query(
        `UPDATE produtos SET
           cod_prod = $1, codigo_barras = $2, nome = $3, descricao = $4,
           unidade = $5, preco_custo = $6, preco_venda = $7,
           estoque = CASE WHEN cod_emp = $15 THEN $8 ELSE estoque END, ativo = $9, comissao = $10,
           cod_categoria = $11,
           imagem = CASE WHEN $12 THEN $13::bytea ELSE imagem END,
           atualizado_em = CURRENT_TIMESTAMP
         WHERE id = $14 AND (cod_emp = $15 OR EXISTS (
           SELECT 1 FROM produtos_empresas pe
            WHERE pe.cod_prod=produtos.id AND pe.cod_emp=$15 AND pe.ativo=TRUE
         )) RETURNING *`,
        valores,
      );
      if (!resultado.rows[0]) {
        await client.query('ROLLBACK');
        return res.status(404).json({ sucesso: false, mensagem: 'Produto não encontrado.' });
      }
    } else {
      resultado = await client.query(
        `INSERT INTO produtos
           (cod_prod, codigo_barras, nome, descricao, unidade, preco_custo,
             preco_venda, estoque, ativo, comissao, cod_categoria, imagem, cod_emp, criado_em, atualizado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         RETURNING *`,
        [...valores, imagem ?? null, empresa],
      );
    }
    if (Array.isArray(corpo.empresas)) {
      const empresas = [...new Set(corpo.empresas.map(String).filter((value) => /^[1-9]\d*$/.test(value)))];
      const estoques = corpo.empresa_estoques && typeof corpo.empresa_estoques === 'object' && !Array.isArray(corpo.empresa_estoques)
        ? corpo.empresa_estoques : {};
      for (const empresaId of empresas) {
        const informado = estoques[empresaId];
        const estoqueEmpresa = informado === undefined || informado === '' ? resultado.rows[0].estoque : informado;
        if (!['string', 'number'].includes(typeof estoqueEmpresa) || !/^\d+(\.\d{1,2})?$/.test(String(estoqueEmpresa))) {
          await client.query('ROLLBACK');
          return res.status(400).json({ sucesso: false, mensagem: 'O estoque de cada empresa deve ser um número não negativo com até duas casas decimais.' });
        }
      }
      await client.query('DELETE FROM produtos_empresas WHERE cod_prod=$1', [resultado.rows[0].id]);
      for (const empresaId of empresas) {
        const informado = estoques[empresaId];
        const estoqueEmpresa = informado === undefined || informado === '' ? resultado.rows[0].estoque : informado;
        await client.query('INSERT INTO produtos_empresas (cod_prod,cod_emp,estoque,ativo) VALUES ($1,$2,$3,TRUE) ON CONFLICT (cod_prod,cod_emp) DO UPDATE SET estoque=$3,ativo=TRUE', [resultado.rows[0].id, empresaId, estoqueEmpresa]);
      }
      resultado.rows[0].empresa_ids = empresas;
      resultado.rows[0].empresa_estoques = Object.fromEntries(empresas.map((empresaId) => [empresaId, estoques[empresaId] === undefined || estoques[empresaId] === '' ? resultado.rows[0].estoque : estoques[empresaId]]));
    }
    await client.query('COMMIT');
    return res.status(editar ? 200 : 201).json({
      sucesso: true,
      mensagem: editar ? 'Produto atualizado com sucesso.' : 'Produto criado com sucesso.',
      produto: serializarProduto(resultado.rows[0]),
    });
  } catch (erro) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
    if (erro.code === '23505') {
      return res.status(409).json({ sucesso: false, mensagem: 'Já existe um produto com os dados únicos informados.' });
    }
    if (erro.code === '23503') {
      return res.status(409).json({ sucesso: false, mensagem: 'A categoria selecionada não existe nesta empresa.' });
    }
    console.error('Erro ao salvar produto:', erro);
    return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
  } finally { if (client) client.release(); }
}

module.exports = { listarProdutos, salvarProduto };
