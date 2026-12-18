CREATE TABLE IF NOT EXISTS public.cupons (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cod_emp BIGINT NOT NULL REFERENCES public.empresa(id_empresa),
  produto_id BIGINT NOT NULL REFERENCES public.produtos(id) ON DELETE RESTRICT,
  nome VARCHAR(120) NOT NULL,
  codigo VARCHAR(50),
  percentual NUMERIC(5,2) NOT NULL CHECK (percentual > 0 AND percentual <= 100),
  app_web BOOLEAN NOT NULL DEFAULT FALSE,
  vender BOOLEAN NOT NULL DEFAULT FALSE,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (app_web OR vender),
  CHECK (codigo IS NULL OR codigo ~ '^[A-Z0-9_-]{1,50}$')
);
CREATE UNIQUE INDEX IF NOT EXISTS cupons_codigo_empresa_unique ON public.cupons (cod_emp, upper(codigo)) WHERE codigo IS NOT NULL;
ALTER TABLE public.cupons ADD COLUMN IF NOT EXISTS data_validade DATE;
CREATE INDEX IF NOT EXISTS cupons_empresa_produto ON public.cupons (cod_emp, produto_id) WHERE ativo;
CREATE TABLE IF NOT EXISTS public.cupom_produtos (
  cupom_id BIGINT NOT NULL REFERENCES public.cupons(id) ON DELETE CASCADE,
  produto_id BIGINT NOT NULL REFERENCES public.produtos(id) ON DELETE RESTRICT,
  PRIMARY KEY (cupom_id, produto_id)
);
INSERT INTO public.cupom_produtos (cupom_id,produto_id)
SELECT id,produto_id FROM public.cupons WHERE produto_id IS NOT NULL ON CONFLICT DO NOTHING;

BEGIN;
ALTER TABLE public.cupons
  ALTER COLUMN produto_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS servico_id BIGINT REFERENCES public.servicos(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS destaque_vitrine BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS geral BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.cupons DROP CONSTRAINT IF EXISTS cupons_um_tipo_de_item;
ALTER TABLE public.cupons ADD CONSTRAINT cupons_um_tipo_de_item
  CHECK (
    (geral AND codigo IS NOT NULL AND produto_id IS NULL AND servico_id IS NULL)
    OR (NOT geral AND ((produto_id IS NULL) <> (servico_id IS NULL)))
  );

CREATE TABLE IF NOT EXISTS public.cupom_servicos (
  cupom_id BIGINT NOT NULL REFERENCES public.cupons(id) ON DELETE CASCADE,
  servico_id BIGINT NOT NULL REFERENCES public.servicos(id) ON DELETE RESTRICT,
  PRIMARY KEY (cupom_id, servico_id)
);
COMMIT;
