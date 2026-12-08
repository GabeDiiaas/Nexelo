ALTER TABLE public.app_web_config
  ADD COLUMN IF NOT EXISTS horarios_semanais JSONB NOT NULL DEFAULT '[]'::jsonb;
