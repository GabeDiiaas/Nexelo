const {validarDescontos}=require('../utils/gerenciador');
const pool = require('../database');
const { obterSessao } = require('../session');
const { obterBairro } = require('../utils/bairrosEntrega');
const { validarEntrega } = require('../utils/dadosEntrega');

function falhar(mensagem, status = 400) {
  throw Object.assign(new Error(mensagem), { status });
}
function id(valor, campo, opcional = false) {
  if (opcional && valor == null) return null;
  if (!['string', 'number'].includes(typeof valor)
    || (typeof valor === 'number' && !Number.isSafeInteger(valor))
    || !/^[1-9]\d*$/.test(String(valor)) || String(valor).length > 19
    || BigInt(valor) > 9223372036854775807n) falhar(`${campo} deve ser um inteiro positivo válido.`);
  return String(valor);
}
function decimal(valor, campo, padrao) {
  if (valor === undefined && padrao !== undefined) return padrao;
  if (!['number', 'string'].includes(typeof valor)
    || !/^\d{1,15}(\.\d{1,6})?$/.test(String(valor))) {
    falhar(`${campo} deve ser um decimal não negativo (até 15 dígitos inteiros e 6 decimais).`);
  }
  return String(valor);
}
function texto(valor, campo, limite, obrigatorio = false) {
  if (valor == null && !obrigatorio) return null;
  if (typeof valor !== 'string' || (obrigatorio && !valor.trim())
    || (limite && valor.trim().length > limite)) falhar(`${campo} inválido.`);
  return valor.trim();
}
function corpo(req) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) falhar('Envie um objeto JSON.');
  return req.body;
}
function escopo(req) {
  return [id(req.query.cod_emp, 'cod_emp'), id(req.query.cod_usu, 'cod_usu')];
}
function erroResposta(res, erro) {
  if (erro.status) return res.status(erro.status).json({ sucesso: false, mensagem: erro.message });
  if (erro.code === '23503') return res.status(409).json({ sucesso: false, mensagem: 'Operação impedida por referências a outros registros.' });
  if (erro.code === '23505') return res.status(409).json({ sucesso: false, mensagem: 'Registro já cadastrado com os identificadores informados.' });
  if (['23514', '23502', '22003', '22001'].includes(erro.code)) {
    return res.status(400).json({ sucesso: false, mensagem: 'Dados incompatíveis com as regras da tabela.' });
  }
  console.error('Erro em vendas:', erro);
  return res.status(500).json({ sucesso: false, mensagem: 'Erro interno do servidor.' });
}
async function transacao(operacao) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultado = await operacao(client);
    await client.query('COMMIT');
    return resultado;
  } catch (erro) {
    await client.query('ROLLBACK');
    throw erro;
  } finally { client.release(); }
}
async function localizar(client, req, bloquear = true) {
  const resultado = await client.query(
    `SELECT * FROM vendas WHERE cod_emp = $1 AND cod_usu = $2 AND cod_venda = $3${bloquear ? ' FOR UPDATE' : ''}`,
    [...escopo(req), id(req.params.codVenda, 'cod_venda')],
  );
  if (!resultado.rows.length) falhar('Venda não encontrada.', 404);
  if (resultado.rows.length > 1) falhar('cod_venda duplicado para esta empresa e usuário.', 409);
  return resultado.rows[0];
}
async function localizarEmpresaPorId(client, req, bloquear = true) {
  const resultado = await client.query(
    `SELECT * FROM vendas WHERE cod_emp = $1 AND id = $2${bloquear ? ' FOR UPDATE' : ''}`,
    [id(req.query.cod_emp, 'cod_emp'), id(req.params.idVenda, 'id da venda')],
  );
  if (!resultado.rows.length) falhar('Venda não encontrada nesta empresa.', 404);
  return resultado.rows[0];
}
function dadosVenda(body) {
  const formaInformada = texto(body.forma_pagamento, 'forma_pagamento', 50);
  const formaNormalizada = formaInformada == null ? null : formaInformada.toUpperCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const formas = { PIX: 'PIX', DINHEIRO: 'DINHEIRO', CARTAO_DE_DEBITO: 'CARTAO_DEBITO', CARTAO_DEBITO: 'CARTAO_DEBITO', CARTAO_DE_CREDITO: 'CARTAO_CREDITO', CARTAO_CREDITO: 'CARTAO_CREDITO' };
  if (formaNormalizada && !formas[formaNormalizada]) falhar('forma_pagamento inválida.');
  return [id(body.cliente_id, 'cliente_id', true), id(body.caixa_id, 'caixa_id', true),
    decimal(body.desconto, 'desconto', '0'),
    texto(body.status === undefined ? 'PENDENTE' : body.status, 'status', 20, true),
    formaNormalizada ? formas[formaNormalizada] : null,
    texto(body.observacoes, 'observacoes'), decimal(body.troco, 'troco', '0')];
}
function dadosItem(body) {
  const tipo = texto(body.tipo_item, 'tipo_item', 10, true).toUpperCase();
  if (!['PRODUTO', 'SERVICO'].includes(tipo)) falhar('tipo_item deve ser PRODUTO ou SERVICO.');
  const produto = id(body.produto_id, 'produto_id', true);
  const servico = id(body.servico_id, 'servico_id', true);
  if ((tipo === 'PRODUTO' && (!produto || servico)) || (tipo === 'SERVICO' && (!servico || produto))) {
    falhar('Informe somente o identificador correspondente ao tipo do item.');
  }
  const quantidade = decimal(body.quantidade, 'quantidade', '1');
  if (Number(quantidade) <= 0) falhar('quantidade deve ser maior que zero.');
  const comissao = decimal(body.comissao_percentual, 'comissao_percentual', '0');
  const comissaoValor = decimal(body.comissao_valor, 'comissao_valor', '0');
  if (Number(comissao) > 100) falhar('comissao_percentual deve ser entre 0 e 100.');
  if (Number(comissao) > 0 && Number(comissaoValor) > 0) {
    falhar('Informe a comissão em percentual ou em valor, não nos dois formatos.');
  }
  const status = texto(body.status_verificacao === undefined ? 'PENDENTE' : body.status_verificacao, 'status_verificacao', 20, true);
  const verificador = id(body.verificado_por, 'verificado_por', true);
  if (status === 'PENDENTE' && verificador) falhar('Item pendente não deve informar verificado_por.');
  if (status !== 'PENDENTE' && !verificador) falhar('Informe verificado_por para um item verificado.');
  const desconto = decimal(body.desconto, 'desconto', '0');
  if (Number(desconto) < 0 || Number(desconto) > Number(quantidade) * Number(body.valor_unitario || 0)) falhar('desconto do item deve ficar entre zero e o total do item.');
  return [tipo, produto, servico, texto(body.descricao, 'descricao', 200, true), quantidade,
    decimal(body.valor_unitario, 'valor_unitario'), comissao, comissaoValor, desconto, status, verificador];
}
function itemConsomeEstoque(item) {
  return item && item.tipo_item === 'PRODUTO' && item.produto_id
    && String(item.status_verificacao || 'PENDENTE').toUpperCase() !== 'RECUSADA';
}
async function baixarEstoque(client, codEmp, produtoId, quantidade) {
  const resultado = await client.query(
    `UPDATE produtos SET estoque=ROUND(estoque-$3::numeric,6),atualizado_em=CURRENT_TIMESTAMP
      WHERE id=$1 AND cod_emp=$2 AND estoque IS NOT NULL AND estoque >= $3::numeric
      RETURNING id,estoque`, [produtoId, codEmp, quantidade],
  );
  if (!resultado.rows.length) falhar('Produto não encontrado ou estoque insuficiente para a venda.', 409);
}
async function devolverEstoque(client, codEmp, produtoId, quantidade) {
  await client.query(
    `UPDATE produtos SET estoque=ROUND(COALESCE(estoque,0)+$3::numeric,6),atualizado_em=CURRENT_TIMESTAMP
      WHERE id=$1 AND cod_emp=$2`, [produtoId, codEmp, quantidade],
  );
}
async function inserirItem(client, vendaId, codEmp, body) {
  const dados = dadosItem(body);
  const novo = { tipo_item: dados[0], produto_id: dados[1], quantidade: dados[4], status_verificacao: dados[9] };
  if (itemConsomeEstoque(novo)) await baixarEstoque(client, codEmp, novo.produto_id, novo.quantidade);
  return client.query(
    `INSERT INTO venda_itens (venda_id, tipo_item, produto_id, servico_id, descricao,
      quantidade, valor_unitario, valor_total, comissao_percentual, comissao_valor,
      desconto, status_verificacao, verificado_por, verificado_em, criado_em, cod_emp)
     VALUES ($1,$2,$3,$4,$5,$6,$7,ROUND($6::numeric*$7::numeric,2),$8,
       CASE WHEN $9::numeric > 0 THEN $9::numeric
            ELSE ROUND(ROUND($6::numeric*$7::numeric,2)*$8::numeric/100,2) END,$10,$11,$12,
        CASE WHEN $12::bigint IS NULL THEN NULL ELSE CURRENT_TIMESTAMP END,CURRENT_TIMESTAMP,$13) RETURNING *`,
    [vendaId, ...dados, codEmp],
  );
}
async function recalcular(client, vendaId) {
  const resultado = await client.query(
      `UPDATE vendas SET valor_venda = t.total + COALESCE((to_jsonb(vendas)->>'taxa_entrega')::numeric,0), comissao = t.comissao,
      atualizado_em = CURRENT_TIMESTAMP
       FROM (SELECT COALESCE(SUM(valor_total - COALESCE(desconto,0)),0) AS total,
                   COALESCE(SUM(comissao_valor),0) AS comissao
             FROM venda_itens WHERE venda_id = $1) t
     WHERE vendas.id = $1 RETURNING vendas.*`, [vendaId],
  );
  const venda = resultado.rows[0];
  if (Math.round(Number(venda.desconto) * 100) + Math.round(Number(venda.taxa_entrega || 0) * 100) > Math.round(Number(venda.valor_venda) * 100)) {
    falhar('desconto não pode superar o total dos itens.');
  }
  return venda;
}
async function comItens(client, venda) {
  const itens = await client.query('SELECT * FROM venda_itens WHERE venda_id = $1 AND cod_emp=$2 ORDER BY id', [venda.id, venda.cod_emp]);
  return { ...venda, itens: itens.rows };
}

