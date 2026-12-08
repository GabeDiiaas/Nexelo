BEGIN;
ALTER TABLE public.app_web_pedidos DROP CONSTRAINT IF EXISTS app_web_pedidos_status_check;
ALTER TABLE public.app_web_pedidos
  ADD CONSTRAINT app_web_pedidos_status_check
  CHECK (status IN ('PENDENTE','APROVADO','RECUSADO','PREPARO','PRONTO','SAIU_ENTREGA','ENTREGUE','CANCELADO'));
COMMIT;
