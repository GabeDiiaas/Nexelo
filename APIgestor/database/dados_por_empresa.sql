-- Vincula os cadastros operacionais existentes à empresa 1 e torna o vínculo obrigatório.
-- As unicidades passam a valer dentro de cada empresa, permitindo códigos iguais em empresas diferentes.
UPDATE public.clientes SET cod_emp = 1 WHERE cod_emp IS NULL;
UPDATE public.produtos SET cod_emp = 1 WHERE cod_emp IS NULL;
UPDATE public.servicos SET cod_emp = 1 WHERE cod_emp IS NULL;
UPDATE public.adicionais SET cod_emp = 1 WHERE cod_emp IS NULL;
UPDATE public.cargos SET cod_emp = 1 WHERE cod_emp IS NULL;
UPDATE public.funcionarios SET cod_emp = 1 WHERE cod_emp IS NULL;
UPDATE public.venda_itens item
   SET cod_emp = venda.cod_emp
  FROM public.vendas venda
 WHERE item.venda_id = venda.id AND item.cod_emp IS NULL;

ALTER TABLE public.clientes ALTER COLUMN cod_emp SET NOT NULL;
ALTER TABLE public.produtos ALTER COLUMN cod_emp SET NOT NULL;
ALTER TABLE public.servicos ALTER COLUMN cod_emp SET NOT NULL;
ALTER TABLE public.adicionais ALTER COLUMN cod_emp SET NOT NULL;
ALTER TABLE public.cargos ALTER COLUMN cod_emp SET NOT NULL;
ALTER TABLE public.funcionarios ALTER COLUMN cod_emp SET NOT NULL;
ALTER TABLE public.venda_itens ALTER COLUMN cod_emp SET NOT NULL;

ALTER TABLE public.clientes DROP CONSTRAINT IF EXISTS clientes_cpf_cnpj_key;
ALTER TABLE public.clientes ADD CONSTRAINT clientes_empresa_cpf_cnpj_key UNIQUE (cod_emp, cpf_cnpj);
DO $$
DECLARE constraint_row RECORD;
BEGIN
  FOR constraint_row IN
    SELECT DISTINCT con.conname
      FROM pg_constraint con
      JOIN pg_class tbl ON tbl.oid = con.conrelid
      JOIN pg_attribute att ON att.attrelid = tbl.oid AND att.attnum = ANY(con.conkey)
     WHERE tbl.relname = 'produtos'
       AND con.contype = 'u'
       AND array_length(con.conkey, 1) = 1
       AND att.attname IN ('cod_prod', 'codigo_barras')
  LOOP
    EXECUTE format('ALTER TABLE public.produtos DROP CONSTRAINT IF EXISTS %I', constraint_row.conname);
  END LOOP;
END $$;
ALTER TABLE public.produtos DROP CONSTRAINT IF EXISTS produtos_codigo_key;
ALTER TABLE public.produtos DROP CONSTRAINT IF EXISTS produtos_cod_prod_key;
ALTER TABLE public.produtos DROP CONSTRAINT IF EXISTS produtos_codigo_barras_key;
ALTER TABLE public.produtos ADD CONSTRAINT produtos_empresa_codigo_key UNIQUE (cod_emp, cod_prod);
ALTER TABLE public.produtos ADD CONSTRAINT produtos_empresa_codigo_barras_key UNIQUE (cod_emp, codigo_barras);
ALTER TABLE public.servicos DROP CONSTRAINT IF EXISTS servicos_codigo_key;
ALTER TABLE public.servicos ADD CONSTRAINT servicos_empresa_codigo_key UNIQUE (cod_emp, codigo);
ALTER TABLE public.adicionais DROP CONSTRAINT IF EXISTS adicionais_cod_adicional_key;
ALTER TABLE public.adicionais ADD CONSTRAINT adicionais_empresa_codigo_key UNIQUE (cod_emp, cod_adicional);
ALTER TABLE public.funcionarios DROP CONSTRAINT IF EXISTS funcionarios_cpf_key;
ALTER TABLE public.funcionarios ADD CONSTRAINT funcionarios_empresa_cpf_key UNIQUE (cod_emp, cpf);

