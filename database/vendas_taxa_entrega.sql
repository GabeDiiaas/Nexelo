ALTER TABLE public.vendas
  ADD COLUMN IF NOT EXISTS taxa_entrega NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (taxa_entrega >= 0);
