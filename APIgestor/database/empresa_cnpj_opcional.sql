-- Permite cadastrar empresas sem CNPJ.
-- A restrição UNIQUE existente continua impedindo CNPJs duplicados quando informados.
ALTER TABLE public.empresa
  ALTER COLUMN cnpj DROP NOT NULL;
