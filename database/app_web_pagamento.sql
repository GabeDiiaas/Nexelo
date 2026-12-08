ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS aceita_troco BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS forma_pagamento VARCHAR(30);
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS troco_para NUMERIC(15,2);
