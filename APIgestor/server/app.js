require('dotenv').config();

const express = require('express');
const pagamentosRouter = require('./routes/pagamentos');
const vendasRouter = require('./routes/vendas');
const servicosRouter = require('./routes/servicos');
const produtosRouter = require('./routes/produtos');
const clientesRouter = require('./routes/clientes');
const empresasRouter = require('./routes/empresas');
const usuariosRouter = require('./routes/usuarios');
const funcionariosRouter = require('./routes/funcionarios');
const cargosRouter = require('./routes/cargos');
const funcoesRouter = require('./routes/funcoes');
const adicionaisRouter = require('./routes/adicionais');
const categoriasRouter = require('./routes/categorias');
const solicitacoesComissaoRouter = require('./routes/solicitacoesComissao');
const financeiroRouter = require('./routes/financeiro');
const extratoRouter = require('./routes/extrato');
const authRouter = require('./routes/auth');
const appWebRouter = require('./routes/appWeb');
const entregadorRouter = require('./routes/entregador');
const suporteRouter = require('./routes/suporte');
const pool = require('./database');
const { obterSessao } = require('./session');

const app = express();

app.use(express.json({ limit: '7mb' }));

app.get('/saude', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use(async function validarAcessoSessao(req, res, next) {
  if (req.path === '/usuarios/login' || req.path === '/auth/logout' || req.path.startsWith('/app-web/publico/')) return next();
  if (req.path.startsWith('/suporte/central/')) return next();
  try {
    const usuario = obterSessao(req)?.usuario;
    if (!usuario) return next();
    const { rows } = await pool.query(
      'SELECT acesso_ativo, versao_acesso FROM usuarios WHERE id=$1', [usuario.id],
    );
    if (!rows[0]?.acesso_ativo || rows[0].versao_acesso !== (usuario.versao_acesso ?? 0)) {
      return res.status(401).json({ sucesso: false, mensagem: 'Seu acesso foi encerrado. Entre novamente para continuar.' });
    }
    return next();
  } catch (erro) {
    console.error('Erro ao validar acesso da sessão:', erro.code || erro.name);
    return res.status(503).json({ sucesso: false, mensagem: 'Não foi possível verificar o acesso.' });
  }
});

app.use('/usuarios', usuariosRouter);
app.use('/auth', authRouter);
app.use('/app-web', appWebRouter);
app.use('/entregador', entregadorRouter);
app.use('/suporte', suporteRouter);
app.use('/funcionarios', funcionariosRouter);
app.use('/cargos', cargosRouter);
app.use('/funcoes', funcoesRouter);
app.use('/adicionais', adicionaisRouter);
app.use('/categorias', categoriasRouter);
app.use('/solicitacoes-comissao', solicitacoesComissaoRouter);
app.use('/empresas', empresasRouter);
app.use('/clientes', clientesRouter);
app.use('/produtos', produtosRouter);
app.use('/servicos', servicosRouter);
app.use('/vendas', vendasRouter);
app.use('/pagamentos', pagamentosRouter);
app.use('/financeiro', financeiroRouter);
app.use('/extrato', extratoRouter);

app.use((_req, res) => {
  res.status(404).json({ mensagem: 'Rota não encontrada.' });
});

module.exports = app;
