# Funções

Todas as operações são separadas pela empresa informada em `cod_emp`.

| Método | Rota | Operação |
| --- | --- | --- |
| GET | `/funcoes?cod_emp=1` | Listar funções da empresa |
| GET | `/funcoes/7?cod_emp=1` | Consultar uma função |
| POST | `/funcoes?cod_emp=1` | Criar uma função |
| PUT | `/funcoes/7?cod_emp=1` | Editar uma função |
| DELETE | `/funcoes/7?cod_emp=1` | Excluir uma função sem vínculos |

Exemplo para criação e edição:

```json
{
  "nome": "Atendente",
  "descricao": "Atendimento e cadastro de clientes",
  "cod_fun": "ATEND",
  "ativo": true
}
```

O campo `id` é gerado pelo PostgreSQL e não deve ser enviado. Uma função vinculada a usuários, funcionários ou permissões retorna conflito e não é excluída.
