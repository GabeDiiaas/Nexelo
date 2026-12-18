const pool = require('../database');
const { obterSessao } = require('../session');

async function limparRegistros(req, res) {
  let client;
  try {
    const usuario = obterSessao(req)?.usuario;
    if (!usuario) falhar('Entre novamente para continuar.', 401);
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const area = req.params.area;
    if (!['caixas', 'pagamentos'].includes(area)) {
      falhar('Confirmação de exclusão inválida.');
    }
    client = await pool.connect();
    await client.query('BEGIN');
    const acesso = await client.query(
      `SELECT 1 FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil
       WHERE u.id=$1 AND (u.cod_perfil=1 OR f.cod_fun::text IN ('0','1') OR UPPER(f.nome)='ADMINISTRADOR')
       AND (EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$2)
         OR (u.cod_emp=$2 AND NOT EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu)))`,
      [usuario.id, empresa]);
    if (!acesso.rowCount) falhar('Somente administradores da empresa podem apagar todos os registros.', 403);
    if (area === 'pagamentos') {
      await client.query('DELETE FROM pagamentos WHERE cod_emp=$1', [empresa]);
    } else {
      await client.query('UPDATE vendas SET caixa_id=NULL WHERE cod_emp=$1 AND caixa_id IS NOT NULL', [empresa]);
      await client.query('UPDATE pagamentos SET caixa_id=NULL WHERE cod_emp=$1 AND caixa_id IS NOT NULL', [empresa]);
      await client.query('DELETE FROM movimentacoes_financeiras WHERE cod_emp=$1', [empresa]);
      await client.query('DELETE FROM caixa WHERE cod_emp=$1', [empresa]);
    }
    await client.query('COMMIT');
    return res.json({ sucesso: true });
  } catch (erro) {
    if (client) await client.query('ROLLBACK');
    return responderErro(res, erro);
  } finally {
    client?.release();
  }
}

function falhar(mensagem, status = 400) { throw Object.assign(new Error(mensagem), { status }); }
function id(valor, campo, opcional = false) {
  if (opcional && (valor === undefined || valor === null || valor === '')) return null;
  if (!['string', 'number'].includes(typeof valor) || !/^[1-9]\d*$/.test(String(valor))
    || BigInt(valor) > 9223372036854775807n) falhar(`${campo} deve ser um inteiro positivo válido.`);
  return String(valor);
}
function texto(valor, campo, limite, obrigatorio = false) {
  if ((valor === undefined || valor === null || valor === '') && !obrigatorio) return null;
  if (typeof valor !== 'string' || (obrigatorio && !valor.trim()) || valor.trim().length > limite) {
    falhar(`${campo} inválido.`);
  }
  return valor.trim() || null;
}
function decimal(valor, campo, permiteZero = false) {
  if (!['string', 'number'].includes(typeof valor) || !/^\d{1,13}(\.\d{1,2})?$/.test(String(valor))
    || (permiteZero ? Number(valor) < 0 : Number(valor) <= 0)) {
    falhar(`${campo} deve ser um valor ${permiteZero ? 'não negativo' : 'positivo'} com até duas casas decimais.`);
  }
  return Number(valor).toFixed(2);
}
function escolha(valor, campo, opcoes, padrao) {
  const normalizado = valor == null ? padrao : String(valor).trim().toUpperCase();
  if (!opcoes.includes(normalizado)) falhar(`${campo} inválido.`);
  return normalizado;
}
function data(valor, campo) {
  if (valor == null || valor === '') return null;
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)
    || Number.isNaN(Date.parse(`${valor}T00:00:00Z`))) falhar(`${campo} deve estar no formato AAAA-MM-DD.`);
  return valor;
}
function responderErro(res, erro) {
  if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
  if (erro.code === '23503') return res.status(409).json({ sucesso: false, mensagem: 'Existem vínculos inválidos para esta movimentação.' });
  if (['23514', '23502', '22003', '22001', '22007', '22008'].includes(erro.code)) {
    return res.status(400).json({ sucesso: false, mensagem: 'Dados incompatíveis com as regras do financeiro.' });
  }
  console.error('Erro no financeiro:', erro);
  return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
}

