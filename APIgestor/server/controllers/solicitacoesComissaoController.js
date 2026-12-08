const pool = require('../database');
const { obterSessao } = require('../session');

function falhar(mensagem, status = 400) { throw Object.assign(new Error(mensagem), { status }); }
function id(valor, campo, opcional = false) {
  if (opcional && (valor === undefined || valor === null || valor === '')) return null;
  if (!['string', 'number'].includes(typeof valor) || !/^[1-9]\d*$/.test(String(valor))
    || BigInt(valor) > 9223372036854775807n) falhar(`${campo} deve ser um inteiro positivo válido.`);
  return String(valor);
}
function decimal(valor, campo) {
  if (!['string', 'number'].includes(typeof valor) || !/^\d{1,13}(\.\d{1,2})?$/.test(String(valor)) || Number(valor) <= 0) {
    falhar(`${campo} deve ser um valor positivo com até duas casas decimais.`);
  }
  return Number(valor).toFixed(2);
}
function formaPagamento(valor) {
  if (valor === undefined || valor === null || valor === '') return null;
  if (typeof valor !== 'string' || !valor.trim() || valor.trim().length > 50) falhar('forma_pagamento inválida.');
  return valor.trim().toUpperCase();
}
function responderErro(res, erro) {
  if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
  if (erro.code === '42P01') return res.status(503).json({ sucesso: false, mensagem: 'A tabela solicitacoes não foi encontrada no banco.' });
  if (['23514', '23502', '22003', '22001'].includes(erro.code)) return res.status(400).json({ sucesso: false, mensagem: 'Dados incompatíveis com as regras da tabela.' });
  console.error('Erro em solicitações de comissão:', erro);
  return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
}

const saldoSql = `SELECT COALESCE(SUM(vi.comissao_valor) FILTER (WHERE vi.status_verificacao='CONFIRMADA'),0) AS total_comissoes,
                         COALESCE((SELECT SUM(s.valor) FROM solicitacoes s
                                   WHERE s.cod_emp=$1 AND s.cod_usu=$2 AND s.status='APROVADA'),0)
                         + COALESCE((SELECT SUM(pg.valor) FROM pagamentos pg
                                     INNER JOIN usuarios pu ON pu.id=pg.recebido_por
                                    WHERE pg.cod_emp=$1 AND pu.cod_usu=$2 AND pg.status IN ('CONFIRMADO','PAGO')),0) AS total_aprovado
                         ,COALESCE((SELECT COUNT(*) FROM solicitacoes s
                                    WHERE s.cod_emp=$1 AND s.cod_usu=$2 AND s.status='APROVADA'
                                      AND s.atualizado_em >= date_trunc('week', CURRENT_TIMESTAMP)
                                      AND COALESCE(s.forma_pagamento,'') NOT LIKE 'AJUSTE_%'),0) AS quantidade_saques_semana
                    FROM vendas v LEFT JOIN venda_itens vi ON vi.venda_id=v.id AND vi.cod_emp=v.cod_emp
                   WHERE v.cod_emp=$1 AND v.cod_usu=$2`;

async function consultarSaldo(executor, codEmp, codUsu) {
  const resultado = await executor.query(saldoSql, [codEmp, codUsu]);
  const total = Number(resultado.rows[0]?.total_comissoes || 0);
  const aprovado = Number(resultado.rows[0]?.total_aprovado || 0);
  return { total_comissoes: total.toFixed(2), total_aprovado: aprovado.toFixed(2), saldo_disponivel: (total - aprovado).toFixed(2), quantidade_saques_semana: Number(resultado.rows[0]?.quantidade_saques_semana || 0) };
}

