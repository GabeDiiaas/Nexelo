CREATE TABLE IF NOT EXISTS public.app_web_config (
  cod_emp BIGINT PRIMARY KEY REFERENCES public.empresa(id_empresa),
  titulo VARCHAR(120) NOT NULL DEFAULT '',
  descricao TEXT NOT NULL DEFAULT '',
  cor VARCHAR(7) NOT NULL DEFAULT '#0969da',
  ativo BOOLEAN NOT NULL DEFAULT FALSE,
  produtos JSONB NOT NULL DEFAULT '[]'::jsonb,
  servicos JSONB NOT NULL DEFAULT '[]'::jsonb,
  atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.app_web_pedidos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cod_emp BIGINT NOT NULL REFERENCES public.empresa(id_empresa),
  cliente_nome VARCHAR(120) NOT NULL,
  telefone VARCHAR(30) NOT NULL,
  observacao TEXT NOT NULL DEFAULT '',
  itens JSONB NOT NULL,
  total NUMERIC(15,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','APROVADO','RECUSADO','PREPARO','PRONTO','SAIU_ENTREGA','ENTREGUE','CANCELADO')),
  criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS app_web_pedidos_empresa_idx ON public.app_web_pedidos (cod_emp, criado_em DESC);
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS instagram VARCHAR(500) NOT NULL DEFAULT '';
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS facebook VARCHAR(500) NOT NULL DEFAULT '';
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(30) NOT NULL DEFAULT '';
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS horario TEXT NOT NULL DEFAULT '';
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS horarios_semanais JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS agendado_para TIMESTAMP WITHOUT TIME ZONE;
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS endereco TEXT NOT NULL DEFAULT '';
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS aceita_troco BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS formas_pagamento JSONB NOT NULL
  DEFAULT '["PIX","DINHEIRO","CARTAO_CREDITO","CARTAO_DEBITO"]'::jsonb;
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS aceita_agendamento BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS aprovar_pedidos_automaticamente BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS pedidos_somente_hoje BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS forma_pagamento VARCHAR(30);
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS troco_para NUMERIC(15,2);
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS codigo_entrega_hash TEXT;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS codigo_entrega_tentativas INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS codigo_entrega_bloqueado_ate TIMESTAMP;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS acompanhamento_hash CHAR(64);
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS pix_informado_pago BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS taxa_entrega NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (taxa_entrega >= 0);
ALTER TABLE public.app_web_config ADD COLUMN IF NOT EXISTS aceita_entregas BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS tipo_entrega VARCHAR(20) NOT NULL DEFAULT 'RETIRADA';
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS endereco_entrega TEXT;
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS taxa_entrega NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (taxa_entrega >= 0);
CREATE TABLE IF NOT EXISTS public.app_web_entregas (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cod_emp BIGINT NOT NULL REFERENCES public.empresa(id_empresa),
  pedido_id BIGINT UNIQUE REFERENCES public.app_web_pedidos(id) ON DELETE SET NULL,
  pedido_numero BIGINT NOT NULL,
  entregador_id BIGINT NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
  cliente_nome VARCHAR(120) NOT NULL, telefone VARCHAR(30) NOT NULL, endereco_entrega TEXT NOT NULL,
  taxa NUMERIC(15,2) NOT NULL CHECK (taxa >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'ACEITA' CHECK (status IN ('ACEITA','EM_ROTA','CONCLUIDA','CANCELADA')),
  aceita_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, finalizada_em TIMESTAMP
);
CREATE INDEX IF NOT EXISTS app_web_entregas_usuario_idx ON public.app_web_entregas(cod_emp,entregador_id,aceita_em DESC);
CREATE TABLE IF NOT EXISTS public.app_web_bairros (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cod_emp BIGINT NOT NULL REFERENCES public.empresa(id_empresa),
  nome VARCHAR(120) NOT NULL,
  taxa NUMERIC(15,2) NOT NULL CHECK (taxa >= 0),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS app_web_bairros_nome_empresa_idx ON public.app_web_bairros (cod_emp, lower(trim(nome)));
ALTER TABLE public.app_web_pedidos ADD COLUMN IF NOT EXISTS bairro_entrega VARCHAR(120);
ALTER TABLE public.app_web_entregas ADD COLUMN IF NOT EXISTS bairro_entrega VARCHAR(120);