async function listarCaixas(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const valores = [empresa];
    let filtro = '';
    if (req.query.status !== undefined) {
      valores.push(escolha(req.query.status, 'status', ['ABERTO', 'FECHADO']));
      filtro = ' AND c.status=$2';
    }
    const resultado = await pool.query(
      `SELECT c.*,
              ua.nome AS usuario_abertura_nome,
              uf.nome AS usuario_fechamento_nome,
              COALESCE(m.total_entradas,0) AS total_entradas,
              COALESCE(m.total_saidas,0) AS total_saidas,
              COALESCE(v.total_vendas_dinheiro,0) AS total_vendas_dinheiro,
              COALESCE(v.total_trocos,0) AS total_trocos,
              c.saldo_inicial + COALESCE(m.entradas_dinheiro,0)
                - COALESCE(m.saidas_dinheiro,0) + COALESCE(v.total_vendas_dinheiro,0) AS saldo_dinheiro,
              c.saldo_inicial + COALESCE(m.entradas_dinheiro,0)
                - COALESCE(m.saidas_dinheiro,0) + COALESCE(v.total_vendas_dinheiro,0) AS saldo_esperado,
              CASE WHEN c.status <> 'FECHADO' OR c.saldo_final_informado IS NULL THEN NULL
                ELSE c.saldo_final_informado - (c.saldo_inicial + COALESCE(m.entradas_dinheiro,0)
                  - COALESCE(m.saidas_dinheiro,0) + COALESCE(v.total_vendas_dinheiro,0)) END AS diferenca_fechamento
         FROM caixa c
         LEFT JOIN usuarios ua ON ua.cod_usu=c.cod_usu
         LEFT JOIN usuarios uf ON uf.id=c.usuario_fechamento_id AND uf.cod_emp=c.cod_emp
         LEFT JOIN LATERAL (
           SELECT COALESCE(SUM(mf.valor) FILTER (WHERE mf.status='PAGO' AND mf.tipo='ENTRADA'),0) AS total_entradas,
                  COALESCE(SUM(mf.valor) FILTER (WHERE mf.status='PAGO' AND mf.tipo='SAIDA'),0) AS total_saidas,
                  COALESCE(SUM(mf.valor) FILTER (WHERE mf.status='PAGO' AND mf.tipo='ENTRADA' AND mf.forma_pagamento='DINHEIRO'),0) AS entradas_dinheiro,
                  COALESCE(SUM(mf.valor) FILTER (WHERE mf.status='PAGO' AND mf.tipo='SAIDA' AND mf.forma_pagamento='DINHEIRO'),0) AS saidas_dinheiro
             FROM movimentacoes_financeiras mf
            WHERE mf.caixa_id=c.id AND mf.cod_emp=c.cod_emp
         ) m ON true
         LEFT JOIN LATERAL (
            SELECT COALESCE(SUM(ve.valor_venda - ve.desconto),0) AS total_vendas_dinheiro,
                   COALESCE(SUM(ve.troco),0) AS total_trocos
             FROM vendas ve
             WHERE ve.caixa_id=c.id AND ve.cod_emp=c.cod_emp
               AND ve.status IN ('PENDENTE','PARCIAL','CONFIRMADA')
               AND (ve.forma_pagamento='DINHEIRO' OR
                 (ve.forma_pagamento IS NULL AND COALESCE(ve.observacoes,'') ILIKE 'Forma de pagamento: Dinheiro%'))
         ) v ON true
        WHERE c.cod_emp=$1${filtro}
        ORDER BY c.id DESC`, valores,
    );
    return res.json({ sucesso: true, caixas: resultado.rows });
  } catch (erro) { return responderErro(res, erro); }
}

