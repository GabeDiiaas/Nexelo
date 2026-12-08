CREATE TABLE IF NOT EXISTS public.app_web_clientes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cod_emp BIGINT NOT NULL REFERENCES public.empresa(id_empresa),
  nome VARCHAR(120) NOT NULL,
  telefone VARCHAR(30) NOT NULL,
  nome_normalizado TEXT NOT NULL,
  telefone_normalizado TEXT NOT NULL,
  criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (cod_emp, nome_normalizado, telefone_normalizado)
);

INSERT INTO public.app_web_clientes (cod_emp,nome,telefone,nome_normalizado,telefone_normalizado,criado_em,atualizado_em)
SELECT DISTINCT ON (cod_emp, lower(trim(cliente_nome)), COALESCE(NULLIF(regexp_replace(telefone, '[^0-9]', '', 'g'),''),lower(trim(telefone))))
  cod_emp, trim(cliente_nome), trim(telefone), lower(trim(cliente_nome)), COALESCE(NULLIF(regexp_replace(telefone, '[^0-9]', '', 'g'),''),lower(trim(telefone))), criado_em, atualizado_em
FROM public.app_web_pedidos
WHERE trim(cliente_nome) <> '' AND trim(telefone) <> ''
ORDER BY cod_emp, lower(trim(cliente_nome)), COALESCE(NULLIF(regexp_replace(telefone, '[^0-9]', '', 'g'),''),lower(trim(telefone))), criado_em DESC, id DESC
ON CONFLICT (cod_emp,nome_normalizado,telefone_normalizado) DO NOTHING;
