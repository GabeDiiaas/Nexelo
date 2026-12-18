CREATE TABLE IF NOT EXISTS public.cupom_produtos (
  cupom_id BIGINT NOT NULL REFERENCES public.cupons(id) ON DELETE CASCADE,
  produto_id BIGINT NOT NULL REFERENCES public.produtos(id) ON DELETE RESTRICT,
  PRIMARY KEY (cupom_id, produto_id)
);
INSERT INTO public.cupom_produtos (cupom_id,produto_id)
SELECT id,produto_id FROM public.cupons WHERE produto_id IS NOT NULL ON CONFLICT DO NOTHING;