async function abrirCaixa(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const usuario = id(req.body?.cod_usu ?? req.body?.usuario_id, 'cod_usu');
    const nome = texto(req.body?.nome, 'nome', 100, true);
    const forma = req.body?.forma_abertura ?? 'DINHEIRO';
    if (!['DINHEIRO','PIX'].includes(forma)) falhar('Informe Dinheiro ou Pix na abertura.');
    const saldo = decimal(req.body?.saldo_inicial ?? 0, 'saldo_inicial', true);
    const observacoes = texto(req.body?.observacoes, 'observacoes', 5000);
    const resultado = await pool.query(
      `INSERT INTO caixa (cod_emp,nome,cod_usu,saldo_inicial,saldo_inicial_pix,status,observacoes,aberto_em,criado_em,atualizado_em)
       SELECT $1,$2,$3,$4,$6,'ABERTO',$5,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
        WHERE EXISTS (SELECT 1 FROM usuarios u WHERE u.cod_usu=$3
          AND (u.cod_emp=$1 OR EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1)))
          AND NOT EXISTS (SELECT 1 FROM caixa c WHERE c.cod_emp=$1 AND c.status='ABERTO')
       RETURNING *`, [empresa, nome, usuario, forma==='PIX'?0:saldo, observacoes, forma==='PIX'?saldo:null],
    );
    if (!resultado.rows.length) return res.status(409).json({ sucesso: false,
      mensagem: 'Já existe um caixa aberto ou o usuário não pertence à empresa.' });
    return res.status(201).json({ sucesso: true, mensagem: 'Caixa aberto com sucesso.', caixa: resultado.rows[0] });
  } catch (erro) { return responderErro(res, erro); }
}

async function fecharCaixa(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const caixa = id(req.params.id, 'id');
    const usuario = id(req.body?.usuario_id, 'usuario_id');
    const saldo = decimal(req.body?.saldo_final_informado, 'saldo_final_informado', true);
    const resultado = await pool.query(
      `UPDATE caixa SET status='FECHADO',usuario_fechamento_id=$3,
              saldo_final_informado=$4,fechado_em=CURRENT_TIMESTAMP,atualizado_em=CURRENT_TIMESTAMP
        WHERE id=$2 AND cod_emp=$1 AND status='ABERTO'
          AND EXISTS (SELECT 1 FROM usuarios u WHERE u.id=$3 AND u.cod_emp=$1)
       RETURNING *`, [empresa, caixa, usuario, saldo],
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Caixa aberto não encontrado nesta empresa.' });
    return res.json({ sucesso: true, mensagem: 'Caixa fechado com sucesso.', caixa: resultado.rows[0] });
  } catch (erro) { return responderErro(res, erro); }
}
async function reabrirCaixa(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const caixaId = id(req.params.id, 'id');
    const resultado = await pool.query(
      `UPDATE caixa c SET status='ABERTO',fechado_em=NULL,usuario_fechamento_id=NULL,
         saldo_final_informado=NULL,atualizado_em=CURRENT_TIMESTAMP
        WHERE c.cod_emp=$1 AND c.id=$2 AND c.status='FECHADO'
          AND NOT EXISTS (SELECT 1 FROM caixa aberto WHERE aberto.cod_emp=$1 AND aberto.status='ABERTO')
        RETURNING c.*`, [empresa, caixaId],
    );
    if (!resultado.rows.length) return res.status(409).json({ sucesso: false,
      mensagem: 'Não foi possível reabrir. Verifique se o caixa está fechado e se não existe outro caixa aberto.' });
    return res.json({ sucesso: true, mensagem: 'Caixa reaberto com sucesso.', caixa: resultado.rows[0] });
  } catch (erro) { return responderErro(res, erro); }
}
async function excluirCaixa(req, res) {
  try {
    const resultado = await pool.query(
      'DELETE FROM caixa WHERE cod_emp=$1 AND id=$2 RETURNING id',
      [id(req.query.cod_emp, 'cod_emp'), id(req.params.id, 'id')],
    );
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Caixa não encontrado.' });
    return res.json({ sucesso: true, mensagem: 'Caixa excluído com sucesso.' });
  } catch (erro) {
    if (['23001', '23503'].includes(erro.code)) return res.status(409).json({ sucesso: false,
      mensagem: 'Este caixa possui vendas ou movimentações vinculadas e precisa ser mantido no histórico. Você pode reabri-lo, mas não excluí-lo.' });
    return responderErro(res, erro);
  }
}

