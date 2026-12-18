ALTER TABLE public.app_web_config
  ADD COLUMN IF NOT EXISTS pedidos_somente_hoje BOOLEAN NOT NULL DEFAULT FALSE;
