ALTER TABLE public.app_web_entregas
  ADD COLUMN IF NOT EXISTS chegada_em TIMESTAMPTZ;
