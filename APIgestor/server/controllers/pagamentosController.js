const pool = require('../database');

function invalido(mensagem) { throw Object.assign(new Error(mensagem), { status: 400 }); }
function id(valor, campo, opcional = false) {
  if (opcional && valor == null) return null;
  if (!['string', 'number'].includes(typeof valor)
    || (typeof valor === 'number' && !Number.isSafeInteger(valor))
    || !/^[1-9]\d*$/.test(String(valor)) || String(valor).length > 19
    || BigInt(valor) > 9223372036854775807n) invalido(`${campo} deve ser um inteiro positivo válido.`);
  return String(valor);
}
function texto(valor, campo, limite, obrigatorio = false) {
  if (valor == null && !obrigatorio) return null;
  if (typeof valor !== 'string' || (obrigatorio && !valor.trim())
    || (limite && valor.trim().length > limite)) invalido(`${campo} inválido.`);
  return valor.trim() || null;
}
function data(valor, campo) {
  if (valor == null) return null;
  if (typeof valor !== 'string'
    || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(valor)
    || !Number.isFinite(Date.parse(valor))) invalido(`${campo} deve ser uma data ISO com fuso horário.`);
  return valor;
}
function validar(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) invalido('Envie um objeto JSON.');
  const venda = id(body.venda_id, 'venda_id', true);
  const caixa = id(body.caixa_id, 'caixa_id', true);
  const usuario = id(body.recebido_por, 'recebido_por');
  const forma = texto(body.forma_pagamento, 'forma_pagamento', 30, true).toUpperCase();
  if (!['DINHEIRO', 'PIX', 'CARTAO_DEBITO', 'CARTAO_CREDITO', 'OUTRO'].includes(forma)) {
    invalido('forma_pagamento deve ser DINHEIRO, PIX, CARTAO_DEBITO, CARTAO_CREDITO ou OUTRO.');
  }
  if (!['number', 'string'].includes(typeof body.valor)
    || !/^\d{1,15}(\.\d{1,6})?$/.test(String(body.valor)) || Number(body.valor) <= 0) {
    invalido('valor deve ser um decimal positivo, com ponto decimal.');
  }
  const statusInformado = body.status === undefined ? 'PENDENTE'
    : texto(body.status, 'status', 20, true).toUpperCase();
  // Compatibilidade com clientes antigos: a tabela chama o pagamento concluído de CONFIRMADO.
  const status = statusInformado === 'PAGO' ? 'CONFIRMADO' : statusInformado;
  if (!['PENDENTE', 'CONFIRMADO', 'CANCELADO', 'ESTORNADO'].includes(status)) {
    invalido('status deve ser PENDENTE, CONFIRMADO, CANCELADO ou ESTORNADO.');
  }
  const pago = data(body.pago_em, 'pago_em');
  const cancelado = data(body.cancelado_em, 'cancelado_em');
  if (status === 'PENDENTE' && (pago || cancelado)) invalido('Pagamento pendente não deve informar datas de pagamento ou cancelamento.');
  if (status === 'CONFIRMADO' && cancelado) invalido('Pagamento confirmado não deve informar cancelado_em.');
  if (pago && cancelado && Date.parse(cancelado) < Date.parse(pago)) invalido('cancelado_em não pode ser anterior a pago_em.');
  return [venda, caixa, usuario, forma, String(body.valor), status,
    texto(body.referencia_externa, 'referencia_externa', 120),
    texto(body.comprovante_url, 'comprovante_url'), pago, cancelado,
    texto(body.observacoes, 'observacoes'), texto(body.nome, 'nome', 150)];
}
function responderErro(res, erro) {
  if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
  if (['23503', '23505'].includes(erro.code)) return res.status(409).json({ sucesso: false, mensagem: 'Conflito com registros vinculados ou dados únicos.' });
  if (['23514', '23502', '22003', '22001', '22007', '22008'].includes(erro.code)) {
    return res.status(400).json({ sucesso: false, mensagem: 'Dados incompatíveis com as regras da tabela.' });
  }
  console.error('Erro em pagamentos:', erro);
  return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
}
async function listarPagamentos(req, res) {
  try {
    const valores = [id(req.query.cod_emp, 'cod_emp')];
    const filtros = ['pg.cod_emp=$1'];
    for (const campo of ['venda_id', 'recebido_por', 'caixa_id']) {
      if (req.query[campo] !== undefined) {
        valores.push(id(req.query[campo], campo));
        filtros.push(`pg.${campo}=$${valores.length}`);
      }
    }
    const resultado = await pool.query(
      `SELECT pg.*,
              f.id AS funcionario_id,
              COALESCE(f.nome,u.nome,pg.nome) AS nome_funcionario,
              pf.cod_fun AS perfil_codigo,
              pf.nome AS nome_perfil
         FROM pagamentos pg
          INNER JOIN usuarios u ON u.id=pg.recebido_por
         LEFT JOIN funcionarios f
            ON f.cod_usu=u.cod_usu AND f.cod_emp=pg.cod_emp
         LEFT JOIN funcoes pf
           ON pf.id=u.cod_perfil AND (pf.cod_emp=pg.cod_emp OR pf.cod_emp IS NULL)
        WHERE ${filtros.join(' AND ')}
        ORDER BY pg.id DESC`, valores,
    );
    return res.json({ sucesso: true, pagamentos: resultado.rows });
  } catch (erro) { return responderErro(res, erro); }
}
async function listarFuncionariosPagamento(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const resultado = await pool.query(
      `SELECT u.id AS usuario_id,
               u.cod_usu,
               f.id AS funcionario_id,
               COALESCE(f.nome,u.nome) AS nome,
              u.email,
               pf.cod_fun AS perfil_codigo,
               pf.nome AS nome_perfil,
               COALESCE(f.ativo,true) AS ativo,
               COALESCE(ganhos.total,0)-COALESCE(saques.total,0)-COALESCE(pagos.total,0) AS saldo_disponivel,
               COALESCE(ganhos.total,0) AS total_comissoes,
               COALESCE(saques.total,0)+COALESCE(pagos.total,0) AS total_aprovado
         FROM usuarios u
          LEFT JOIN funcionarios f
            ON f.cod_usu=u.cod_usu AND f.cod_emp=$1
         LEFT JOIN funcoes pf
           ON pf.id=u.cod_perfil AND (pf.cod_emp=$1 OR pf.cod_emp IS NULL)
          LEFT JOIN LATERAL (
            SELECT SUM(vi.comissao_valor) FILTER (WHERE vi.status_verificacao='CONFIRMADA') AS total
              FROM vendas v LEFT JOIN venda_itens vi ON vi.venda_id=v.id AND vi.cod_emp=v.cod_emp
             WHERE v.cod_emp=$1 AND v.cod_usu=u.cod_usu
          ) ganhos ON TRUE
          LEFT JOIN LATERAL (
            SELECT SUM(s.valor) AS total FROM solicitacoes s
             WHERE s.cod_emp=$1 AND s.cod_usu=u.cod_usu AND s.status='APROVADA'
          ) saques ON TRUE
          LEFT JOIN LATERAL (
            SELECT SUM(pg.valor) AS total FROM pagamentos pg
             WHERE pg.cod_emp=$1 AND pg.recebido_por=u.id AND pg.status IN ('CONFIRMADO','PAGO')
          ) pagos ON TRUE
         WHERE (u.cod_emp=$1 OR (u.cod_usu IS NOT NULL AND EXISTS
            (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1)))
         ORDER BY COALESCE(f.nome,u.nome),u.id`,
      [empresa],
    );
    return res.json({ sucesso: true, funcionarios: resultado.rows });
  } catch (erro) { return responderErro(res, erro); }
}
async function listarPagamentosFuncionario(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const usuario = id(req.params.usuarioId, 'usuarioId');
    const vinculo = await pool.query(
      `SELECT u.id AS usuario_id,
              f.id AS funcionario_id,
              COALESCE(f.nome,u.nome) AS nome_funcionario,
              pf.cod_fun AS perfil_codigo,
              pf.nome AS nome_perfil
         FROM usuarios u
         LEFT JOIN funcionarios f
            ON f.cod_usu=u.cod_usu AND f.cod_emp=$1
         LEFT JOIN funcoes pf
           ON pf.id=u.cod_perfil AND (pf.cod_emp=$1 OR pf.cod_emp IS NULL)
        WHERE (u.cod_emp=$1 OR (u.cod_usu IS NOT NULL AND EXISTS
          (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1)))
          AND u.id=$2`,
      [empresa, usuario],
    );
    if (!vinculo.rows.length) return res.status(404).json({ sucesso: false,
      mensagem: 'Usuário não encontrado nesta empresa.' });
    const resultado = await pool.query(
      `SELECT pg.*,
              u.id AS usuario_id,
              f.id AS funcionario_id,
              COALESCE(f.nome,u.nome,pg.nome) AS nome_funcionario,
              pf.cod_fun AS perfil_codigo,
              pf.nome AS nome_perfil
         FROM pagamentos pg
          INNER JOIN usuarios u ON u.id=pg.recebido_por
         LEFT JOIN funcionarios f
            ON f.cod_usu=u.cod_usu AND f.cod_emp=pg.cod_emp
         LEFT JOIN funcoes pf
           ON pf.id=u.cod_perfil AND (pf.cod_emp=pg.cod_emp OR pf.cod_emp IS NULL)
        WHERE pg.cod_emp=$1
          AND u.id=$2
        ORDER BY pg.id DESC`,
      [empresa, usuario],
    );
    const cadastro = vinculo.rows[0];
    return res.json({
      sucesso: true,
      usuario: {
        id: usuario,
        cod_emp: empresa,
        funcionario_id: cadastro.funcionario_id || null,
        nome: cadastro.nome_funcionario,
        cod_fun: cadastro.perfil_codigo || null,
        perfil: cadastro.nome_perfil || null,
      },
      pagamentos: resultado.rows,
    });
  } catch (erro) { return responderErro(res, erro); }
}
async function buscarPagamento(req, res) {
  try {
    const resultado = await pool.query('SELECT * FROM pagamentos WHERE cod_emp=$1 AND id=$2',
      [id(req.query.cod_emp, 'cod_emp'), id(req.params.id, 'id')]);
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Pagamento não encontrado.' });
    return res.json({ sucesso: true, pagamento: resultado.rows[0] });
  } catch (erro) { return responderErro(res, erro); }
}
function salvar(editar) {
  return async (req, res) => {
    try {
      const empresa = id(req.query.cod_emp, 'cod_emp');
      const valores = [empresa, ...validar(req.body)];
      if (editar) valores.push(id(req.params.id, 'id'));
      // SELECT/EXISTS verifica os vínculos na mesma operação de escrita.
      const vinculos = `($2::bigint IS NULL OR EXISTS (SELECT 1 FROM vendas v WHERE v.id=$2 AND v.cod_emp=$1))
        AND EXISTS (SELECT 1 FROM usuarios u WHERE u.id=$4 AND
          (u.cod_emp=$1 OR (u.cod_usu IS NOT NULL AND EXISTS
            (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1))))
            AND ($3::bigint IS NULL OR EXISTS (SELECT 1 FROM caixa c WHERE c.id=$3 AND c.cod_emp=$1))`;
      // PostgreSQL 18 exige que o mesmo parâmetro tenha um único tipo em toda a instrução.
      // status é VARCHAR na tabela, portanto o cast precisa ser idêntico nos CASEs e na gravação.
      const pago = `CASE WHEN $7::varchar='CONFIRMADO' THEN COALESCE($10::timestamptz,CURRENT_TIMESTAMP) ELSE $10::timestamptz END`;
      const cancelado = `CASE WHEN $7::varchar IN ('CANCELADO','ESTORNADO') THEN COALESCE($11::timestamptz,CURRENT_TIMESTAMP) ELSE NULL END`;
      const sql = editar
        ? `UPDATE pagamentos SET venda_id=$2,caixa_id=$3,recebido_por=$4,forma_pagamento=$5,
           valor=$6,status=$7::varchar,referencia_externa=$8,comprovante_url=$9,pago_em=${pago},
           cancelado_em=${cancelado},observacoes=$12,nome=$13,atualizado_em=CURRENT_TIMESTAMP
           WHERE cod_emp=$1 AND id=$14 AND ${vinculos} RETURNING *`
        : `INSERT INTO pagamentos (cod_emp,venda_id,caixa_id,recebido_por,forma_pagamento,valor,
           status,referencia_externa,comprovante_url,pago_em,cancelado_em,observacoes,nome,criado_em,atualizado_em)
           SELECT $1,$2,$3,$4,$5,$6,$7::varchar,$8,$9,${pago},${cancelado},$12,$13,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
           WHERE ${vinculos} RETURNING *`;
      const resultado = await pool.query(sql, valores);
      if (!resultado.rows.length) return res.status(404).json({ sucesso: false,
        mensagem: 'Pagamento, venda ou caixa não encontrado nesta empresa.' });
      return res.status(editar ? 200 : 201).json({ sucesso: true, pagamento: resultado.rows[0] });
    } catch (erro) { return responderErro(res, erro); }
  };
}
const criarPagamento = salvar(false);
async function criarPagamentoFuncionario(req, res) {
  const bodyOriginal = req.body;
  req.body = { ...(bodyOriginal || {}), recebido_por: req.params.usuarioId };
  try {
    return await criarPagamento(req, res);
  } finally {
    req.body = bodyOriginal;
  }
}
async function excluirPagamento(req, res) {
  try {
    const resultado = await pool.query('DELETE FROM pagamentos WHERE cod_emp=$1 AND id=$2 RETURNING id',
      [id(req.query.cod_emp, 'cod_emp'), id(req.params.id, 'id')]);
    if (!resultado.rows.length) return res.status(404).json({ sucesso: false, mensagem: 'Pagamento não encontrado.' });
    return res.json({ sucesso: true, mensagem: 'Pagamento excluído com sucesso.', id: resultado.rows[0].id });
  } catch (erro) { return responderErro(res, erro); }
}
module.exports = { listarPagamentos, listarFuncionariosPagamento, listarPagamentosFuncionario,
  buscarPagamento, criarPagamento, criarPagamentoFuncionario,
  editarPagamento: salvar(true), excluirPagamento };
