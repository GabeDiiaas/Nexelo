# Rotas de cargos

| Método | Rota | Finalidade |
| --- | --- | --- |
| GET | `/cargos` | Listar todos os cargos |
| GET | `/cargos?ativo=true` | Listar apenas ativos |
| GET | `/cargos/:id` | Consultar um cargo |
| POST | `/cargos` | Cadastrar |
| PUT | `/cargos/:id` | Editar |
| DELETE | `/cargos/:id` | Excluir |

Exemplo para criação e edição:

```json
{
  "nome": "Barbeiro",
  "descricao": "Atendimento e venda de produtos",
  "salario_base": "1800.00",
  "ativo": true,
  "cod_cargo": "BARB"
}
```

O PostgreSQL gera o `id` automaticamente. A exclusão retorna `409` quando
existem funcionários vinculados ao cargo.
