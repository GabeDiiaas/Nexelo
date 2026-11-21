# React + TypeScript + Vite

## PostgreSQL local

O navegador não acessa o PostgreSQL diretamente. A conexão fica isolada no projeto irmão `APIgestor`, que lê as credenciais do próprio arquivo `.env`.

1. Configure o `.env` dentro de `../APIgestor`.
2. Inicie o sistema. O comando sobe a API correta e o frontend juntos:

   ```bash
   npm run dev
   ```

O frontend sempre chama a URL relativa `/api`, evitando CORS e impedindo que endereços internos sejam gravados no bundle:

- Desenvolvimento: `.env.development` configura o proxy do Vite de `/api` para `http://127.0.0.1:3000` e remove o prefixo antes de chegar à API.
- Produção: `.env.production` mantém `/api`; o servidor da hospedagem deve encaminhar essa rota para a API publicada.

As credenciais do PostgreSQL continuam somente no arquivo `.env`, que não é enviado ao Git nem exposto ao frontend.

A tela **Clientes** consulta `GET /api/clientes`; no desenvolvimento, o proxy converte essa chamada em `GET http://127.0.0.1:3000/clientes`.

A tela **Produtos e estoque** usa `GET /api/produtos` para listar e `POST /api/produtos` para criar ou editar. Na edição, o frontend inclui o `id` no corpo conforme o contrato da API.

Endpoints disponíveis nesta etapa:

- `GET /api/health`: testa a conexão.
- `GET /api/usuarios`: consulta `public.usuarios` sem retornar `senha_hash`.
- `POST /usuarios/login` ou `POST /api/usuarios/login`: consulta o usuário pelo e-mail e valida a senha bcrypt no servidor. Aceita JSON no formato `{ "email": "...", "senha": "..." }`.
- `GET /api/auth/session`: recupera a sessão autenticada por cookie seguro.
- `POST /api/auth/logout`: encerra a sessão e remove o cookie.
- `GET /api/empresa`: carrega os dados da empresa para uma sessão administradora.
- `PUT /api/empresa/:id`: atualiza a empresa; a API exige perfil Administrador (`cod_perfil` 1).

Ao marcar **Conectar automaticamente**, a sessão assinada é mantida por até 30 dias em um cookie `HttpOnly`. Sem marcar, o acesso dura apenas a sessão atual do navegador.

As consultas atuais são executadas em transações `READ ONLY`. Operações de escrita e migrações não foram habilitadas.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
