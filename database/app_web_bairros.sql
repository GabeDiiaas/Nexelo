BEGIN;
CREATE TABLE IF NOT EXISTS public.app_web_bairros (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cod_emp BIGINT NOT NULL REFERENCES public.empresa(id_empresa),
  nome VARCHAR(120) NOT NULL,
  taxa NUMERIC(15,2) NOT NULL CHECK (taxa >= 0),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS app_web_bairros_nome_empresa_idx ON public.app_web_bairros (cod_emp, lower(trim(nome)));
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS bairro_entrega VARCHAR(120);
ALTER TABLE public.app_web_entregas ADD COLUMN IF NOT EXISTS bairro_entrega VARCHAR(120);
COMMIT;
