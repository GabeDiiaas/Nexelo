# API de vendas e itens

Todas as rotas exigem `?cod_emp=1&cod_usu=9`.
`cod_usu` identifica o usuário que fez a venda. Esses parâmetros filtram os
registros; não substituem autenticação ou autorização.

| Método | Rota | Operação |
| --- | --- | --- |
| GET | /vendas | Listar vendas do usuário com itens |
| POST | /vendas | Criar venda, opcionalmente com itens |
| GET | /vendas/:codVenda | Consultar venda com itens |
| PUT | /vendas/:codVenda | Editar os dados da venda |
| DELETE | /vendas/:codVenda | Excluir definitivamente venda e itens |
| GET | /vendas/:codVenda/itens | Listar itens |
| POST | /vendas/:codVenda/itens | Adicionar item |
| GET | /vendas/:codVenda/itens/:id | Consultar item |
| PUT | /vendas/:codVenda/itens/:id | Editar item |
| DELETE | /vendas/:codVenda/itens/:id | Excluir item |

`codVenda` é `vendas.cod_venda`; `:id` é `venda_itens.id`.
O vínculo adotado é `venda_itens.venda_id = vendas.id`. Os IDs internos devem
ser gerados pelo banco. A API exige `cod_venda` no cadastro e impede duplicidade
para empresa/usuário nas criações feitas por esta API. Códigos duplicados já
existentes são reportados como conflito. Nenhuma estrutura do banco foi alterada.

Exemplo: `POST /vendas?cod_emp=1&cod_usu=9`

```json
{
  "cod_venda": "100",
  "cliente_id": "1",
  "cod_perfil": "7",
  "caixa_id": null,
  "desconto": "0.00",
  "status": "PENDENTE",
  "observacoes": "Venda de exemplo",
  "itens": [
    {
      "tipo_item": "PRODUTO",
      "produto_id": "1",
      "servico_id": null,
      "descricao": "Produto exemplo",
      "quantidade": "2",
      "valor_unitario": "10.25",
      "comissao_percentual": "5",
      "status_verificacao": "PENDENTE"
    }
  ]
}
```

Para serviço use `tipo_item: "SERVICO"`, `servico_id` e `produto_id: null`.
POST/PUT de item aceitam o mesmo objeto da lista `itens`.
Na edição da venda, envie os dados completos do cabeçalho, sem `itens` e sem
alterar `cod_venda`, `cod_emp`, `cod_usu` ou `cod_perfil`. Use as rotas de itens para alterá-los.
Nos PUTs, campos opcionais omitidos ficam nulos e defaults são reaplicados.

Totais dos itens e comissões são calculados no PostgreSQL com arredondamento
para duas casas. `valor_venda` recebe a soma bruta dos itens e
`comissao` recebe a soma de `venda_itens.comissao_valor` apenas dos itens com
`status_verificacao = CONFIRMADA`; valores recebidos
no corpo para esses campos são ignorados. Desconto superior ao total causa rollback. Nenhuma
movimentação de estoque, pagamento ou caixa é gerada por estas rotas.

`status` e `status_verificacao` aceitam texto de até 20 caracteres, sujeito às
restrições do banco. Na verificação, qualquer status diferente de PENDENTE
exige `verificado_por`; a API define `verificado_em`. PENDENTE limpa a data
e não aceita verificador. Nenhum usuário é inferido por nome ou perfil.

IDs bigint devem preferencialmente ser enviados como strings. Campos monetários
usam ponto decimal. Respostas: 200 na consulta/edição/exclusão, 201 na criação,
400 em validação, 404 em inexistência, 409 em duplicidade ou vínculos impeditivos.
Operações compostas são transacionais; venda é bloqueada durante alterações
dos itens para serializar recálculo de totais.