ALTER TABLE public.clientes DROP CONSTRAINT IF EXISTS clientes_empresa_fk;
ALTER TABLE public.clientes ADD CONSTRAINT clientes_empresa_fk FOREIGN KEY (cod_emp) REFERENCES public.empresa (cod_emp);
ALTER TABLE public.produtos DROP CONSTRAINT IF EXISTS produtos_empresa_fk;
ALTER TABLE public.produtos ADD CONSTRAINT produtos_empresa_fk FOREIGN KEY (cod_emp) REFERENCES public.empresa (cod_emp);
ALTER TABLE public.servicos DROP CONSTRAINT IF EXISTS servicos_empresa_fk;
ALTER TABLE public.servicos ADD CONSTRAINT servicos_empresa_fk FOREIGN KEY (cod_emp) REFERENCES public.empresa (cod_emp);
ALTER TABLE public.adicionais DROP CONSTRAINT IF EXISTS adicionais_empresa_fk;
ALTER TABLE public.adicionais ADD CONSTRAINT adicionais_empresa_fk FOREIGN KEY (cod_emp) REFERENCES public.empresa (cod_emp);
ALTER TABLE public.cargos DROP CONSTRAINT IF EXISTS cargos_empresa_fk;
ALTER TABLE public.cargos ADD CONSTRAINT cargos_empresa_fk FOREIGN KEY (cod_emp) REFERENCES public.empresa (cod_emp);
ALTER TABLE public.funcionarios DROP CONSTRAINT IF EXISTS funcionarios_empresa_fk;
ALTER TABLE public.funcionarios ADD CONSTRAINT funcionarios_empresa_fk FOREIGN KEY (cod_emp) REFERENCES public.empresa (cod_emp);
ALTER TABLE public.venda_itens DROP CONSTRAINT IF EXISTS venda_itens_empresa_fk;
ALTER TABLE public.venda_itens ADD CONSTRAINT venda_itens_empresa_fk FOREIGN KEY (cod_emp) REFERENCES public.empresa (cod_emp);

CREATE INDEX IF NOT EXISTS clientes_cod_emp_idx ON public.clientes (cod_emp);
CREATE INDEX IF NOT EXISTS produtos_cod_emp_idx ON public.produtos (cod_emp);
CREATE INDEX IF NOT EXISTS servicos_cod_emp_idx ON public.servicos (cod_emp);
CREATE INDEX IF NOT EXISTS adicionais_cod_emp_idx ON public.adicionais (cod_emp);
CREATE INDEX IF NOT EXISTS cargos_cod_emp_idx ON public.cargos (cod_emp);
CREATE INDEX IF NOT EXISTS funcionarios_cod_emp_idx ON public.funcionarios (cod_emp);
CREATE INDEX IF NOT EXISTS venda_itens_cod_emp_idx ON public.venda_itens (cod_emp);

-- Permite disponibilizar um serviço cadastrado em uma empresa para outras
-- empresas às quais o usuário atual também tem acesso.
CREATE TABLE IF NOT EXISTS public.servicos_empresas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cod_servico BIGINT NOT NULL,
    cod_emp BIGINT NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_servicos_empresas_servico
        FOREIGN KEY (cod_servico) REFERENCES public.servicos (id) ON DELETE RESTRICT,
    CONSTRAINT fk_servicos_empresas_empresa
        FOREIGN KEY (cod_emp) REFERENCES public.empresa (cod_emp) ON DELETE RESTRICT,
    CONSTRAINT uq_servicos_empresas UNIQUE (cod_servico, cod_emp)
);

CREATE INDEX IF NOT EXISTS servicos_empresas_cod_emp_idx
    ON public.servicos_empresas (cod_emp, ativo);

-- Cada empresa vinculada ao produto mantém seu próprio estoque.
ALTER TABLE public.produtos_empresas
    ADD COLUMN IF NOT EXISTS estoque NUMERIC(15,2) NOT NULL DEFAULT 0;

UPDATE public.produtos_empresas pe
   SET estoque = p.estoque
  FROM public.produtos p
 WHERE p.id = pe.cod_prod AND pe.estoque = 0 AND COALESCE(p.estoque, 0) <> 0;
