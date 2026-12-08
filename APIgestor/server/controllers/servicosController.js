const pool = require('../database');
const { codEmpresa } = require('../utils/empresa');

function validarServico(corpo) {
  const erros = [];
  const servico = {};
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) {
    return { erros: ['Envie um objeto JSON com os dados do serviço.'] };
  }
  if (corpo.id !== undefined && (
    !['string', 'number'].includes(typeof corpo.id)
    || (typeof corpo.id === 'number' && !Number.isSafeInteger(corpo.id))
    || !/^[1-9]\d*$/.test(String(corpo.id))
    || BigInt(corpo.id) > 9223372036854775807n
  )) erros.push('id deve ser um inteiro positivo válido.');

  for (const [campo, limite] of Object.entries({ codigo: 30, nome: 150, descricao: null })) {
    const valor = corpo[campo];
    if (valor != null && typeof valor !== 'string') erros.push(`${campo} deve ser um texto.`);
    servico[campo] = typeof valor === 'string' ? valor.trim() || null : null;
    if (limite && servico[campo]?.length > limite) {
      erros.push(`${campo} deve ter no máximo ${limite} caracteres.`);
    }
  }
  if (!servico.nome) erros.push('nome é obrigatório.');
  servico.valor = corpo.valor === undefined ? 0 : corpo.valor;
  if (!['string', 'number'].includes(typeof servico.valor)
    || !/^\d+(\.\d+)?$/.test(String(servico.valor))) {
    erros.push('valor deve ser um número não negativo, usando ponto decimal.');
  }
  servico.duracao_minutos = corpo.duracao_minutos ?? null;
  if (servico.duracao_minutos !== null && (
    !['string', 'number'].includes(typeof servico.duracao_minutos)
    || !/^\d+$/.test(String(servico.duracao_minutos))
    || Number(servico.duracao_minutos) > 2147483647
  )) erros.push('duracao_minutos deve ser um inteiro entre 0 e 2147483647.');
  servico.ativo = corpo.ativo === undefined ? true : corpo.ativo;
  if (typeof servico.ativo !== 'boolean') erros.push('ativo deve ser booleano.');
  servico.comissao = corpo.comissao === undefined || corpo.comissao === null || corpo.comissao === '' ? 0 : corpo.comissao;
  if (!['string', 'number'].includes(typeof servico.comissao)
    || !/^\d+(\.\d{1,2})?$/.test(String(servico.comissao)) || Number(servico.comissao) > 9999999999999.99) {
    erros.push('comissao deve ser um valor em reais não negativo, com até duas casas decimais.');
  } else {
    servico.comissao = Number(servico.comissao).toFixed(2);
  }
  servico.cod_categoria = corpo.cod_categoria == null || corpo.cod_categoria === '' ? null : corpo.cod_categoria;
  if (servico.cod_categoria !== null && (
    !['string', 'number'].includes(typeof servico.cod_categoria)
    || (typeof servico.cod_categoria === 'number' && !Number.isSafeInteger(servico.cod_categoria))
    || !/^[1-9]\d*$/.test(String(servico.cod_categoria))
    || BigInt(servico.cod_categoria) > 9223372036854775807n
  )) erros.push('cod_categoria deve ser um inteiro positivo válido.');
  return { servico, erros };
}

async function listarServicos(req, res) {
  try {
    const resultado = await pool.query(
      `SELECT s.*,c.nome AS categoria_nome,c.descricao AS categoria_descricao,
              COALESCE((SELECT ARRAY_AGG(se.cod_emp ORDER BY se.cod_emp)
                          FROM servicos_empresas se
                         WHERE se.cod_servico=s.id AND se.ativo=TRUE),'{}') AS empresa_ids
         FROM servicos s LEFT JOIN categorias c ON c.cod_emp=s.cod_emp AND c.cod_categoria=s.cod_categoria
        WHERE s.cod_emp=$1 OR EXISTS (
          SELECT 1 FROM servicos_empresas se
           WHERE se.cod_servico=s.id AND se.cod_emp=$1 AND se.ativo=TRUE
        ) ORDER BY c.nome NULLS LAST,s.nome,s.id`, [codEmpresa(req)],
    );
    return res.status(200).json({ sucesso: true, servicos: resultado.rows });
  } catch (erro) {
    if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
    console.error('Erro ao listar serviços:', erro);
    return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
  }
}

