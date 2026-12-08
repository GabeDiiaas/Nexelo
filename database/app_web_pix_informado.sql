ALTER TABLE public.app_web_pedidos
  ADD COLUMN IF NOT EXISTS pix_informado_pago BOOLEAN NOT NULL DEFAULT FALSE;