async function listarSolicitacoes(req, res) {
  try {
    const codEmp = id(req.query.cod_emp, 'cod_emp');
    const somenteMinhas = req.query.minhas === '1';
    let codUsu = id(req.query.cod_usu, 'cod_usu', true);
    if (somenteMinhas) {
      const sessao = obterSessao(req);
      if (!sessao?.usuario?.id) falhar('Sessão não encontrada.', 401);
      const usuario = await pool.query('SELECT cod_usu FROM usuarios WHERE id=$1', [sessao.usuario.id]);
      if (!usuario.rows[0]?.cod_usu) falhar('Usuário sem código de identificação.', 404);
      codUsu = String(usuario.rows[0].cod_usu);
    }
    const status = req.query.status == null || req.query.status === '' ? null : String(req.query.status).trim().toUpperCase();
    if (status && !['PENDENTE', 'APROVADA', 'RECUSADA'].includes(status)) falhar('status inválido.');
    const todasEmpresas = req.query.todas_empresas === '1';
    if (todasEmpresas) {
      const usuario = obterSessao(req)?.usuario;
      if (!usuario) falhar('Sessão não encontrada.', 401);
      const administrador = await pool.query(
        `SELECT 1 FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil
          WHERE u.id=$1 AND (u.cod_perfil=1 OR f.cod_fun::text IN ('0','1')
            OR UPPER(COALESCE(f.nome,''))='ADMINISTRADOR')`, [usuario.id]);
      if (!administrador.rowCount) falhar('Somente administradores podem consultar todas as empresas.', 403);
    }
    const valores = [codEmp];
    const filtros = [todasEmpresas || somenteMinhas ? '$1::bigint IS NOT NULL' : 's.cod_emp=$1'];
    if (codUsu) { valores.push(codUsu); filtros.push(`s.cod_usu=$${valores.length}`); }
    if (status) { valores.push(status); filtros.push(`s.status=$${valores.length}`); }
    const resultado = await pool.query(
      `SELECT s.id,s.cod_emp,s.cod_usu,s.status,s.valor,s.forma_pagamento,s.criado_em,s.atualizado_em,
              COALESCE(f.nome,u.nome,'Usuário #' || s.cod_usu::text) AS funcionario_nome,
              (SELECT COALESCE(e.nome_fantasia,e.razao_social) FROM empresa e WHERE e.id_empresa=s.cod_emp LIMIT 1) AS empresa_nome,
              COALESCE(ganhos.total,0) AS total_comissoes,
              COALESCE(aprovadas.total,0) AS total_aprovado,
              COALESCE(ganhos.total,0)-COALESCE(aprovadas.total,0) AS saldo_disponivel
         FROM solicitacoes s
         LEFT JOIN usuarios u ON u.cod_usu=s.cod_usu AND (u.cod_emp=s.cod_emp OR EXISTS
              (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=s.cod_emp))
         LEFT JOIN funcionarios f ON f.cod_usu=s.cod_usu AND f.cod_emp=s.cod_emp
         LEFT JOIN LATERAL (
           SELECT SUM(vi.comissao_valor) FILTER (WHERE vi.status_verificacao='CONFIRMADA') AS total
             FROM vendas v LEFT JOIN venda_itens vi ON vi.venda_id=v.id AND vi.cod_emp=v.cod_emp
            WHERE v.cod_emp=s.cod_emp AND v.cod_usu=s.cod_usu
         ) ganhos ON TRUE
         LEFT JOIN LATERAL (
           SELECT COALESCE(SUM(ap.valor),0) + COALESCE((SELECT SUM(pg.valor) FROM pagamentos pg
                    INNER JOIN usuarios pu ON pu.id=pg.recebido_por
                   WHERE pg.cod_emp=s.cod_emp AND pu.cod_usu=s.cod_usu AND pg.status IN ('CONFIRMADO','PAGO')),0) AS total
             FROM solicitacoes ap
            WHERE ap.cod_emp=s.cod_emp AND ap.cod_usu=s.cod_usu AND ap.status='APROVADA'
         ) aprovadas ON TRUE
        WHERE ${filtros.join(' AND ')}
        ORDER BY CASE s.status WHEN 'PENDENTE' THEN 0 WHEN 'APROVADA' THEN 1 ELSE 2 END,s.criado_em DESC,s.id DESC`,
      valores,
    );
    const saldoCodUsu = somenteMinhas ? codUsu : id(req.query.saldo_cod_usu, 'saldo_cod_usu', true) || codUsu;
    const saldo = saldoCodUsu ? await consultarSaldo(pool, codEmp, saldoCodUsu) : null;
    return res.json({ sucesso: true, solicitacoes: resultado.rows, saldo });
  } catch (erro) { return responderErro(res, erro); }
}

