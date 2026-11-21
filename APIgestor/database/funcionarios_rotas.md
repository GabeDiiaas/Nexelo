# API de funcionários

| Método | Rota | Operação |
| --- | --- | --- |
| GET | `/funcionarios` | Listar todos |
| GET | `/funcionarios?ativo=true` | Listar por situação |
| GET | `/funcionarios/:id` | Consultar um funcionário |
| POST | `/funcionarios` | Cadastrar |
| PUT | `/funcionarios/:id` | Editar cadastro completo |
| DELETE | `/funcionarios/:id` | Excluir definitivamente |

Exemplo de cadastro:

```json
{
  "cargo_id": 1,
  "nome": "Lucas Andrade",
  "cpf": "123.456.789-01",
  "email": "lucas@empresa.com.br",
  "telefone": "85999999999",
  "data_nascimento": "1995-05-10",
  "data_admissao": "2026-10-28",
  "salario": "1800.00",
  "endereco": "Rua Exemplo, 100",
  "ativo": true,
  "cod_perfil": 2
}
```

O CPF é normalizado para 11 dígitos. Datas usam `AAAA-MM-DD`. O salário
aceita valor não negativo com até duas casas decimais. `cargo_id` e
`cod_perfil` são opcionais. O cadastro não envia o campo `id`: o PostgreSQL
preenche automaticamente a coluna `GENERATED ALWAYS AS IDENTITY`.

A listagem e a consulta retornam também `cargo_nome`, `perfil_nome` e
`perfil_codigo`. A tabela atual não possui `cod_emp`; portanto, essas rotas não
podem separar funcionários por empresa sem uma alteração futura no banco.

Exclusões de funcionários vinculados a usuários ou outros registros retornam
`409`. Nenhuma exclusão em cascata é executada.
