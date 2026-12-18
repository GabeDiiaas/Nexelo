BEGIN;

ALTER TABLE public.app_web_config
  ADD COLUMN IF NOT EXISTS somente_catalogo_proprio BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS public.app_web_catalogo (
  id UUID PRIMARY KEY,
  cod_emp BIGINT NOT NULL REFERENCES public.empresa(id_empresa),
  nome VARCHAR(120) NOT NULL,
  descricao VARCHAR(1000) NOT NULL DEFAULT '',
  categoria VARCHAR(80) NOT NULL DEFAULT '',
  valor NUMERIC(10,2) NOT NULL CHECK (valor >= 0),
  estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  imagem BYTEA
);

CREATE INDEX IF NOT EXISTS app_web_catalogo_empresa_idx ON public.app_web_catalogo(cod_emp, nome);

COMMIT;