async function criarSolicitacao(req, res) {
  try {
    const codEmp = id(req.body?.cod_emp ?? req.query.cod_emp, 'cod_emp');
    const codUsu = id(req.body?.cod_usu, 'cod_usu');
    const solicitadoPor = id(req.body?.solicitado_por, 'solicitado_por');
    const valor = decimal(req.body?.valor, 'valor');
    const pagamento = formaPagamento(req.body?.forma_pagamento);
    const solicitante = await pool.query(
      `SELECT u.cod_usu,
              (u.cod_perfil=1 OR UPPER(COALESCE(f.cod_fun,'')) IN ('1','ADMIN','ADMINISTRADOR')
               OR UPPER(COALESCE(f.nome,''))='ADMINISTRADOR') AS administrador
         FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil
        WHERE u.id=$2 AND (u.cod_emp=$1 OR EXISTS
          (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1)) LIMIT 1`,
      [codEmp, solicitadoPor],
    );
    if (!solicitante.rows.length) falhar('Usuário solicitante não encontrado nesta empresa.', 403);
    if (String(solicitante.rows[0].cod_usu) !== codUsu && !solicitante.rows[0].administrador) {
      falhar('Somente administradores podem vincular um saque a outro usuário.', 403);
    }
    const usuario = await pool.query(
      `SELECT 1 FROM usuarios u WHERE u.cod_usu=$2 AND (u.cod_emp=$1 OR EXISTS
        (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1)) LIMIT 1`,
      [codEmp, codUsu],
    );
    if (!usuario.rows.length) falhar('Usuário não encontrado nesta empresa.', 404);
    const saldo = await consultarSaldo(pool, codEmp, codUsu);
    const resultado = await pool.query(
      `INSERT INTO solicitacoes (cod_emp,cod_usu,status,valor,forma_pagamento,criado_em,atualizado_em)
       VALUES ($1,$2,'PENDENTE',$3,$4,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
       RETURNING *`,
      [codEmp, codUsu, valor, pagamento],
    );
    return res.status(201).json({ sucesso: true, mensagem: 'Solicitação enviada para aprovação.', solicitacao: resultado.rows[0], saldo });
  } catch (erro) { return responderErro(res, erro); }
}

async function ajustarSaldo(req, res) {
  let client;
  try {
    const codEmp = id(req.body?.cod_emp ?? req.query.cod_emp, 'cod_emp');
    const codUsu = id(req.body?.cod_usu, 'cod_usu');
    const ajustadoPor = id(req.body?.ajustado_por, 'ajustado_por');
    const tipo = String(req.body?.tipo || '').trim().toUpperCase();
    const valor = decimal(req.body?.valor, 'valor');
    if (!['CREDITO', 'DEBITO'].includes(tipo)) falhar('tipo deve ser CREDITO ou DEBITO.');
    client = await pool.connect();
    await client.query('BEGIN');
    const administrador = await client.query(
      `SELECT 1 FROM usuarios u INNER JOIN funcoes f ON f.id=u.cod_perfil
        WHERE u.id=$2 AND (u.cod_emp=$1 OR EXISTS
          (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1))
          AND (u.cod_perfil=1 OR UPPER(COALESCE(f.cod_fun,'')) IN ('1','ADMIN','ADMINISTRADOR')
               OR UPPER(f.nome)='ADMINISTRADOR') LIMIT 1`,
      [codEmp, ajustadoPor],
    );
    if (!administrador.rows.length) falhar('Somente administradores podem ajustar o saldo disponível.', 403);
    const usuario = await client.query(
      `SELECT 1 FROM usuarios u WHERE u.cod_usu=$2 AND (u.cod_emp=$1 OR EXISTS
        (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1)) LIMIT 1`,
      [codEmp, codUsu],
    );
    if (!usuario.rows.length) falhar('Usuário não encontrado nesta empresa.', 404);
    const valorAjustado = tipo === 'CREDITO' ? `-${valor}` : valor;
    const resultado = await client.query(
      `INSERT INTO solicitacoes (cod_emp,cod_usu,status,valor,forma_pagamento,criado_em,atualizado_em)
       VALUES ($1,$2,'APROVADA',$3,$4,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
       RETURNING *`,
      [codEmp, codUsu, valorAjustado, `AJUSTE_${tipo}`],
    );
    const saldo = await consultarSaldo(client, codEmp, codUsu);
    await client.query('COMMIT');
    return res.status(201).json({
      sucesso: true,
      mensagem: tipo === 'CREDITO' ? 'Saldo disponível adicionado com sucesso.' : 'Saldo disponível reduzido com sucesso.',
      ajuste: resultado.rows[0], saldo,
    });
  } catch (erro) {
    if (client) await client.query('ROLLBACK');
    return responderErro(res, erro);
  } finally { if (client) client.release(); }
}

async function resetarSaques(req, res) {
  let client;
  try {
    const codEmp = id(req.body?.cod_emp ?? req.query.cod_emp, 'cod_emp');
    const administrador = id(req.body?.administrado_por ?? req.body?.ajustado_por, 'administrado_por');
    client = await pool.connect();
    await client.query('BEGIN');
    const autorizado = await client.query(
      `SELECT 1 FROM usuarios u INNER JOIN funcoes f ON f.id=u.cod_perfil
        WHERE u.id=$2 AND (u.cod_emp=$1 OR EXISTS
          (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1))
          AND (u.cod_perfil=1 OR UPPER(COALESCE(f.cod_fun,'')) IN ('1','ADMIN','ADMINISTRADOR')
               OR UPPER(f.nome)='ADMINISTRADOR') LIMIT 1`,
      [codEmp, administrador],
    );
    if (!autorizado.rows.length) falhar('Somente administradores podem zerar os saques.', 403);
    const extrato = await client.query('DELETE FROM extrato WHERE cod_emp=$1', [codEmp]);
    const solicitacoes = await client.query('DELETE FROM solicitacoes WHERE cod_emp=$1', [codEmp]);
    await client.query('COMMIT');
    return res.json({ sucesso: true, mensagem: 'Saques e extratos zerados para todos os usuários.', removidos: { solicitacoes: solicitacoes.rowCount, extrato: extrato.rowCount } });
  } catch (erro) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    return responderErro(res, erro);
  } finally { if (client) client.release(); }
}

