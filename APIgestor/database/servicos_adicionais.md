# Adicionais de serviços

A aba **Adicionais** usa diretamente a tabela `adicionais`.

| Método | Rota | Finalidade |
| --- | --- | --- |
| GET | `/adicionais` | Listar |
| GET | `/adicionais?ativo=true` | Listar ativos |
| GET | `/adicionais/:id` | Consultar |
| POST | `/adicionais` | Cadastrar |
| PUT | `/adicionais/:id` | Editar |
| DELETE | `/adicionais/:id` | Excluir |

```json
{
  "cod_adicional": "HIDRA",
  "nome": "Hidratação premium",
  "preco": "12.50",
  "ativo": true
}
```

Como `venda_itens` ainda não possui `adicional_id`, na venda os adicionais são
vinculados ao serviço como snapshot: os nomes entram em `descricao` e os preços
são somados ao `valor_unitario` do serviço. Isso preserva o valor contabilizado
e o histórico da venda sem exigir migração.
