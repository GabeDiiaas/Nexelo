ALTER TABLE public.app_web_config
  ADD COLUMN IF NOT EXISTS aprovar_pedidos_automaticamente BOOLEAN NOT NULL DEFAULT FALSE;
