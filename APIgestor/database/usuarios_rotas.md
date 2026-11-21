# Usuários, funcionários e funções

O vínculo usa duas chaves distintas:

- `usuarios.cod_usu = funcionarios.cod_usu`: vincula o usuário ao funcionário dentro da empresa.
- `usuarios.cod_perfil = funcoes.id`: identifica a função de acesso.
- `funcoes.cod_fun`: código externo da função.

A API valida que `funcionarios.cod_perfil` seja igual a `usuarios.cod_perfil` quando um funcionário for selecionado. O mesmo funcionário não pode ser vinculado a dois usuários da mesma empresa pela API.

| Método | Rota | Operação |
| --- | --- | --- |
| POST | `/usuarios/login` | Autenticar |
| GET | `/usuarios?cod_emp=1` | Listar usuários com funcionário e função |
| GET | `/usuarios/funcoes?cod_emp=1` | Listar funções disponíveis na empresa |
| POST | `/usuarios?cod_emp=1` | Criar usuário |
| PUT | `/usuarios/:id?cod_emp=1` | Editar usuário |
| DELETE | `/usuarios/:id?cod_emp=1` | Excluir usuário |

Exemplo de criação:

```json
{
  "nome": "Maria",
  "email": "maria@empresa.com.br",
  "senha": "senha-segura",
  "cod_fun": 3,
  "cod_perfil": 2,
  "codigo": "USR003"
}
```

Na edição, omita `senha` para preservar a senha atual. A API nunca devolve `senha_hash` nas consultas.
