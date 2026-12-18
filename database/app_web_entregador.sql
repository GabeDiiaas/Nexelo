BEGIN;
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS taxa_entrega NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (taxa_entrega >= 0);
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS aceita_entregas BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS tipo_entrega VARCHAR(20) NOT NULL DEFAULT 'RETIRADA';
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS endereco_entrega TEXT;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS taxa_entrega NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (taxa_entrega >= 0);
CREATE TABLE IF NOT EXISTS public.app_web_entregas (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cod_emp BIGINT NOT NULL REFERENCES public.empresa(id_empresa),
  pedido_id BIGINT UNIQUE REFERENCES public.app_web_pedidos(id) ON DELETE SET NULL,
  pedido_numero BIGINT NOT NULL,
  entregador_id BIGINT NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  cliente_nome VARCHAR(120) NOT NULL,
  telefone VARCHAR(30) NOT NULL,
  endereco_entrega TEXT NOT NULL,
  taxa NUMERIC(15,2) NOT NULL CHECK (taxa >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'ACEITA' CHECK (status IN ('ACEITA','EM_ROTA','CONCLUIDA','CANCELADA')),
  aceita_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finalizada_em TIMESTAMP
);
CREATE INDEX IF NOT EXISTS app_web_entregas_usuario_idx ON public.app_web_entregas(cod_emp,entregador_id,aceita_em DESC);
ALTER TABLE public.app_web_entregas ADD COLUMN IF NOT EXISTS chegada_em TIMESTAMPTZ;
-- Confira se o código 20 está livre para a tela Entregador.
INSERT INTO public.telas (cod_usu,cod_tela)
SELECT NULL,'20' WHERE NOT EXISTS (SELECT 1 FROM public.telas WHERE cod_tela::text='20');
COMMIT;
