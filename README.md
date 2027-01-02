# Gatehouse

**A portaria dos seus aplicativos.** Cada pessoa tem uma conta, entra uma vez e acessa os serviços que você liberar. Você decide quem entra, onde e com qual papel, no seu próprio servidor.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/audit-dark.png">
  <img src="docs/images/audit-light.png" alt="Auditoria de um realm no console: quem entrou, quem errou a senha, quando e de qual aparelho">
</picture>

Por baixo, é um provedor de identidade (IdP) com o protocolo escrito do zero: os serviços recebem tokens OAuth 2.0 / OpenID Connect e funcionam com qualquer biblioteca desses padrões.

[Arquitetura](#arquitetura) · [Como se conecta](#como-se-conecta) · [Rodar com Docker](#rodar-com-docker) · [Conectar uma aplicação](#conectar-uma-aplicação) · [Produção](#produção) · [Glossário](docs/glossary.md)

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

## Por dentro

<table>
<tr>
<td width="33%" valign="top">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/login-dark.png">
  <img src="docs/images/login-light.png" alt="Tela de login do realm Acme">
</picture>

**Login** em português e inglês

</td>
<td width="33%" valign="top">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/users-dark.png">
  <img src="docs/images/users-light.png" alt="Lista de usuários no console de administração">
</picture>

**Console** para usuários, clients, papéis e chaves

</td>
<td width="33%" valign="top">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/account-dark.png">
  <img src="docs/images/account-light.png" alt="Página de perfil de um usuário">
</picture>

**Conta** que cada pessoa cuida sozinha

</td>
</tr>
</table>

## Arquitetura

```mermaid
flowchart LR
  app[Seu app] -->|login e tokens| oidc
  console[Console] -->|token de administrador| admin
  subgraph backend[Backend]
    oidc[OAuth 2.0 / OpenID Connect]
    admin[Admin API]
    regras[Regras do domínio]
    oidc --> regras
    admin --> regras
  end
  regras --> banco[(PostgreSQL)]
  api[Sua API] -.->|busca a chave pública| oidc
```

O backend é um serviço só, dividido em módulos como `realms`, `clients`, `sessions` e `signing-keys`. Cada módulo separa as regras do que é detalhe: o domínio não conhece NestJS, Prisma nem HTTP.

| Decisão | Por quê |
|---|---|
| **Protocolo escrito aqui**, sem biblioteca de servidor OAuth | O login é o produto. PKCE, rotação de tokens e detecção de reuso são código deste repositório, com testes |
| **Realms isolados** | Cada produto tem usuários, chaves e emissor próprios. Um token de um realm não vale em outro |
| **Regras separadas da infraestrutura** | Os testes de unidade usam repositórios em memória. Trocar o banco não mexe em quem pode entrar |
| **Tudo que importa no PostgreSQL** | Sessões, tokens e chaves sobrevivem à troca de versão. Publicar não desloga ninguém |
| **Tokens assinados** | Cada API confere o token com a chave pública, sem consultar o Gatehouse a cada pedido |
| **Console como um client comum** | Ele entra pelo mesmo login e usa a mesma Admin API que qualquer automação pode usar |
| **Console em Feature-Sliced Design** | As camadas só importam para baixo, e o lint recusa o que fugir disso |
| **O servidor busca a versão nova** | O GitHub nunca recebe acesso à máquina. Se a versão nova não ficar saudável, a antiga continua atendendo |

## Como se conecta

O Gatehouse atende qualquer aplicação que fale OpenID Connect. Estes projetos já usam:

```mermaid
flowchart LR
  subgraph celular[Celular]
    hubapp[App Life Hub]
    argosapp[App Argos]
  end
  subgraph servidor[Servidor de casa]
    gate[Gatehouse<br/>contas e tokens]
    hub[Life Hub<br/>o dia, os livros e a casa]
    argos[Argos<br/>histórico e conversa]
  end
  pc[Computador]
  leitor[Leitor de livros]

  celular -->|login| gate
  celular -->|conversa| argos
  hubapp -->|dados e comandos| hub
  gate -->|auditoria, sem nomes| argos
  hub -->|o que aconteceu| argos
  argos -->|pedidos| hub
  pc -->|busca comandos| hub
  leitor -->|livros e progresso| hub

  classDef aqui stroke-width:4px
  class gate aqui
```

| Projeto | Papel no conjunto |
|---|---|
| **Gatehouse** (este) | Guarda as contas e emite os tokens que os outros conferem |
| [Life Hub](https://github.com/leviutima/life-hub) | Guarda tarefas, hábitos, metas e livros, e comanda o computador |
| [Argos](https://github.com/leviutima/assistant) | Recebe o que acontece nos outros, avisa e executa pedidos |
| [Design System](https://github.com/leviutima/Design-System) | Dá a aparência: componentes prontos para a web e o modelo dos apps |

- **Os apps** têm a própria tela de login e trocam a senha por tokens direto com o Gatehouse. Os backends deles nunca veem a senha.
- **Os serviços** falam entre si com `client_credentials`. Cada um tem seu client e só alcança o que é dele.
- **A auditoria** pode ser enviada ao Argos em segundo plano, com identificadores no lugar de nomes, endereços de rede e navegador. Vem desligada, e nenhum login espera por ela.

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

## Licença

O Gatehouse usa a [licença MIT](LICENSE).
