-- Execute uma vez no banco do projeto.
-- IDs de empresa, usuário, cliente e venda ficam sem FK até a confirmação
-- das tabelas e chaves existentes. Não há exclusão em cascata.
BEGIN;

CREATE TABLE caixas (
    id BIGSERIAL PRIMARY KEY,
    cod_emp BIGINT NOT NULL,
    nome VARCHAR(100) NOT NULL CHECK (BTRIM(nome) <> ''),
    usuario_abertura_id BIGINT NOT NULL,
    usuario_fechamento_id BIGINT,
    aberto_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fechado_em TIMESTAMPTZ,
    saldo_inicial NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (saldo_inicial >= 0),
    saldo_final_informado NUMERIC(15,2) CHECK (saldo_final_informado >= 0),
    status VARCHAR(10) NOT NULL DEFAULT 'ABERTO'
        CHECK (status IN ('ABERTO', 'FECHADO')),
    observacoes TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT caixas_fechamento_valido CHECK (
        (status = 'ABERTO' AND fechado_em IS NULL
            AND usuario_fechamento_id IS NULL AND saldo_final_informado IS NULL)
        OR (status = 'FECHADO' AND fechado_em IS NOT NULL
            AND usuario_fechamento_id IS NOT NULL AND saldo_final_informado IS NOT NULL
            AND fechado_em >= aberto_em)
    ),
    UNIQUE (id, cod_emp)
);

CREATE TABLE movimentacoes_financeiras (
    id BIGSERIAL PRIMARY KEY,
    cod_emp BIGINT NOT NULL,
    caixa_id BIGINT,
    venda_id BIGINT,
    cliente_id BIGINT,
    usuario_id BIGINT NOT NULL,
    tipo VARCHAR(7) NOT NULL CHECK (tipo IN ('ENTRADA', 'SAIDA')),
    categoria VARCHAR(50),
    descricao VARCHAR(200) NOT NULL CHECK (BTRIM(descricao) <> ''),
    valor NUMERIC(15,2) NOT NULL CHECK (valor > 0),
    forma_pagamento VARCHAR(20) CHECK (forma_pagamento IN (
        'DINHEIRO', 'PIX', 'CARTAO_CREDITO', 'CARTAO_DEBITO',
        'BOLETO', 'TRANSFERENCIA', 'OUTRO'
    )),
    status VARCHAR(10) NOT NULL DEFAULT 'PENDENTE'
        CHECK (status IN ('PENDENTE', 'PAGO', 'CANCELADO')),
    vencimento DATE,
    pago_em TIMESTAMPTZ,
    cancelado_em TIMESTAMPTZ,
    comprovante_url TEXT,
    observacoes TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (caixa_id, cod_emp) REFERENCES caixas (id, cod_emp),
    CONSTRAINT movimentacoes_pagamento_valido CHECK (
        (status = 'PENDENTE' AND pago_em IS NULL AND cancelado_em IS NULL)
        OR (status = 'PAGO' AND pago_em IS NOT NULL
            AND forma_pagamento IS NOT NULL AND cancelado_em IS NULL)
        OR (status = 'CANCELADO' AND cancelado_em IS NOT NULL)
    )
);

CREATE INDEX caixas_empresa_status_idx ON caixas (cod_emp, status);
CREATE INDEX movimentacoes_empresa_status_vencimento_idx
    ON movimentacoes_financeiras (cod_emp, status, vencimento);
CREATE INDEX movimentacoes_caixa_idx ON movimentacoes_financeiras (caixa_id, cod_emp);
CREATE INDEX movimentacoes_venda_idx ON movimentacoes_financeiras (venda_id);

-- Saldo em dinheiro: saldo_inicial + entradas pagas em DINHEIRO - saídas
-- pagas em DINHEIRO. PIX/cartões são consultados separadamente no financeiro.
-- atualizado_em deverá ser atualizado pela API em cada alteração.
COMMIT;