async function salvarServico(req, res) {
  const { servico, erros } = validarServico(req.body);
  if (erros.length) {
    return res.status(400).json({ sucesso: false, mensagem: 'Dados do serviço inválidos.', erros });
  }
  const editar = req.body.id !== undefined;
  const valores = ['codigo', 'nome', 'descricao', 'valor', 'duracao_minutos', 'ativo', 'comissao', 'cod_categoria']
    .map((campo) => servico[campo]);
  let client;
  try {
    const empresa = codEmpresa(req);
    client = await pool.connect();
    await client.query('BEGIN');
    if (!editar && !servico.codigo) {
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`servicos-codigo:${empresa}`]);
      const proximo = await client.query(
        `SELECT (COALESCE(MAX(CASE WHEN codigo ~ '^[0-9]{1,28}$' THEN codigo::numeric END),0)+1)::text AS codigo
           FROM servicos WHERE cod_emp=$1`, [empresa],
      );
      servico.codigo = proximo.rows[0].codigo;
      valores[0] = servico.codigo;
    }
    let resultado;
    if (editar) {
      valores.push(String(req.body.id), empresa);
      resultado = await client.query(
        `UPDATE servicos SET codigo = COALESCE($1,codigo), nome = $2, descricao = $3,
           valor = $4, duracao_minutos = $5, ativo = $6, comissao = $7, cod_categoria = $8
         WHERE id = $9 AND (cod_emp = $10 OR EXISTS (
           SELECT 1 FROM servicos_empresas se
            WHERE se.cod_servico=servicos.id AND se.cod_emp=$10 AND se.ativo=TRUE
         )) RETURNING *`, valores,
      );
      if (!resultado.rows[0]) {
        await client.query('ROLLBACK');
        return res.status(404).json({ sucesso: false, mensagem: 'Serviço não encontrado.' });
      }
    } else {
      resultado = await client.query(
        `INSERT INTO servicos (codigo, nome, descricao, valor, duracao_minutos, ativo, comissao, cod_categoria, cod_emp, criado_em)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP) RETURNING *`, [...valores, empresa],
      );
    }
    if (Array.isArray(req.body.empresas)) {
      const empresas = [...new Set(req.body.empresas.map(String).filter((value) => /^[1-9]\d*$/.test(value)))];
      await client.query('DELETE FROM servicos_empresas WHERE cod_servico=$1', [resultado.rows[0].id]);
      for (const empresaId of empresas) {
        await client.query(
          'INSERT INTO servicos_empresas (cod_servico,cod_emp,ativo) VALUES ($1,$2,TRUE) ON CONFLICT (cod_servico,cod_emp) DO UPDATE SET ativo=TRUE',
          [resultado.rows[0].id, empresaId],
        );
      }
      resultado.rows[0].empresa_ids = empresas;
    }
    await client.query('COMMIT');
    return res.status(editar ? 200 : 201).json({
      sucesso: true,
      mensagem: editar ? 'Serviço atualizado com sucesso.' : 'Serviço criado com sucesso.',
      servico: resultado.rows[0],
    });
  } catch (erro) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
    if (erro.code === '23505') {
      return res.status(409).json({ sucesso: false, mensagem: 'Já existe um serviço com os dados únicos informados.' });
    }
    if (erro.code === '23503') return res.status(409).json({ sucesso: false, mensagem: 'A categoria selecionada não existe nesta empresa.' });
    console.error('Erro ao salvar serviço:', erro);
    return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
  } finally { if (client) client.release(); }
}

module.exports = { listarServicos, salvarServico };