function dadosMovimentacao(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) falhar('Envie um objeto JSON.');
  const tipo = escolha(body.tipo, 'tipo', ['ENTRADA', 'SAIDA']);
  const status = escolha(body.status, 'status', ['PENDENTE', 'PAGO', 'CANCELADO'], 'PENDENTE');
  const forma = body.forma_pagamento == null || body.forma_pagamento === '' ? null
    : escolha(body.forma_pagamento, 'forma_pagamento', ['DINHEIRO', 'PIX', 'CARTAO_CREDITO', 'CARTAO_DEBITO', 'BOLETO', 'TRANSFERENCIA', 'OUTRO']);
  if (status === 'PAGO' && !forma) falhar('Informe a forma de pagamento para uma movimentação paga.');
  return {
    caixa: id(body.caixa_id, 'caixa_id', true), venda: id(body.venda_id, 'venda_id', true),
    cliente: id(body.cliente_id, 'cliente_id', true), usuario: id(body.usuario_id, 'usuario_id'),
    tipo, categoria: texto(body.categoria, 'categoria', 50), descricao: texto(body.descricao, 'descricao', 200, true),
    valor: decimal(body.valor, 'valor'), forma, status, vencimento: data(body.vencimento, 'vencimento'),
    comprovante: texto(body.comprovante_url, 'comprovante_url', 10000), observacoes: texto(body.observacoes, 'observacoes', 10000),
  };
}
async function listarMovimentacoes(req, res) {
  try {
    const valores = [id(req.query.cod_emp, 'cod_emp')];
    const filtros = ['m.cod_emp=$1'];
    for (const [campo, opcoes] of [['tipo', ['ENTRADA', 'SAIDA']], ['status', ['PENDENTE', 'PAGO', 'CANCELADO']]]) {
      if (req.query[campo] !== undefined) { valores.push(escolha(req.query[campo], campo, opcoes)); filtros.push(`m.${campo}=$${valores.length}`); }
    }
    if (req.query.caixa_id !== undefined) { valores.push(id(req.query.caixa_id, 'caixa_id')); filtros.push(`m.caixa_id=$${valores.length}`); }
    const resultado = await pool.query(
      `SELECT m.*,c.nome AS caixa_nome,u.nome AS usuario_nome,v.cod_venda
         FROM movimentacoes_financeiras m
         LEFT JOIN caixa c ON c.id=m.caixa_id AND c.cod_emp=m.cod_emp
         LEFT JOIN usuarios u ON u.id=m.usuario_id AND u.cod_emp=m.cod_emp
         LEFT JOIN vendas v ON v.id=m.venda_id AND v.cod_emp=m.cod_emp
        WHERE ${filtros.join(' AND ')} ORDER BY m.id DESC`, valores,
    );
    return res.json({ sucesso: true, movimentacoes: resultado.rows });
  } catch (erro) { return responderErro(res, erro); }
}

