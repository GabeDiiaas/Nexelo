ALTER TABLE suporte_chamados
  ADD COLUMN IF NOT EXISTS prioridade VARCHAR(10) NOT NULL DEFAULT 'normal'
    CHECK (prioridade IN ('normal', 'alta', 'urgente'));
