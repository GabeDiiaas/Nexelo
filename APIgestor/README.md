# API Gestor

## Excluir registros

`DELETE /clientes/:id`, `DELETE /produtos/:id` e `DELETE /servicos/:id`
excluem definitivamente o registro informado. Não exigem corpo JSON.
Retornam 200 com `sucesso`, `mensagem` e `id`; 400 para ID inválido;
404 para registro inexistente; 409 quando uma chave estrangeira impede a exclusão.

## Serviços

`GET /servicos` lista os registros em `{ "sucesso": true, "servicos": [...] }`.
`POST /servicos` cadastra sem `id` (201) ou edita com `id` (200).

```json
{
  "codigo": "S001",
  "nome": "Instalação",
  "descricao": "Instalação do equipamento",
  "valor": "150.00",
  "duracao_minutos": 60,
  "ativo": true
}
```

Para editar, inclua `"id": 1` e envie o cadastro completo. `nome` é obrigatório;
`valor` assume zero e `ativo` assume true quando omitidos. Campos opcionais
omitidos ficam nulos. Valor e duração devem ser não negativos; duração é inteira.
O banco deve gerar o `id` no cadastro. `criado_em` é preenchido automaticamente
e preservado na edição. A resposta de salvamento contém `sucesso`, `mensagem`
e `servico`. Retorna 400 para dados inválidos, 404 para edição de serviço
inexistente e 409 para conflito em campos únicos.

API Node.js para validar email e senha na tabela `usuarios` do PostgreSQL.

## Configuração

1. Execute `npm install`.
2. Copie `.env.example` para `.env` e informe os dados do PostgreSQL.
3. Crie a tabela usando `database/usuarios.sql`, se ela ainda não existir.
4. Execute `npm start`.

## Login

`POST /usuarios/login`

```json
{
  "email": "usuario@gmail.com",
  "senha": "senha-digitada"
}
```

O campo `gmail` também é aceito como nome alternativo de `email`.

Quando o login é realizado com sucesso, a resposta inclui o perfil associado ao
usuário:

```json
{
  "sucesso": true,
  "usuario": {
    "id": 1,
    "nome": "Maria",
    "email": "maria@gmail.com",
    "cod_emp": 10,
    "perfil": {
      "cod_perfil": "ADMIN",
      "nome": "Administrador"
    }
  }
}
```

Exemplo de cadastro direto no PostgreSQL usando senha em texto:

```sql
INSERT INTO usuarios (nome, email, senha_hash)
VALUES ('Maria', 'maria@gmail.com', '123456');
```

> Atenção: armazenar senhas em texto puro não é seguro. Em produção, use hash bcrypt ou Argon2.

## Atualizar empresa

`PUT /empresas/:idEmpresa`

Envie todos os campos editáveis da empresa no corpo JSON. Os campos
`razao_social`, `cnpj` e `ativo` são obrigatórios. CNPJ e CEP podem ser enviados
com ou sem formatação; a API armazena apenas os dígitos. `id_empresa` e
`data_cadastro` não podem ser alterados por esta rota, e `data_atualizacao` é
preenchida automaticamente.

## Consultar empresa

`GET /empresas/:idEmpresa`

Retorna todos os dados da empresa correspondente ao identificador informado.

## Listar clientes

`GET /clientes`

Retorna todos os registros cadastrados na tabela `clientes`.

`POST /clientes` cadastra sem `id` (201) ou edita com `id` (200).
Envie o cadastro completo na edição: campos opcionais omitidos ficam nulos,
`tipo_pessoa` assume `F` e `ativo` assume `true` quando omitidos.
`nome` é obrigatório. CPF/CNPJ e CEP aceitam formatação e são salvos como dígitos.
As datas são gerenciadas pela API; o banco deve gerar o `id` no cadastro.

```json
{
  "nome": "Maria Silva",
  "tipo_pessoa": "F",
  "cpf_cnpj": "12345678901",
  "email": "maria@exemplo.com",
  "telefone": "85999999999",
  "cep": "60000000",
  "endereco": "Rua Exemplo",
  "numero": "100",
  "bairro": "Centro",
  "cidade": "Fortaleza",
  "uf": "CE",
  "observacoes": "Cadastro revisado",
  "ativo": true
}
```

Para editar, inclua `"id": 1` no corpo. A resposta contém `sucesso`, `mensagem`
e `cliente`. Retorna 400 para dados inválidos, 404 para cliente inexistente na
edição e 409 para conflito em campos únicos.

## Produtos

`GET /produtos` retorna `{ "sucesso": true, "produtos": [...] }`.

`POST /produtos` cadastra sem `id` (201) ou edita com `id` (200).
Na edição, envie todos os campos: campos opcionais omitidos ficam nulos.
`nome`, `preco_custo`, `preco_venda` e `ativo` são obrigatórios.
Os valores numéricos devem ser não negativos e usar ponto decimal.
`id` é gerado pelo banco no cadastro; as datas são gerenciadas pela API.

```json
{
  "cod_prod": "P001",
  "codigo_barras": "7891234567890",
  "nome": "Produto exemplo",
  "descricao": "Descrição do produto",
  "unidade": "UN",
  "preco_custo": "10.50",
  "preco_venda": "15.90",
  "comissao": "2.50",
  "estoque": "5",
  "ativo": true
}
```

Para editar, inclua `"id": 1` no mesmo corpo. A resposta contém `sucesso`,
`mensagem` e `produto`. Retorna 400 para dados inválidos, 404 para produto
inexistente na edição e 409 para conflito em campos únicos.

O campo `comissao` é retornado na busca e pode ser informado no cadastro e na
edição como número não negativo. Quando omitido no salvamento, assume zero.
A coluna `comissao` deve existir na tabela `produtos` como tipo numérico.