async function relatorioFuncionarios(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const caixa = req.query.caixa_id === undefined || req.query.caixa_id === '' ? null : id(req.query.caixa_id, 'caixa_id');
    const inicio = data(req.query.data_inicio, 'data_inicio');
    const fim = data(req.query.data_fim, 'data_fim');
    if (inicio && fim && inicio > fim) falhar('data_inicio não pode ser posterior a data_fim.');
    const resultado = await pool.query(
      `WITH itens_confirmados AS (
         SELECT vi.venda_id,
                COALESCE(SUM(CASE WHEN vi.status_verificacao='CONFIRMADA' THEN vi.valor_total ELSE 0 END),0) AS valor_confirmado,
                COALESCE(SUM(CASE WHEN vi.status_verificacao='CONFIRMADA' THEN vi.comissao_valor ELSE 0 END),0) AS comissao_confirmada
           FROM venda_itens vi
          GROUP BY vi.venda_id
       )
        SELECT u.cod_usu,
              f.id AS funcionario_id,
               COALESCE(f.nome,u.nome,'Usuário #' || u.cod_usu::text) AS funcionario_nome,
              COUNT(v.id)::integer AS quantidade_vendas,
              COUNT(v.id) FILTER (WHERE v.status='CONFIRMADA')::integer AS vendas_confirmadas,
              COUNT(v.id) FILTER (WHERE v.status='PENDENTE')::integer AS vendas_pendentes,
              COUNT(v.id) FILTER (WHERE v.status='RECUSADA')::integer AS vendas_recusadas,
              COALESCE(SUM(v.valor_venda),0) AS valor_registrado,
              COALESCE(SUM(ic.valor_confirmado),0) AS valor_confirmado,
              COALESCE(SUM(ic.comissao_confirmada),0) AS comissao_confirmada,
              COUNT(DISTINCT v.caixa_id)::integer AS caixas_utilizados,
              COALESCE(STRING_AGG(DISTINCT c.nome, ', ' ORDER BY c.nome),'Sem caixa') AS caixas
          FROM usuarios u
          LEFT JOIN vendas v ON v.cod_emp=$1 AND v.cod_usu=u.cod_usu
           AND ($2::bigint IS NULL OR v.caixa_id=$2)
           AND ($3::date IS NULL OR v.criado_em >= $3::date)
           AND ($4::date IS NULL OR v.criado_em < $4::date + INTERVAL '1 day')
         LEFT JOIN LATERAL (
           SELECT fun.id,fun.nome
             FROM funcionarios fun
             WHERE fun.cod_emp=$1 AND fun.cod_usu=u.cod_usu
            ORDER BY fun.ativo DESC,fun.id
            LIMIT 1
         ) f ON true
          LEFT JOIN caixa c ON c.id=v.caixa_id AND c.cod_emp=$1
         LEFT JOIN itens_confirmados ic ON ic.venda_id=v.id
         WHERE u.cod_emp=$1 OR (u.cod_usu IS NOT NULL AND EXISTS
           (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1))
         GROUP BY u.cod_usu,f.id,f.nome,u.nome
        ORDER BY valor_confirmado DESC,quantidade_vendas DESC,funcionario_nome`,
      [empresa, caixa, inicio, fim],
    );
    return res.json({ sucesso: true, funcionarios: resultado.rows });
  } catch (erro) { return responderErro(res, erro); }
}
function salvarMovimentacao(editar) {
  return async (req, res) => {
    try {
      const empresa = id(req.query.cod_emp, 'cod_emp');
      const d = dadosMovimentacao(req.body);
      const valores = [empresa, d.caixa, d.venda, d.cliente, d.usuario, d.tipo, d.categoria, d.descricao,
        d.valor, d.forma, d.status, d.vencimento, d.comprovante, d.observacoes];
      if (editar) valores.push(id(req.params.id, 'id'));
      const pago = `CASE WHEN $11::varchar='PAGO' THEN COALESCE(m.pago_em,CURRENT_TIMESTAMP) ELSE NULL END`;
      const cancelado = `CASE WHEN $11::varchar='CANCELADO' THEN COALESCE(m.cancelado_em,CURRENT_TIMESTAMP) ELSE NULL END`;
      const vinculos = `EXISTS (SELECT 1 FROM usuarios u WHERE u.id=$5 AND u.cod_emp=$1)
        AND ($2::bigint IS NULL OR EXISTS (SELECT 1 FROM caixa c WHERE c.id=$2 AND c.cod_emp=$1))
        AND ($3::bigint IS NULL OR EXISTS (SELECT 1 FROM vendas v WHERE v.id=$3 AND v.cod_emp=$1))`;
      let resultado;
      if (editar) {
        resultado = await pool.query(
          `UPDATE movimentacoes_financeiras m SET caixa_id=$2,venda_id=$3,cliente_id=$4,usuario_id=$5,
             tipo=$6,categoria=$7,descricao=$8,valor=$9,forma_pagamento=$10,status=$11,vencimento=$12,
             comprovante_url=$13,observacoes=$14,pago_em=${pago},cancelado_em=${cancelado},atualizado_em=CURRENT_TIMESTAMP
           WHERE m.cod_emp=$1 AND m.id=$15 AND ${vinculos} RETURNING m.*`, valores,
        );
      } else {
        resultado = await pool.query(
          `INSERT INTO movimentacoes_financeiras (cod_emp,caixa_id,venda_id,cliente_id,usuario_id,tipo,categoria,
             descricao,valor,forma_pagamento,status,vencimento,pago_em,cancelado_em,comprovante_url,observacoes,criado_em,atualizado_em)
           SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,
              CASE WHEN $11::varchar='PAGO' THEN CURRENT_TIMESTAMP ELSE NULL END,
              CASE WHEN $11::varchar='CANCELADO' THEN CURRENT_TIMESTAMP ELSE NULL END,$13,$14,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
            WHERE ${vinculos} RETURNING *`, valores,
        );
      }
      if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Usuário, caixa ou venda não encontrado nesta empresa.' });
      return res.status(editar ? 200 : 201).json({ sucesso: true,
        mensagem: editar ? 'Movimentação atualizada com sucesso.' : 'Movimentação criada com sucesso.',
        movimentacao: resultado.rows[0] });
    } catch (erro) { return responderErro(res, erro); }
  };
}
async function excluirMovimentacao(req, res) {
  try {
    const resultado = await pool.query('DELETE FROM movimentacoes_financeiras WHERE cod_emp=$1 AND id=$2 RETURNING id',
      [id(req.query.cod_emp, 'cod_emp'), id(req.params.id, 'id')]);
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Movimentação não encontrada.' });
    return res.json({ sucesso: true, mensagem: 'Movimentação excluída com sucesso.' });
  } catch (erro) { return responderErro(res, erro); }
}

