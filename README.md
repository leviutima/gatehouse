# Gatehouse

A portaria dos seus aplicativos. Cada pessoa tem uma conta, entra uma vez no Gatehouse e acessa todos os serviços que você liberar. Quem decide quem entra, onde e com qual papel é você, no seu próprio servidor.

Por baixo, é um provedor de identidade (IdP) com o protocolo escrito do zero: os serviços recebem tokens OAuth 2.0 / OpenID Connect e funcionam com qualquer biblioteca desses padrões.

## O que ele faz

- **Realms** isolados, cada um com seus usuários, clients, papéis, chaves e regras.
- **Login** com `authorization_code` + PKCE, sessão SSO, logout e páginas em português e inglês.
- **Serviço para serviço** com `client_credentials`.
- **Refresh token** com rotação e detecção de reuso.
- **Verificação em duas etapas** (TOTP) com códigos de recuperação.
- **Bloqueio temporário** depois de várias senhas erradas.
- **Redefinição de senha** e **verificação de email** por link.
- **DPoP**, revogação e introspecção de tokens.
- **Rotação** automática e manual das chaves de assinatura.
- **Auditoria** de acessos, senhas erradas e ações de administradores, guardada por 180 dias.
- **Console de administração** para realms, clients, usuários, papéis, sessões e chaves.
- **Tela da conta** para cada usuário trocar o email e a senha, configurar a verificação em duas etapas e encerrar sessões.

## Rodar com Docker

```bash
cp .env.example .env
```

Preencha no `.env`:

- `GATEHOUSE_KEY_ENCRYPTION_KEY`: gere com `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Quem perde essa chave perde todas as chaves de assinatura.
- `GATEHOUSE_ADMIN_PASSWORD`: a senha do primeiro admin, com pelo menos 12 caracteres.

```bash
docker compose up -d --build
```

| Endereço | O que é |
|---|---|
| http://localhost:8080 | Console de administração |
| http://localhost:8080/account/{realm} | Perfil do usuário, aberto a qualquer pessoa do realm |
| http://localhost:9000 | Gatehouse |
| http://localhost:8025 | Mailpit, que mostra os emails enviados em desenvolvimento |

## Conectar uma aplicação

1. No console, crie um realm e, dentro dele, um client. Use **público** para uma SPA ou app mobile e **confidencial** para um backend.
2. Cadastre a redirect URI exata e, se o navegador chamar o Gatehouse direto, a web origin.
3. Aponte a biblioteca OIDC da aplicação para o issuer `http://localhost:9000/realms/{realm}`. Ela descobre o resto em `/.well-known/openid-configuration`.

Uma API que recebe tokens pode validá-los de duas formas:

- **Pelo JWKS**, sem chamar o Gatehouse a cada requisição. Um token revogado continua aceito até expirar (5 minutos por padrão).
- **Pela introspecção** (`/token/introspect`), que enxerga a revogação na hora, ao custo de uma chamada por verificação.

## Produção

- Para subir num servidor e trocar de versão sem sair do ar, siga o [`deploy`](deploy/README.md).
- Sirva o Gatehouse por HTTPS e use a URL pública em `GATEHOUSE_ISSUER`. Ela vai na claim `iss` de todos os tokens.
- Atrás de um proxy, configure `GATEHOUSE_TRUST_PROXY` para as sessões guardarem o IP real.
- Configure `GATEHOUSE_SMTP_URL` e `GATEHOUSE_MAIL_FROM` com um servidor de email real. Sem elas, o Gatehouse não mostra o link "Esqueci minha senha" nem verifica emails, mas o `compose.yaml` usa o Mailpit no lugar.
- Não exponha o Mailpit (portas 1025 e 8025): ele não pede senha e mostra os links de redefinição de todos os usuários.
- O bloqueio de login é por usuário. Limite de requisições por IP fica a cargo do proxy ou gateway.
- Use `/health/live` para saber se o processo responde e reiniciar o Gatehouse quando não responder. Use `/health/ready` no balanceador ou no monitor: ele devolve 503 quando o banco não responde. As imagens Docker já têm um `HEALTHCHECK`.
- Rode as migrations antes de subir uma versão nova. O serviço `migrate` do compose faz isso.

## Repositório

| Pasta | Conteúdo |
|---|---|
| [`backend`](backend/README.md) | O IdP e a Admin API (NestJS, Prisma, PostgreSQL) |
| [`frontend`](frontend/README.md) | O console de administração (React, Vite) |
| [`deploy`](deploy/README.md) | A configuração de produção e a troca de versão sem parada |
| [`docs/glossary.md`](docs/glossary.md) | Termos, claims e códigos de erro |

As mudanças seguem o caminho `feature → develop → staging → main`, sempre por pull request.
