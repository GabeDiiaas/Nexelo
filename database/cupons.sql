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
SELECT id,produto_id FROM public.cupons ON CONFLICT DO NOTHING;
