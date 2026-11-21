# Pagamentos

Todas as rotas exigem `?cod_emp=1`. Esse filtro não substitui autenticação.

| Método | Rota | Operação |
| --- | --- | --- |
| GET | /pagamentos | Listar |
| GET | /pagamentos/funcionarios | Listar funcionários vinculados a usuários |
| GET | /pagamentos/funcionario/:usuarioId | Listar pagamentos do funcionário vinculado ao login |
| GET | /pagamentos/:id | Consultar |
| POST | /pagamentos | Cadastrar |
| POST | /pagamentos/funcionario/:usuarioId | Cadastrar e vincular ao funcionário escolhido |
| PUT | /pagamentos/:id | Editar cadastro completo |
| DELETE | /pagamentos/:id | Excluir definitivamente |

Filtros opcionais da listagem: `venda_id`, `recebido_por` e `caixa_id`.
Exemplo: `GET /pagamentos?cod_emp=1&venda_id=10&recebido_por=7`.
`venda_id` aponta para `vendas.id`, não para `cod_venda`.

Para consultar os pagamentos do usuário autenticado, use o `usuario.id` retornado
pelo login:

```http
GET /pagamentos/funcionario/7?cod_emp=1
```

A rota relaciona `pagamentos.recebido_por = usuarios.id`, valida a mesma empresa
e inclui `usuario_id`, `funcionario_id`, `nome_funcionario`, `perfil_codigo` e
`nome_perfil` em cada pagamento. `usuarios.cod_perfil` identifica o perfil de
acesso e não deve ser usado como identificador exclusivo do funcionário.

Para preencher a seleção de funcionários:

```http
GET /pagamentos/funcionarios?cod_emp=1
```

São retornados somente funcionários que possuem `usuarios.cod_fun` vinculado.
Para cadastrar o pagamento no usuário do funcionário escolhido:

```http
POST /pagamentos/funcionario/7?cod_emp=1
```

O corpo é o mesmo do `POST /pagamentos`, mas `recebido_por` é definido pela URL
e qualquer valor enviado nesse campo no JSON é ignorado. A venda, o usuário e
o caixa opcional precisam pertencer à empresa informada.

Corpo de POST e PUT:

```json
{
  "venda_id": "10",
  "caixa_id": null,
  "recebido_por": "7",
  "forma_pagamento": "PIX",
  "valor": "150.00",
  "status": "PAGO",
  "referencia_externa": "identificador-da-transacao",
  "comprovante_url": null,
  "pago_em": "2026-10-21T10:00:00-03:00",
  "cancelado_em": null,
  "observacoes": "Pagamento da venda",
  "nome": "Pagamento via PIX"
}
```

Obrigatórios: venda_id, recebido_por, forma_pagamento e valor positivo.
O status assume PENDENTE quando omitido e aceita PENDENTE, PAGO ou CANCELADO.
Para PAGO, pago_em omitido é preenchido no banco; para CANCELADO, cancelado_em
omitido é preenchido no banco. PENDENTE não aceita essas datas; PAGO não aceita
cancelado_em. Datas informadas devem ser ISO com fuso horário.
PUT substitui o cadastro completo: campos opcionais omitidos são limpos, status
omitido volta a PENDENTE. Para preservar pago_em ao cancelar, envie sua data atual.
criado_em é preservado; atualizado_em é renovado. O banco deve gerar o id.
IDs bigint devem preferencialmente ser enviados como strings.

A venda e o caixa opcional são conferidos na mesma empresa. recebido_por é um
identificador informado pelo cliente; não é inferido de uma sessão autenticada.
A API não altera totais/status da venda, estoque, saldo de caixa ou movimentações
financeiras ao salvar/excluir pagamentos. Não valida o valor contra o saldo da venda.

Respostas: 200 em consultas/edição/exclusão, 201 em criação, 400 em validação,
404 para registro ou vínculo inexistente na empresa, 409 em conflitos de vínculos
ou unicidade. Listagem: `sucesso` e `pagamentos`; consulta/salvamento: `sucesso`
e `pagamento`; exclusão: `sucesso`, `mensagem` e `id`.
