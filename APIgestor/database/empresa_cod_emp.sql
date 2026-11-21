-- Cada empresa possui um código interno próprio para separar os dados do sistema.
-- Empresas antigas sem código recebem o mesmo valor de sua chave primária.
UPDATE public.empresa
   SET cod_emp = id_empresa
 WHERE cod_emp IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS empresa_cod_emp_unique
    ON public.empresa (cod_emp);

CREATE OR REPLACE FUNCTION public.preencher_empresa_cod_emp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.cod_emp IS NULL THEN
    NEW.cod_emp := NEW.id_empresa;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS empresa_preencher_cod_emp ON public.empresa;
CREATE TRIGGER empresa_preencher_cod_emp
BEFORE INSERT ON public.empresa
FOR EACH ROW
EXECUTE FUNCTION public.preencher_empresa_cod_emp();

ALTER TABLE public.empresa
  ALTER COLUMN cod_emp SET NOT NULL;
