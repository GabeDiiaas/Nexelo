BEGIN;
CREATE TABLE IF NOT EXISTS suporte_chamados (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cod_emp BIGINT NOT NULL REFERENCES empresa(id_empresa),
  usuario_id BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
  solicitante VARCHAR(120) NOT NULL,
  assunto VARCHAR(140) NOT NULL,
  prioridade VARCHAR(10) NOT NULL DEFAULT 'normal' CHECK (prioridade IN ('normal', 'alta', 'urgente')),
  resolvido BOOLEAN NOT NULL DEFAULT FALSE,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE suporte_chamados ADD COLUMN IF NOT EXISTS avaliacao SMALLINT CHECK (avaliacao BETWEEN 1 AND 5);
CREATE TABLE IF NOT EXISTS suporte_mensagens (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chamado_id BIGINT NOT NULL REFERENCES suporte_chamados(id) ON DELETE CASCADE,
  autor VARCHAR(120) NOT NULL,
  equipe BOOLEAN NOT NULL DEFAULT FALSE,
  texto VARCHAR(3000) NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS suporte_chamados_empresa_idx ON suporte_chamados(cod_emp, atualizado_em DESC);
ALTER TABLE suporte_mensagens
  ADD COLUMN IF NOT EXISTS imagem BYTEA,
  ADD COLUMN IF NOT EXISTS imagem_tipo TEXT;
CREATE INDEX IF NOT EXISTS suporte_mensagens_chamado_idx ON suporte_mensagens(chamado_id, id);
COMMIT;
