ALTER TABLE app_web_config ADD COLUMN IF NOT EXISTS preparo_minutos integer CHECK (preparo_minutos > 0 AND preparo_minutos <= 1440);
