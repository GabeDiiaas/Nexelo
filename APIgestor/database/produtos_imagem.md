# Imagem de produtos

O `POST /produtos` aceita o campo opcional `imagem` como Data URL Base64:

```json
{
  "nome": "Shampoo",
  "preco_custo": "10.00",
  "preco_venda": "18.00",
  "ativo": true,
  "comissao": "2.50",
  "imagem": "data:image/png;base64,..."
}
```

São aceitos PNG, JPEG, WEBP e GIF de até 5 MB. A API converte o conteúdo para
`bytea` antes de gravar. Na edição, omitir `imagem` preserva o arquivo atual;
enviar `null` remove a imagem. O `GET /produtos` devolve a imagem novamente como
Data URL para exibição no navegador.