function pagamentoEmDinheiro(observacoes) {
  return typeof observacoes === 'string'
    && /^Forma de pagamento:\s*Dinheiro(?:;|$)/i.test(observacoes.trim());
}

async function registrarVendaDinheiroNoCaixa(client, venda) {
  if (venda.forma_pagamento !== 'DINHEIRO' && !pagamentoEmDinheiro(venda.observacoes)) return;
  // A venda pode ser registrada mesmo sem caixa aberto. Nesse caso ela fica
  // sem vínculo com caixa e o financeiro apenas informa a situação ao usuário.
  if (!venda.caixa_id) return;

  const valorLiquido = Math.max(0, Number(venda.valor_venda || 0) - Number(venda.desconto || 0));
  if (valorLiquido <= 0) return;

  const resultado = await client.query(
    `UPDATE caixa
        SET saldo_final_informado = ROUND(
              COALESCE(saldo_final_informado, saldo_inicial) + $3::numeric, 2
            ),
            atualizado_em = CURRENT_TIMESTAMP
      WHERE id=$1 AND cod_emp=$2 AND status='ABERTO'
      RETURNING id,saldo_inicial,saldo_final_informado`,
    [venda.caixa_id, venda.cod_emp, valorLiquido.toFixed(2)],
  );
  if (!resultado.rows.length) {
    falhar('O caixa informado não existe ou já está fechado.', 409);
  }
}

