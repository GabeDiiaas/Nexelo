ALTER TABLE caixa ADD COLUMN IF NOT EXISTS saldo_inicial_pix NUMERIC(15,2)
  CHECK (saldo_inicial_pix IS NULL OR (saldo_inicial_pix >= 0 AND saldo_inicial = 0));

