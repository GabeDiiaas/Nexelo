-- Telas adicionadas depois do cadastro inicial de permissões.
-- O comando é idempotente: telas já existentes não são alteradas ou duplicadas.
WITH novas_telas (cod_tela) AS (
  VALUES
    ('13'), -- Empresas
    ('14'), -- Minhas vendas
    ('15')  -- Verificação de vendas
)
INSERT INTO telas (cod_perfil, cod_tela)
SELECT NULL, novas_telas.cod_tela
FROM novas_telas
WHERE NOT EXISTS (
  SELECT 1 FROM telas existente WHERE existente.cod_tela = novas_telas.cod_tela
);
