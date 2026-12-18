BEGIN;
CREATE TABLE IF NOT EXISTS catalogo_planos (
  nome varchar(60) PRIMARY KEY,
  preco numeric(10,2) NOT NULL CHECK (preco >= 0),
  desconto numeric(5,2) NOT NULL DEFAULT 0 CHECK (desconto BETWEEN 0 AND 100),
  ativo boolean NOT NULL DEFAULT true,
  valor numeric(10,2) GENERATED ALWAYS AS (round(preco * (100-desconto)/100,2)) STORED
);
CREATE UNIQUE INDEX IF NOT EXISTS catalogo_planos_nome ON catalogo_planos(lower(nome));
INSERT INTO catalogo_planos(nome,preco) VALUES
  ('Essencial',49.90),('Profissional',89.90),('Multilojas',149.90)
ON CONFLICT DO NOTHING;
COMMIT;
