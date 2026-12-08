ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS codigo_entrega_hash TEXT;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS codigo_entrega_tentativas INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS codigo_entrega_bloqueado_ate TIMESTAMP;
