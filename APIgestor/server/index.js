const app = require('./app');

const porta = Number(process.env.PORT || 3000);

const servidor = app.listen(porta, '0.0.0.0', () => {
  console.log(`API executando na porta ${porta}`);
});

servidor.on('error', (erro) => {
  console.error(`Não foi possível iniciar a API na porta ${porta}:`, erro.message);
  process.exitCode = 1;
});