async function listarExtrato(req, res) {
  try {
    const codEmp = id(req.query.cod_emp, 'cod_emp');
    const codUsu = id(req.query.cod_usu, 'cod_usu', true);
    const valores = [codEmp], filtros = ['e.cod_emp=$1'];
    if (codUsu) { valores.push(codUsu); filtros.push(`e.cod_usu=$${valores.length}`); }
    const resultado = await pool.query(
      `SELECT e.*,COALESCE(f.nome,u.nome,'Usuário #' || e.cod_usu::text) AS usuario_nome
         FROM extrato e
         LEFT JOIN funcionarios f ON f.cod_emp=e.cod_emp AND f.cod_usu=e.cod_usu
         LEFT JOIN usuarios u ON u.cod_usu=e.cod_usu AND (u.cod_emp=e.cod_emp OR EXISTS
           (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=e.cod_emp))
        WHERE ${filtros.join(' AND ')} ORDER BY e.data_saque DESC,e.id DESC`, valores,
    );
    return res.json({ sucesso: true, extrato: resultado.rows });
  } catch (erro) { return responderErro(res, erro); }
}

async function analisarSolicitacao(req, res) {
  let client;
  try {
    const solicitacaoId = id(req.params.id, 'id');
    const codEmp = id(req.body?.cod_emp ?? req.query.cod_emp, 'cod_emp');
    const sessao = obterSessao(req);
    if (!sessao?.usuario) falhar('Sessão não encontrada.', 401);
    const analisadoPor = id(sessao.usuario.id, 'analisado_por');
    const status = String(req.body?.status || '').trim().toUpperCase();
    if (!['APROVADA', 'RECUSADA'].includes(status)) falhar('status deve ser APROVADA ou RECUSADA.');
    client = await pool.connect();
    await client.query('BEGIN');
    const administrador = await client.query(
      `SELECT 1 FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil
        WHERE u.id=$1 AND (u.cod_perfil=1 OR f.cod_fun::text IN ('0','1')
               OR UPPER(COALESCE(f.nome,''))='ADMINISTRADOR') LIMIT 1`,
      [analisadoPor],
    );
    if (!administrador.rows.length) falhar('Somente administradores podem analisar solicitações.', 403);
    const atual = await client.query('SELECT * FROM solicitacoes WHERE id=$1 AND cod_emp=$2 FOR UPDATE', [solicitacaoId, codEmp]);
    if (!atual.rows.length) falhar('Solicitação não encontrada.', 404);
    if (atual.rows[0].status !== 'PENDENTE') falhar('Esta solicitação já foi analisada.', 409);
    const resultado = await client.query(
      `UPDATE solicitacoes SET status=$1,atualizado_em=CURRENT_TIMESTAMP
        WHERE id=$2 AND cod_emp=$3 RETURNING *`,
      [status, solicitacaoId, codEmp],
    );
    if (status === 'APROVADA') {
      await client.query(
        `INSERT INTO extrato (cod_emp,cod_usu,quantidade,valor,data_saque,observacao,criado_em)
         VALUES ($1,$2,1,$3,CURRENT_TIMESTAMP,$4,CURRENT_TIMESTAMP)`,
        [codEmp, resultado.rows[0].cod_usu, resultado.rows[0].valor, `Saque aprovado da solicitação #${solicitacaoId}`],
      );
    }
    const saldo = await consultarSaldo(client, codEmp, String(resultado.rows[0].cod_usu));
    await client.query('COMMIT');
    return res.json({ sucesso: true, mensagem: status === 'APROVADA' ? 'Solicitação aprovada e saldo atualizado.' : 'Solicitação recusada.', solicitacao: resultado.rows[0], saldo });
  } catch (erro) {
    if (client) await client.query('ROLLBACK');
    return responderErro(res, erro);
  } finally { if (client) client.release(); }
}

module.exports = { listarSolicitacoes, criarSolicitacao, ajustarSaldo, resetarSaques, listarExtrato, analisarSolicitacao };
