# Gatehouse: backend

O provedor de identidade e a Admin API, em NestJS 12, Prisma e PostgreSQL. Para uma visão geral do projeto, veja o [README principal](../README.md).

## Desenvolvimento

Requer Node.js 24 e Docker.

```bash
npm install
cp .env.example .env
npm run db:up
npm run db:deploy
npm run start:dev
```

Preencha `GATEHOUSE_KEY_ENCRYPTION_KEY` e a senha do admin no `.env` antes de iniciar. O próprio arquivo explica cada variável.

O Gatehouse sobe em http://localhost:9000. Fora de produção, o Swagger fica em http://localhost:9000/docs.

Para receber os emails localmente, suba também o Mailpit com `docker compose -f ../compose.yaml up -d mailpit` e abra http://localhost:8025.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run lint` | Lint com verificação de tipos |
| `npm run format` | Formata `src` e `test` |
| `npm test` | Testes unitários |
| `npm run test:e2e` | Testes e2e, num banco separado |
| `npm run db:migrate` | Cria e aplica uma migration em desenvolvimento |
| `npm run db:deploy` | Aplica as migrations pendentes |
| `npm run db:studio` | Abre o Prisma Studio |

Os testes e2e leem o `.env.test`, copiado de `.env.test.example`. Eles apagam dados, por isso só rodam num banco cujo nome termina em `_test`.

## Estrutura

Cada módulo em `src/modules` é dividido em camadas:

| Camada | Conteúdo |
|---|---|
| `domain` | Entidades, regras, erros e as portas dos repositórios |
| `application` | Casos de uso e serviços |
| `infrastructure` | Implementações das portas, como os repositórios Prisma |
| `presentation` | Controllers, DTOs e páginas |
| `testing` | Fakes e fixtures usados pelos testes |

| Módulo | Responsabilidade |
|---|---|
| `oidc` | Endpoints do OAuth 2.0 / OpenID Connect e páginas de login |
| `admin` | Admin API |
| `account` | API da conta, usada pelo próprio usuário |
| `realms`, `clients`, `users`, `roles` | Cadastros |
| `sessions` | Sessões SSO |
| `signing-keys` | Chaves de assinatura e rotação |
| `mfa` | TOTP e códigos de recuperação |
| `dpop` | Verificação das provas DPoP |
| `password-reset` | Links de redefinição de senha |
| `email-verification` | Links de verificação de email |
| `bootstrap` | Cria o realm `master`, o primeiro admin e os clients do console e da tela da conta |

O que é comum a todos, como configuração, criptografia, Prisma e email, fica em `src/shared`.