async function listarVendas(req, res) {
  try {
    const vendas = await pool.query(
      `SELECT v.*, COALESCE((SELECT json_agg(i ORDER BY i.id) FROM venda_itens i WHERE i.venda_id = v.id), '[]'::json) AS itens
       FROM vendas v WHERE v.cod_emp = $1 AND v.cod_usu = $2 ORDER BY v.id DESC`, escopo(req),
    );
    return res.json({ sucesso: true, vendas: vendas.rows });
  } catch (erro) { return erroResposta(res, erro); }
}
async function listarVendasEmpresa(req, res) {
  try {
    const empresa = id(req.query.cod_emp, 'cod_emp');
    const vendas = await pool.query(
      `SELECT v.*, COALESCE((SELECT json_agg(i ORDER BY i.id) FROM venda_itens i
          WHERE i.venda_id=v.id AND i.cod_emp=v.cod_emp),'[]'::json) AS itens
         FROM vendas v WHERE v.cod_emp=$1 ORDER BY v.id DESC`, [empresa],
    );
    return res.json({ sucesso: true, vendas: vendas.rows });
  } catch (erro) { return erroResposta(res, erro); }
}
async function listarMinhasVendas(req, res) {
  try {
    const sessao = obterSessao(req);
    if (!sessao?.usuario?.id) falhar('Sessão não encontrada.', 401);
    const usuario = await pool.query('SELECT cod_usu FROM usuarios WHERE id=$1', [sessao.usuario.id]);
    if (!usuario.rows[0]?.cod_usu) falhar('Usuário sem código de identificação.', 404);
    const vendas = await pool.query(
      `SELECT v.*, (SELECT c.nome FROM clientes c WHERE c.id=v.cliente_id AND c.cod_emp=v.cod_emp LIMIT 1) AS cliente_nome,
        COALESCE((SELECT json_agg(i ORDER BY i.id) FROM venda_itens i WHERE i.venda_id=v.id AND i.cod_emp=v.cod_emp),'[]'::json) AS itens
       FROM vendas v WHERE v.cod_usu=$1 ORDER BY v.id DESC`, [usuario.rows[0].cod_usu]);
    return res.json({ sucesso:true, vendas:vendas.rows });
  } catch (erro) { return erroResposta(res, erro); }
}
async function listarVendasTodasEmpresas(req, res) {
  try {
    const usuario = obterSessao(req)?.usuario;
    if (!usuario) falhar('Sessão não encontrada.', 401);
    const admin = await pool.query(
      `SELECT 1 FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil
       WHERE u.id=$1 AND (u.cod_perfil=1 OR f.cod_fun::text IN ('0','1')
       OR UPPER(COALESCE(f.nome,''))='ADMINISTRADOR')`, [usuario.id]);
    if (!admin.rowCount) falhar('Somente administradores podem consultar todas as empresas.', 403);
    const vendas = await pool.query(
      `SELECT v.*, (SELECT u.nome FROM usuarios u WHERE u.cod_usu=v.cod_usu ORDER BY u.id LIMIT 1) AS vendedor_nome,
       (SELECT c.nome FROM clientes c WHERE c.id=v.cliente_id AND c.cod_emp=v.cod_emp LIMIT 1) AS cliente_nome,
       COALESCE((SELECT json_agg(i ORDER BY i.id) FROM venda_itens i
         WHERE i.venda_id=v.id AND i.cod_emp=v.cod_emp),'[]'::json) AS itens
       FROM vendas v ORDER BY v.id DESC`);
    return res.json({ sucesso: true, vendas: vendas.rows });
  } catch (erro) { return erroResposta(res, erro); }
}
async function buscarVenda(req, res) {
  try {
    const venda = await transacao(async (client) => comItens(client, await localizar(client, req)));
    return res.json({ sucesso: true, venda });
  } catch (erro) { return erroResposta(res, erro); }
}
async function criarVenda(req, res) {
  try {
    const body = corpo(req);
    const scope = escopo(req);
    const perfil = id(body.cod_perfil, 'cod_perfil');
    const codigo = id(body.cod_venda, 'cod_venda');
    const dados = dadosVenda(body);
    if (body.itens !== undefined && !Array.isArray(body.itens)) falhar('itens deve ser uma lista.');
    const venda = await transacao(async (client) => {
      await validarDescontos(client,scope[0],obterSessao(req)?.usuario?.id,body);
      let taxaEntrega;
      if (body.entrega != null) {
        try {
          const bairro = await obterBairro(client, scope[0], body.entrega.bairro_id);
          const entrega = validarEntrega({tipo_entrega:'ENTREGA',endereco_entrega:body.entrega.endereco}, bairro.taxa, true);
          if (entrega.taxaCentavos !== body.entrega.taxa_centavos) falhar('A taxa do bairro mudou. Selecione a opção de entrega novamente.', 409);
          taxaEntrega = bairro.taxa;
          dados[5] = [`Entrega em ${entrega.endereco} · ${bairro.nome}`, dados[5]].filter(Boolean).join('\n');
        } catch (erro) {
          if (erro.code || erro.status) throw erro;
          falhar(erro.message);
        }
      }
      // Serializa a checagem de códigos também quando a tabela não tem UNIQUE.
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`vendas:${scope[0]}:${scope[1]}:${codigo}`]);
      const existente = await client.query('SELECT id FROM vendas WHERE cod_emp=$1 AND cod_usu=$2 AND cod_venda=$3', [...scope, codigo]);
      if (existente.rows.length) falhar('cod_venda já cadastrado para esta empresa e usuário.', 409);
      const resultado = await client.query(
        `INSERT INTO vendas (cod_emp,cod_perfil,cod_usu,cod_venda,cliente_id,caixa_id,
         desconto,status,forma_pagamento,observacoes,troco,valor_venda,comissao,criado_em,atualizado_em)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,0,0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) RETURNING *`,
        [scope[0], perfil, scope[1], codigo, ...dados],
      );
      if(taxaEntrega !== undefined) {
        await client.query('UPDATE vendas SET taxa_entrega=$2 WHERE id=$1',[resultado.rows[0].id,taxaEntrega]);
      }
      for (const item of body.itens || []) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) falhar('Item inválido.');
         await inserirItem(client, resultado.rows[0].id, scope[0], item);
      }
      const atualizada = await recalcular(client, resultado.rows[0].id);
      await registrarVendaDinheiroNoCaixa(client, atualizada);
      return comItens(client, atualizada);
    });
    return res.status(201).json({ sucesso: true, venda });
  } catch (erro) { return erroResposta(res, erro); }
}
async function editarVenda(req, res) {
  try {
    const body = corpo(req);
    if (body.itens !== undefined) falhar('Edite os itens pelas rotas /itens.');
    const dados = dadosVenda(body);
    const venda = await transacao(async (client) => {
      const atual = await localizar(client, req);
      if(Number(body.desconto)!==Number(atual.desconto))await validarDescontos(client,atual.cod_emp,obterSessao(req)?.usuario?.id,body);
      await client.query(
        `UPDATE vendas SET cliente_id=$1,caixa_id=$2,desconto=$3,
         status=$4,forma_pagamento=$5,observacoes=$6,troco=$7,atualizado_em=CURRENT_TIMESTAMP WHERE id=$8`, [...dados, atual.id],
      );
      return comItens(client, await recalcular(client, atual.id));
    });
    return res.json({ sucesso: true, venda });
  } catch (erro) { return erroResposta(res, erro); }
}
async function excluirVenda(req, res) {
  try {
    await transacao(async (client) => {
      const venda = await localizar(client, req);
      await removerVenda(client, venda);
    });
    return res.json({ sucesso: true, mensagem: 'Venda e itens excluídos com sucesso.' });
  } catch (erro) { return erroResposta(res, erro); }
}
async function removerVenda(client, venda) {
  await client.query(
    `UPDATE produtos p SET estoque=ROUND(COALESCE(p.estoque,0)+it.quantidade,6),atualizado_em=CURRENT_TIMESTAMP
       FROM (SELECT produto_id,SUM(quantidade) AS quantidade FROM venda_itens
              WHERE venda_id=$1 AND cod_emp=$2 AND tipo_item='PRODUTO'
                AND status_verificacao <> 'RECUSADA' GROUP BY produto_id) it
      WHERE p.id=it.produto_id AND p.cod_emp=$2`, [venda.id, venda.cod_emp],
  );
  await client.query('DELETE FROM venda_itens WHERE venda_id=$1 AND cod_emp=$2', [venda.id, venda.cod_emp]);
  await client.query('DELETE FROM vendas WHERE id=$1 AND cod_emp=$2', [venda.id, venda.cod_emp]);
}
async function excluirVendaEmpresa(req, res) {
  try {
    await transacao(async (client) => removerVenda(client, await localizarEmpresaPorId(client, req)));
    return res.json({ sucesso: true, mensagem: 'Venda e itens excluídos com sucesso.' });
  } catch (erro) { return erroResposta(res, erro); }
}
async function resetarVendasEmpresa(req, res) {
  try {
    const codEmp = id(req.query.cod_emp, 'cod_emp');
    const usuarioId = id(req.usuarioConfirmado.id, 'usuario_id');
    const total = await transacao(async (client) => {
      const administrador = await client.query(
        `SELECT 1 FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil
          WHERE u.id=$2 AND (u.cod_emp=$1 OR EXISTS
            (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1))
            AND (u.cod_perfil=1 OR UPPER(COALESCE(f.cod_fun,'')) IN ('1','ADMIN','ADMINISTRADOR')
                 OR UPPER(COALESCE(f.nome,''))='ADMINISTRADOR') LIMIT 1`,
        [codEmp, usuarioId],
      );
      if (!administrador.rows.length) falhar('Somente administradores podem resetar o histórico de vendas.', 403);
      const vendas = await client.query('SELECT * FROM vendas WHERE cod_emp=$1 ORDER BY id FOR UPDATE', [codEmp]);
      for (const venda of vendas.rows) await removerVenda(client, venda);
      return vendas.rows.length;
    });
    return res.json({ sucesso: true, total, mensagem: total
      ? `${total} venda(s) removida(s) do histórico e das verificações.`
      : 'Não havia vendas para remover nesta empresa.' });
  } catch (erro) { return erroResposta(res, erro); }
}
async function verificarItemEmpresa(req, res) {
  try {
    const body = corpo(req);
    const status = texto(body.status_verificacao, 'status_verificacao', 20, true).toUpperCase();
    if (!['CONFIRMADA', 'RECUSADA'].includes(status)) falhar('status_verificacao deve ser CONFIRMADA ou RECUSADA.');
    const verificador = id(body.verificado_por, 'verificado_por');
    const itemId = id(req.params.id, 'id do item');
    const venda = await transacao(async (client) => {
      const atual = await localizarEmpresaPorId(client, req);
      const anterior = await client.query(
        'SELECT * FROM venda_itens WHERE venda_id=$1 AND id=$2 AND cod_emp=$3 FOR UPDATE',
        [atual.id, itemId, atual.cod_emp],
      );
      if (!anterior.rows.length) falhar('Item não encontrado nesta venda.', 404);
      if (String(anterior.rows[0].status_verificacao).toUpperCase() !== 'PENDENTE') {
        falhar('Este item já foi verificado.', 409);
      }
      if (status === 'RECUSADA' && itemConsomeEstoque(anterior.rows[0])) {
        await devolverEstoque(client, atual.cod_emp, anterior.rows[0].produto_id, anterior.rows[0].quantidade);
      }
      await client.query(
        `UPDATE venda_itens SET status_verificacao=$1,verificado_por=$2,verificado_em=CURRENT_TIMESTAMP
          WHERE venda_id=$3 AND id=$4 AND cod_emp=$5`,
        [status, verificador, atual.id, itemId, atual.cod_emp],
      );
      await client.query(
        `UPDATE vendas SET status=estado.status,atualizado_em=CURRENT_TIMESTAMP
           FROM (SELECT CASE
                   WHEN BOOL_AND(status_verificacao='PENDENTE') THEN 'PENDENTE'
                   WHEN BOOL_AND(status_verificacao='CONFIRMADA') THEN 'CONFIRMADA'
                   WHEN BOOL_AND(status_verificacao='RECUSADA') THEN 'RECUSADA'
                   ELSE 'PARCIAL' END AS status
                   FROM venda_itens WHERE venda_id=$1 AND cod_emp=$2) estado
          WHERE vendas.id=$1 AND vendas.cod_emp=$2`, [atual.id, atual.cod_emp],
      );
      const atualizada = await client.query('SELECT * FROM vendas WHERE id=$1 AND cod_emp=$2', [atual.id, atual.cod_emp]);
      return comItens(client, atualizada.rows[0]);
    });
    return res.json({ sucesso: true, venda });
  } catch (erro) { return erroResposta(res, erro); }
}
function operacaoItens(operacao) {
  return async (req, res) => {
    try {
      const resultado = await transacao(async (client) => {
        const venda = await localizar(client, req);
        const itemId = req.params.id === undefined ? null : id(req.params.id, 'id do item');
        if (operacao === 'listar' || operacao === 'buscar') {
          const itens = await client.query(`SELECT * FROM venda_itens WHERE venda_id=$1 AND cod_emp=$2${itemId ? ' AND id=$3' : ''} ORDER BY id`, itemId ? [venda.id, venda.cod_emp, itemId] : [venda.id, venda.cod_emp]);
          if (itemId && !itens.rows.length) falhar('Item não encontrado nesta venda.', 404);
          return itemId ? { item: itens.rows[0] } : { itens: itens.rows };
        }
        let item;
        if (operacao === 'criar') {
          await validarDescontos(client,venda.cod_emp,obterSessao(req)?.usuario?.id,{itens:[corpo(req)]});
          item = (await inserirItem(client, venda.id, venda.cod_emp, corpo(req))).rows[0];
        } else if (operacao === 'editar') {
          const body = corpo(req);
          const editorId = id(obterSessao(req)?.usuario?.id, 'editor_id');
          await validarDescontos(client,venda.cod_emp,editorId,{itens:[body]});
          const administrador = await client.query(
            `SELECT 1 FROM usuarios u LEFT JOIN funcoes f ON f.id=u.cod_perfil
              WHERE u.id=$2 AND (u.cod_emp=$1 OR EXISTS
                (SELECT 1 FROM usuario_empresas ue WHERE ue.cod_usu=u.cod_usu AND ue.emp_codi=$1))
                AND (u.cod_perfil=1 OR UPPER(COALESCE(f.cod_fun,'')) IN ('1','ADMIN','ADMINISTRADOR')
                     OR UPPER(COALESCE(f.nome,''))='ADMINISTRADOR') LIMIT 1`,
            [venda.cod_emp, editorId],
          );
          if (!administrador.rows.length) falhar('Somente administradores podem editar itens em verificação.', 403);
          const dados = dadosItem(body);
          const anterior = await client.query(
            'SELECT * FROM venda_itens WHERE venda_id=$1 AND id=$2 AND cod_emp=$3 FOR UPDATE',
            [venda.id, itemId, venda.cod_emp],
          );
          if (!anterior.rows.length) falhar('Item não encontrado nesta venda.', 404);
          if (itemConsomeEstoque(anterior.rows[0])) {
            await devolverEstoque(client, venda.cod_emp, anterior.rows[0].produto_id, anterior.rows[0].quantidade);
          }
          const novo = { tipo_item: dados[0], produto_id: dados[1], quantidade: dados[4], status_verificacao: dados[8] };
          if (itemConsomeEstoque(novo)) await baixarEstoque(client, venda.cod_emp, novo.produto_id, novo.quantidade);
          const resultado = await client.query(
            `UPDATE venda_itens SET tipo_item=$1,produto_id=$2,servico_id=$3,descricao=$4,
             quantidade=$5,valor_unitario=$6,valor_total=ROUND($5::numeric*$6::numeric,2),
             comissao_percentual=$7,
             comissao_valor=CASE WHEN $8::numeric > 0 THEN $8::numeric
               ELSE ROUND(ROUND($5::numeric*$6::numeric,2)*$7::numeric/100,2) END,
             desconto=$11,status_verificacao=$9,verificado_por=$10,
             verificado_em=CASE WHEN $10::bigint IS NULL THEN NULL ELSE CURRENT_TIMESTAMP END
              WHERE venda_id=$12 AND id=$13 AND cod_emp=$14 RETURNING *`, [dados[0],dados[1],dados[2],dados[3],dados[4],dados[5],dados[6],dados[7],dados[9],dados[10],dados[8],venda.id,itemId,venda.cod_emp],
          );
          if (!resultado.rows.length) falhar('Item não encontrado nesta venda.', 404);
          item = resultado.rows[0];
        } else {
          const resultado = await client.query('DELETE FROM venda_itens WHERE venda_id=$1 AND id=$2 AND cod_emp=$3 RETURNING *', [venda.id, itemId, venda.cod_emp]);
          if (!resultado.rows.length) falhar('Item não encontrado nesta venda.', 404);
          if (itemConsomeEstoque(resultado.rows[0])) {
            await devolverEstoque(client, venda.cod_emp, resultado.rows[0].produto_id, resultado.rows[0].quantidade);
          }
        }
        const atualizada = await recalcular(client, venda.id);
        return { ...(item ? { item } : { mensagem: 'Item excluído com sucesso.' }), venda: atualizada };
      });
      return res.status(operacao === 'criar' ? 201 : 200).json({ sucesso: true, ...resultado });
    } catch (erro) { return erroResposta(res, erro); }
  };
}
module.exports = { listarVendas, listarVendasEmpresa, listarMinhasVendas, listarVendasTodasEmpresas, buscarVenda, criarVenda, editarVenda, excluirVenda,
  excluirVendaEmpresa, resetarVendasEmpresa, verificarItemEmpresa,
  listarItens: operacaoItens('listar'), buscarItem: operacaoItens('buscar'),
  criarItem: operacaoItens('criar'), editarItem: operacaoItens('editar'), excluirItem: operacaoItens('excluir') };
