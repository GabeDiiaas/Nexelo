CREATE TABLE IF NOT EXISTS gerenciador_vendas (
  cod_emp bigint NOT NULL,
  usuario_id bigint NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  cupom boolean NOT NULL DEFAULT true,
  desconto boolean NOT NULL DEFAULT true,
  PRIMARY KEY (cod_emp, usuario_id)
);
