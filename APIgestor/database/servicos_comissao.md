# Comissão dos serviços

O campo `comissao` da tabela `servicos` representa o percentual de comissão do serviço. A API aceita um inteiro entre `0` e `100`; quando o campo é omitido, utiliza `0`.

## Listar

```http
GET /servicos
```

A resposta inclui o campo `comissao` de cada serviço.

## Criar

```http
POST /servicos
Content-Type: application/json

{
  "codigo": "CORTE01",
  "nome": "Corte masculino",
  "descricao": "Corte tradicional",
  "valor": "40.00",
  "duracao_minutos": 30,
  "comissao": 20,
  "ativo": true
}
```

## Editar

Use a mesma rota `POST /servicos`, incluindo o `id` e o cadastro completo:

```json
{
  "id": 1,
  "codigo": "CORTE01",
  "nome": "Corte masculino",
  "descricao": "Corte tradicional",
  "valor": "45.00",
  "duracao_minutos": 30,
  "comissao": 25,
  "ativo": true
}
```

Na tela de vendas, a comissão cadastrada no serviço é enviada em `comissao_percentual` no item da venda.