async function listarReceitas(req,res) {
  try {
    const usuario=obterSessao(req)?.usuario;
    if(!usuario) falhar('Entre novamente para continuar.',401);
    const empresa=id(req.query.cod_emp,'cod_emp');
    const acesso=await pool.query(
      `SELECT 1 FROM usuarios u WHERE u.id=$1 AND
        (EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$2)
        OR (u.cod_emp=$2 AND NOT EXISTS (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu)))`,
      [usuario.id,empresa]);
    if(!acesso.rowCount) falhar('Sem acesso à empresa.',403);
    const result=await pool.query(
      `SELECT 'Venda' AS origem,v.id,v.cod_venda::text AS numero,c.nome AS cliente,v.criado_em,
              v.forma_pagamento::text AS meio,v.status::text AS status,v.valor_venda-COALESCE(v.desconto,0) AS valor,
              (SELECT jsonb_agg(jsonb_build_object('nome',i.descricao,'quantidade',i.quantidade,'valor',i.valor_unitario))
                 FROM venda_itens i WHERE i.venda_id=v.id) AS itens
         FROM vendas v LEFT JOIN clientes c ON c.id=v.cliente_id AND c.cod_emp=v.cod_emp
        WHERE v.cod_emp=$1
        UNION ALL
       SELECT 'Pedido',p.id,p.id::text,p.cliente_nome,p.criado_em,p.forma_pagamento::text,p.status::text,p.total,
              (SELECT jsonb_agg(jsonb_build_object('nome',i->>'nome','quantidade',i->>'quantidade','valor',i->>'valor'))
                 FROM jsonb_array_elements(p.itens::jsonb) i)
         FROM app_web_pedidos p WHERE p.cod_emp=$1
        ORDER BY criado_em DESC`,[empresa]);
    res.set('Cache-Control','no-store').json({receitas:result.rows});
  } catch(erro){return responderErro(res,erro)}
}

module.exports = { listarReceitas, limparRegistros, listarCaixas, abrirCaixa, fecharCaixa, reabrirCaixa, excluirCaixa, listarMovimentacoes,
  relatorioFuncionarios, criarMovimentacao: salvarMovimentacao(false), editarMovimentacao: salvarMovimentacao(true), excluirMovimentacao };
