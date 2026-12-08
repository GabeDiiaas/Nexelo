ALTER TABLE public.app_web_config
  ADD COLUMN IF NOT EXISTS aceita_agendamento BOOLEAN NOT NULL DEFAULT FALSE;
