# Glossário do Gatehouse

Siglas e termos que aparecem no código, nos tokens e nas respostas HTTP do Gatehouse, com o que cada um significa e onde ele aparece na aplicação.

## Sumário

- [Protocolos e especificações](#protocolos-e-especificações)
- [Conceitos do Gatehouse](#conceitos-do-gatehouse)
- [O access token por dentro](#o-access-token-por-dentro)
- [JWK e JWKS: a chave pública publicada](#jwk-e-jwks-a-chave-pública-publicada)
- [Endpoint de token](#endpoint-de-token)
- [Autenticação nas requisições HTTP](#autenticação-nas-requisições-http)
- [Login no navegador](#login-no-navegador)
- [Tokens do usuário, UserInfo, logout e discovery](#tokens-do-usuário-userinfo-logout-e-discovery)
- [Revogação, introspecção e DPoP](#revogação-introspecção-e-dpop)
- [Proteção da conta](#proteção-da-conta)
- [Códigos de erro](#códigos-de-erro)
- [Criptografia](#criptografia)
- [Banco de dados e infraestrutura](#banco-de-dados-e-infraestrutura)

---

## Protocolos e especificações

| Sigla | Nome | O que é |
|---|---|---|
| **IdP** | Identity Provider | Provedor de identidade: o sistema que autentica usuários e aplicações e emite tokens dizendo quem eles são. O Gatehouse é um IdP, no mesmo estilo do Keycloak. |
| **SSO** | Single Sign-On | Login único: o usuário entra uma vez no IdP e passa a acessar várias aplicações sem logar de novo em cada uma. |
| **OAuth 2.0** | — | Protocolo de **autorização** (RFC 6749). Define como uma aplicação obtém um *access token* para acessar recursos em nome de alguém ou dela mesma. |
| **OIDC** | OpenID Connect | Camada de **autenticação** sobre o OAuth 2.0. Acrescenta o `id_token`, que diz quem o usuário é. É por isso que as rotas ficam em `/protocol/openid-connect/`. |
| **RFC** | Request for Comments | Documento que define um padrão da internet. As RFCs citadas aqui são as especificações que o Gatehouse segue. |
| **JWT** | JSON Web Token | Token no formato `header.payload.assinatura`, cada parte em base64url (RFC 7519). Os access tokens do Gatehouse são JWTs. |
| **JWS** | JSON Web Signature | O mecanismo de assinatura usado pelo JWT (RFC 7515). Garante que ninguém alterou o conteúdo. Não é criptografado: qualquer um consegue ler o payload. |
| **JWK** | JSON Web Key | Uma chave criptográfica representada em JSON (RFC 7517). |
| **JWKS** | JSON Web Key Set | Um conjunto de JWKs, no formato `{ "keys": [...] }`. É o que o Gatehouse publica para que outros serviços consigam verificar os tokens. |
| **JWA** | JSON Web Algorithms | A especificação que dá nome aos algoritmos, como `ES256` (RFC 7518). |
| **OpenAPI** | — | Formato padrão para descrever uma API HTTP. O Gatehouse gera esse documento em `/docs-json`. |
| **Swagger UI** | — | A interface web que lê o documento OpenAPI e permite testar a API pelo navegador. Fica em `/docs` e só é servida fora de produção. |

### RFCs usadas

| RFC | Assunto | Onde aparece |
|---|---|---|
| 6749 | OAuth 2.0 | Endpoint `/token`, *grants* e códigos de erro |
| 6750 | Bearer Token | Cabeçalho `Authorization: Bearer ...` e o `WWW-Authenticate` de 401 |
| 6238 | TOTP | Códigos da verificação em duas etapas |
| 7009 | Revogação de tokens | Endpoint `/revoke` |
| 7515 | JWS | Assinatura dos tokens |
| 7517 | JWK | Chaves publicadas no JWKS |
| 7518 | JWA | Algoritmo `ES256` |
| 7519 | JWT | Formato e claims dos tokens |
| 7617 | HTTP Basic | `client_secret_basic` |
| 7636 | PKCE | `code_challenge` no `/auth` e `code_verifier` no `/token` |
| 7662 | Introspecção de tokens | Endpoint `/token/introspect` |
| 9068 | Perfil JWT para access tokens | `typ: at+jwt` e as claims obrigatórias do access token |
| 9106 | Argon2 | Hash das senhas dos usuários |
| 9207 | `iss` na resposta de autorização | Volta do `/auth` para o app |
| 9449 | DPoP | Tokens presos a uma chave do client |
| 9562 | UUID | IDs do banco, na versão 7 |

---

## Conceitos do Gatehouse

| Termo | O que é |
|---|---|
| **Realm** | Um espaço isolado de identidade. Cada realm tem seus próprios usuários, clients, chaves de assinatura e regras, como o tamanho mínimo de senha e a duração do token. Um realm não enxerga nada de outro. |
| **Realm `master`** | O realm criado automaticamente no primeiro boot, com o admin vindo das variáveis de ambiente. É dele que vai sair a administração dos demais realms. |
| **Client** | Uma aplicação registrada num realm, que pode pedir tokens: um site, um app mobile ou um serviço de backend. |
| **`client_id`** | O identificador público do client dentro do realm (por exemplo, `billing`). É único por realm, não no sistema todo. |
| **`client_secret`** | A senha do client. Só clients confidenciais têm uma. É gerada pelo Gatehouse, mostrada uma única vez e guardada apenas como hash. |
| **Client confidencial** (`CONFIDENTIAL`) | Um client que roda num servidor e consegue guardar um segredo, como um backend. Tem `client_secret`. |
| **Client público** (`PUBLIC`) | Um client que roda na máquina do usuário, como uma SPA ou um app mobile, e por isso não consegue guardar segredo. Não tem `client_secret` e não pode usar `client_credentials`. |
| **Grant** / **grant type** | O "jeito" de obter um token. Cada client só pode usar os grants permitidos no cadastro dele. |
| **Redirect URI** | Endereço para onde o Gatehouse devolve o usuário depois do login. A comparação é exata, string por string, e a URI precisa ser absoluta, sem `#fragmento` e em `https` (exceto em `localhost`). |
| **Issuer** | A URL que identifica quem emitiu o token: `GATEHOUSE_ISSUER/realms/{realm}`. Cada realm é um issuer diferente. |
| **Access token** | O token que um client apresenta para acessar uma API. No Gatehouse, um JWT assinado que vale por `accessTokenLifespan` segundos (300 por padrão). |
| **Principal** | Quem está fazendo a requisição, já verificado: `subject`, `realm`, `clientId` e `scopes`. O guard monta esse objeto a partir do token e os controllers o recebem com `@CurrentUser()`. |
| **Chave de assinatura** | O par de chaves ES256 de um realm. A privada assina os tokens; a pública é publicada no JWKS. |
| **`ACTIVE`** | A chave que assina os tokens novos. Cada realm tem exatamente uma, garantido por um índice único parcial no banco. |
| **`PASSIVE`** | Uma chave que não assina mais, mas continua publicada e aceita, para que tokens emitidos antes de uma rotação de chave continuem válidos até expirar. |
| **Rotação de chave** | Trocar a chave ativa por uma nova, mantendo a antiga como passiva até os tokens dela expirarem. Acontece sozinha a cada `keyRotationDays` (90 por padrão) ou pelo console. |
| **Papel** (role) | Um rótulo de permissão atribuído a usuários do mesmo realm (tabelas `roles` e `user_roles`). Pode ser um papel de realm ou um papel de client. Para o Gatehouse, só o papel de realm `admin` tem significado. O banco recusa atribuir a um usuário um papel de outro realm. |
| **Papel de realm** | Papel sem client (`roles.client_id` nulo), válido para o realm todo. Rotas em `/admin/realms/{realm}/roles` e `/users/{id}/roles`. |
| **Papel de client** | Papel que pertence a um client (`roles.client_id` preenchido), para a aplicação definir as próprias permissões. O nome só precisa ser único dentro do client, então `viewer` pode existir no realm e em vários clients, e até `admin` é permitido sem dar poder nenhum no Gatehouse. Apagar o client apaga seus papéis. Rotas em `/admin/realms/{realm}/clients/{clientId}/roles` e `/users/{id}/client-roles/{clientId}`. |
| **Papel `admin`** | Papel reservado que todo realm tem. Quem o tem administra o realm. |
| **Admin global** | Usuário do `master` com o papel `admin`. Administra todos os realms, inclusive criar e listar realms. |
| **Admin de realm** | Usuário de um realm, por exemplo `shop`, com o papel `admin` desse realm. Administra só o `shop`. |
| **RBAC** | Role-Based Access Control: controle de acesso baseado em papéis, que é o modelo descrito acima. |
| **Admin API** | As rotas em `/admin/realms/...`. `@MasterAdmin()` exige admin global; `@RealmAdmin()` aceita admin global ou admin do realm da rota. O papel é consultado no banco a cada requisição, então removê-lo ou desabilitar o usuário corta o acesso na hora. |

---

## O access token por dentro

Um access token do Gatehouse é um JWT com três partes separadas por ponto. Decodificado, fica assim:

**Header**

```json
{ "alg": "ES256", "kid": "01a17ea9-1ac1-712f-9a70-feaa2e6f6052", "typ": "at+jwt" }
```

**Payload (claims)**

```json
{
  "iss": "http://localhost:9000/realms/master",
  "sub": "01a17f52-b15d-77c0-9b25-939f173df435",
  "aud": "http://localhost:9000/realms/master",
  "client_id": "billing",
  "iat": 1793137488,
  "exp": 1793137788,
  "jti": "8qoXDQXZimXA_jwgE9MolWq0I0BROB6klL6IxPd_07I",
  "realm_access": { "roles": ["admin"] },
  "resource_access": { "billing": { "roles": ["invoices:read"] } }
}
```

**Assinatura**: bytes ES256 calculados sobre `header.payload` com a chave privada ativa do realm.

### Campos do header

| Campo | Nome | Significado no Gatehouse |
|---|---|---|
| **`alg`** | Algorithm | Algoritmo da assinatura. Sempre `ES256`. Quem verifica fixa o algoritmo esperado e nunca confia no `alg` do token, o que barra ataques como `alg: none`. |
| **`kid`** | Key ID | Qual chave assinou o token. É o `id` da chave no banco e aparece igual no JWKS, para quem verifica achar a chave pública certa. |
| **`typ`** | Type | Tipo do token. `at+jwt` significa "access token em JWT" (RFC 9068). Serve para impedir que outro tipo de JWT, como um `id_token`, seja aceito como access token. |

### Claims do payload

*Claim* é cada campo do payload, uma afirmação que o emissor faz sobre o token.

| Claim | Nome | Significado no Gatehouse |
|---|---|---|
| **`iss`** | Issuer | Quem emitiu: a URL do realm. O verificador usa essa claim para descobrir o realm e só aceita o valor exato que o Gatehouse geraria. |
| **`sub`** | Subject | De quem é o token. No `client_credentials` é o `id` interno (UUID) do client. Nos tokens de usuário é o `id` do usuário. |
| **`aud`** | Audience | Para quem o token foi feito. Por enquanto é o próprio issuer do realm. Quando as APIs forem cadastradas, passa a ser a API de destino. |
| **`client_id`** | Client ID | Qual client pediu o token (RFC 9068). |
| **`iat`** | Issued At | Quando o token foi emitido, em segundos desde 1970 (Unix time). |
| **`exp`** | Expiration | Quando o token expira, também em Unix time. É sempre `iat + accessTokenLifespan` do realm e é obrigatória: token sem `exp` é rejeitado. |
| **`jti`** | JWT ID | Identificador único do token: 32 bytes aleatórios em base64url. É por ele que um token revogado é reconhecido. |
| **`realm_access`** | Realm roles | Os papéis de realm do usuário, em `roles`. Só em tokens de usuário, e só quando há algum papel. |
| **`resource_access`** | Client roles | Os papéis do usuário no client que pediu o token, indexados pelo `client_id`. Os papéis em outros clients ficam de fora, para um token não revelar o que o usuário pode fazer em outra aplicação. Só em tokens de usuário, e só quando há algum papel. |

Os papéis são lidos quando o token é emitido, no login e em cada refresh. Um papel retirado some no próximo refresh; o access token já emitido continua com ele até expirar. O `id_token`, o UserInfo e os tokens de `client_credentials` não levam papéis. A Admin API não usa essas claims: ela consulta o banco a cada requisição.

---

## JWK e JWKS: a chave pública publicada

O JWKS de um realm fica em `GET /realms/{realm}/protocol/openid-connect/certs`:

```json
{
  "keys": [
    {
      "kty": "EC",
      "crv": "P-256",
      "x": "CmpetP7LSM2CLn0T1zK5P6qLYJ112kcIiTxcdlSEECI",
      "y": "aLQMpp_-fJXIJMZsphu9vkjz3GiUjv7n7k_WbTuoPBw",
      "kid": "01a17ea9-1ac1-712f-9a70-feaa2e6f6052",
      "alg": "ES256",
      "use": "sig"
    }
  ]
}
```

| Campo | Nome | Significado |
|---|---|---|
| **`kty`** | Key Type | Família da chave. `EC` = curva elíptica. |
| **`crv`** | Curve | Qual curva elíptica. `P-256`. |
| **`x`**, **`y`** | Coordenadas | As coordenadas do ponto da curva que formam a chave pública, em base64url. |
| **`kid`** | Key ID | O mesmo `kid` que aparece no header dos tokens assinados com essa chave. |
| **`alg`** | Algorithm | O algoritmo com que essa chave deve ser usada: `ES256`. |
| **`use`** | Public Key Use | Para que serve a chave. `sig` = assinatura. |
| **`d`** | Private key | A parte **privada** de uma JWK de curva elíptica. **Nunca é publicada**: a entidade `SigningKey` monta o JWK publicado campo por campo, então `d` não tem como vazar. |

O header `Cache-Control: public, max-age=300` desse endpoint permite que os serviços guardem o JWKS por 5 minutos, em vez de buscá-lo a cada token.

---

## Endpoint de token

`POST /realms/{realm}/protocol/openid-connect/token`

| Termo | Significado |
|---|---|
| **`application/x-www-form-urlencoded`** | O formato de corpo exigido pelo OAuth, o mesmo de um formulário HTML (`a=1&b=2`). JSON é rejeitado com `invalid_request`. |
| **`grant_type`** | Qual grant está sendo usado: `authorization_code`, `refresh_token` ou `client_credentials`. |
| **`client_credentials`** | Grant de máquina para máquina: o client se autentica com o próprio `client_id` e `client_secret` e recebe um token em nome dele mesmo, sem usuário envolvido. Exclusivo de clients confidenciais. |
| **`authorization_code`** | Grant do login de usuário: o navegador vai ao Gatehouse, o usuário faz login e o client troca o código recebido por tokens. Exige PKCE. |
| **`refresh_token`** | Grant que troca um *refresh token* por um access token novo, sem novo login. Exige `authorization_code` no mesmo client. |
| **`client_secret_basic`** | Autenticação do client pelo cabeçalho `Authorization: Basic base64(client_id:client_secret)` (RFC 7617). É o método preferido. |
| **`client_secret_post`** | Autenticação do client enviando `client_id` e `client_secret` no corpo do formulário. Usar os dois métodos ao mesmo tempo dá `invalid_request`. |
| **`access_token`** | O campo da resposta com o JWT. |
| **`token_type`** | `Bearer`, em que quem apresenta o token tem o acesso, ou `DPoP`, em que é preciso provar também a posse da chave. |
| **`expires_in`** | Em quantos segundos o token expira. |
| **`Cache-Control: no-store`** / **`Pragma: no-cache`** | Cabeçalhos que proíbem navegadores e proxies de guardar a resposta, que contém um token. `Pragma` é a versão antiga, mantida para clientes HTTP/1.0. |

---

## Autenticação nas requisições HTTP

| Termo | Significado |
|---|---|
| **`Authorization`** | O cabeçalho HTTP que carrega a credencial da requisição. |
| **Basic** | Esquema em que a credencial é `usuário:senha` em base64. O Gatehouse o usa só para autenticar clients no `/token`. |
| **Bearer** | Esquema em que a credencial é um token: `Authorization: Bearer <access_token>`. As rotas protegidas exigem um access token emitido pelo próprio Gatehouse. |
| **`WWW-Authenticate`** | Cabeçalho das respostas 401 que diz ao cliente como se autenticar. `Basic realm="gatehouse"` no `/token`; `Bearer` quando falta o token; `Bearer error="invalid_token"` quando o token é inválido ou expirou. |
| **Guard** | O componente do Nest que roda antes de cada rota. O `AccessTokenGuard` deixa passar as rotas marcadas com `@Public()` e exige um Bearer válido em todas as outras. |
| **`@Public()`** | Decorator que marca uma rota ou um controller inteiro como acessível sem token, como o JWKS e o `/token`. |

---

## Login no navegador

`GET` e `POST /realms/{realm}/protocol/openid-connect/auth`, o início do fluxo `authorization_code`.

| Termo | O que é |
|---|---|
| **Endpoint de autorização** (`/auth`) | Para onde o app manda o navegador para o usuário fazer login. Valida o pedido, mostra a tela de login (ou reaproveita a sessão) e devolve o navegador ao app com um código. |
| **Authorization code** | Código de uso único, válido por 60 segundos, que o app troca por tokens no `/token`. O Gatehouse guarda só o hash dele. |
| **`response_type=code`** | Diz que o app quer um código de autorização. É o único tipo aceito. |
| **`redirect_uri`** | Para onde o navegador volta depois do login. Precisa ser **exatamente** uma das cadastradas no client. |
| **`state`** | Valor aleatório que o app envia e recebe de volta igual. Serve para o app ligar a resposta ao pedido que ele fez e se proteger de CSRF. |
| **`nonce`** | Valor aleatório que o app envia e que vai voltar dentro do `id_token`, para impedir que um `id_token` antigo seja reaproveitado. |
| **`code_challenge`** / **`code_verifier`** | As duas metades do PKCE. O app envia o `code_challenge` (o SHA-256 do `code_verifier`) no `/auth` e o `code_verifier` no `/token`. |
| **`code_challenge_method=S256`** | Diz que o `code_challenge` é um SHA-256. É o único método aceito; o `plain` é recusado. |
| **`prompt`** | Como o app quer tratar a tela de login. `login` e `select_account` pedem um novo login mesmo com sessão; `none` proíbe qualquer tela e devolve `login_required` se não houver sessão. Outros valores, como `consent`, dão `invalid_request`. |
| **`max_age`** | Idade máxima do login, em segundos. Se a senha foi digitada há mais tempo que isso, o Gatehouse pede de novo. |
| **`login_required`** | Erro devolvido ao app quando ele pediu `prompt=none`, mas o usuário precisa fazer login. |
| **`iss` na resposta** | O issuer do realm, enviado junto com o código na volta para o app (RFC 9207). Permite ao app confirmar que a resposta veio do IdP certo. |
| **Sessão SSO** | O login guardado no navegador pelo cookie `GATEHOUSE_SESSION`, que leva só um valor aleatório; o banco guarda o hash. Enquanto a sessão vale, outros apps do mesmo realm entram sem pedir a senha de novo. |
| **Novo login na mesma sessão** | Se o usuário digita a senha de novo, a sessão continua a mesma, com `auth_time` e cookie novos, e os outros apps seguem conectados. Se quem entra é outro usuário, a sessão anterior é encerrada. |
| **Sessão ociosa** / **validade máxima** | A sessão cai se ficar sem uso por `sessionIdleTimeout` (30 min por padrão) ou, mesmo em uso, depois de `sessionMaxLifespan` (10 h por padrão). Os dois são configurados por realm. |
| **CSRF** | Cross-Site Request Forgery: um site malicioso fazer o navegador enviar um formulário em nome do usuário. O formulário de login leva um token que precisa bater com o do cookie `GATEHOUSE_LOGIN_CSRF`. |
| **Redirecionador aberto** | Um servidor que redireciona para qualquer endereço recebido na URL, o que um atacante usa para dar credibilidade a links de phishing. O `/auth` mostra uma página de erro, em vez de redirecionar, sempre que o client ou a `redirect_uri` não são reconhecidos. |
| **Clickjacking** | Carregar a tela de login dentro de um `iframe` invisível para enganar o usuário. Bloqueado por `X-Frame-Options: DENY` e `frame-ancestors 'none'`. |
| **CSP** | Content Security Policy: o cabeçalho que diz ao navegador o que a página pode carregar. A tela de login não permite script nenhum. |
| **Tema de login** | A aparência da tela de login. Hoje existe o tema padrão; a porta `LoginTheme` permite trocar por temas personalizados no futuro. |
| **`303 See Other`** | O redirect usado depois do `POST` de login, que faz o navegador seguir com `GET` e nunca reenviar a senha. |

---

## Tokens do usuário, UserInfo, logout e discovery

| Termo | O que é |
|---|---|
| **PKCE** | Proof Key for Code Exchange (RFC 7636), pronuncia-se "pixy". O app gera um segredo aleatório (`code_verifier`), envia só o SHA-256 dele (`code_challenge`) no `/auth` e o segredo original na troca do código no `/token`. Quem roubar o código não consegue trocá-lo. Obrigatório para todos os clients, só com `S256`. |
| **Client público na troca do código** | Um client público manda só o `client_id` no `/token`, sem secret: quem prova a posse do código é o PKCE. Se ele mandar um secret, é `invalid_client`. |
| **`id_token`** | O token do OIDC que diz quem fez login, emitido quando o escopo tem `openid`. Tem `typ: JWT` (diferente do `at+jwt` do access token, por isso nunca serve como access token), `aud` e `azp` iguais ao `client_id`, `auth_time`, `sid`, `nonce` e as claims dos escopos `profile` (`preferred_username` e, se o usuário preencheu, `name`) e `email`. |
| **`azp`** | Authorized party: o client para quem o `id_token` foi emitido. |
| **`auth_time`** | Quando o usuário digitou a senha pela última vez nesta sessão, em Unix time. |
| **`sid`** | Session ID: o id da sessão SSO, presente no access token e no `id_token`. É por ele que o logout encontra a sessão. |
| **Refresh token** | Valor aleatório (só o hash é guardado) que troca por novos tokens sem novo login. Só é emitido para clients com o grant `refresh_token`, vence junto com a sessão e some quando a sessão termina. |
| **Rotação de refresh token** | Cada uso devolve um refresh token **novo** e invalida o anterior. |
| **Família de refresh tokens** | Todos os refresh tokens nascidos do mesmo login. Se um token já trocado for usado de novo, é sinal de roubo: a família inteira é revogada e a sessão é encerrada. |
| **Redução de escopo no refresh** | O refresh pode pedir um `scope` menor: o access token novo vem com o escopo menor, mas o refresh token novo mantém o escopo original (RFC 6749 §6). Pedir escopo maior é `invalid_scope`. |
| **`scope`** | Lista de permissões concedidas, separadas por espaço (`openid profile email`). Vai no access token e chega ao `Principal` como `scopes`. |
| **UserInfo** (`/userinfo`) | Endpoint que devolve as claims do usuário dono do access token, conforme os escopos. Exige o escopo `openid` e aceita `GET` e `POST`. |
| **`insufficient_scope`** | Erro Bearer (403) de um token válido que não tem o escopo exigido, como um token sem `openid` no `/userinfo`. |
| **RP-Initiated Logout** | O app (Relying Party) manda o navegador ao `/logout` para encerrar a sessão no Gatehouse. |
| **`id_token_hint`** | O `id_token` que o app recebeu, enviado no logout para provar de qual client e sessão é o pedido. É aceito mesmo expirado, mas a assinatura e o emissor são conferidos. Sem ele, o Gatehouse pede confirmação ao usuário. |
| **`post_logout_redirect_uri`** | Para onde o navegador volta depois do logout. Precisa estar **exatamente** na lista `postLogoutRedirectUris` do client; senão aparece uma página de erro e não há redirect. |
| **Discovery** (`/.well-known/openid-configuration`) | Documento público de cada realm com os endpoints, grants, escopos, algoritmos e métodos de PKCE suportados. As bibliotecas OIDC se configuram sozinhas a partir dele. |
| **Revogação** | Invalidar antes do `exp`. Logout, reuso detectado, client ou usuário desabilitado e o `/revoke` valem na hora para o próprio Gatehouse e para a introspecção. Uma API que valida o token só pelo JWKS continua a aceitá-lo até ele expirar (5 min por padrão). |

---

## Revogação, introspecção e DPoP

| Termo | O que é |
|---|---|
| **`/revoke`** | Endpoint em que o client descarta um token (RFC 7009). Revogar um refresh token derruba a família dele e os access tokens que ela gerou. Um token desconhecido ou de outro client também recebe 200, para não revelar nada. |
| **`/token/introspect`** | Endpoint em que um client confidencial pergunta se um access token do realm ainda vale (RFC 7662). Responde `active: true` com as claims ou só `active: false`. |
| **`notBefore`** | Data gravada no client pela ação "revogar todos os tokens" e pela troca do secret. Os tokens emitidos antes dela deixam de valer. |
| **DPoP** | Demonstrating Proof of Possession (RFC 9449): prende o token a uma chave do client. Quem roubar o token não consegue usá-lo sem a chave privada. É opcional, e `requireDpop` o torna obrigatório num client. |
| **Prova DPoP** | JWT assinado em `ES256`, enviado no cabeçalho `DPoP` a cada requisição. Vale para um método e uma URL, por cerca de um minuto, e só uma vez. |
| **`cnf` / `jkt`** | A claim que guarda no token a impressão digital (*thumbprint*) da chave a que ele está preso. |
| **`DPoP-Nonce`** | Valor que o Gatehouse envia e que a próxima prova precisa repetir. Mostra que a prova acabou de ser criada. |
| **Web origins** | Origens de onde o navegador pode chamar os endpoints do client (CORS). São configuradas por client. |

---

## Proteção da conta

| Termo | O que é |
|---|---|
| **Bloqueio por tentativas** | Trava o login do usuário por `lockoutDuration` (15 min por padrão) depois de `maxLoginFailures` senhas ou códigos errados (5 por padrão). A tela mostra a mesma mensagem de senha errada, para não revelar que a conta existe. Um admin pode desbloquear antes. |
| **MFA** | Multi-Factor Authentication: pedir uma segunda prova além da senha. Com `otpRequired`, o realm obriga quem ainda não tem a configurá-la no próximo login. |
| **TOTP** | Time-based One-Time Password (RFC 6238): o código de 6 dígitos do aplicativo autenticador, que muda a cada 30 segundos. Cada código só é aceito uma vez. |
| **Código de recuperação** | Um dos 10 códigos de uso único entregues ao configurar o TOTP, para entrar sem o aplicativo. Só o hash é guardado. |
| **`amr`** | Authentication Methods References: a claim do `id_token` que diz como o usuário se autenticou. |
| **Redefinição de senha** | O link "Esqueci minha senha" envia um email com um link de uso único, válido por 15 minutos. Trocar a senha encerra todas as sessões e remove o bloqueio, mas o MFA continua sendo pedido. A resposta é igual quando a conta não existe. Cada usuário recebe no máximo um email por minuto; dentro desse intervalo, o link anterior continua valendo. |
| **Verificação de email** | Com `emailVerificationRequired`, o realm só deixa entrar quem confirmou o email. Quem ainda não confirmou recebe, ao digitar a senha, um link de uso único válido por 24 horas, no máximo um por minuto. Precisa de SMTP: se ele for retirado depois, o Gatehouse deixa de exigir a verificação, em vez de trancar todos para fora. |
| **Console da conta** | A tela em `/account/{realm}`, no mesmo endereço do console, em que o próprio usuário vê o seu perfil, preenche o nome, troca o email e a senha, ativa ou desativa o MFA, gera novos códigos de recuperação e encerra as suas sessões. Trocar o email ou a senha e mexer no MFA pedem a senha atual, e errá-la conta para o bloqueio. Trocar a senha encerra as outras sessões e mantém a atual. |
| **Troca de email** | O usuário pede a troca na tela da conta, e o Gatehouse envia um link ao novo endereço. O email só muda quando o link é confirmado, em até 24 horas; o endereço antigo recebe um aviso, e links de redefinição de senha pendentes deixam de valer. Num realm que faz login por email, o nome de usuário muda junto. Se outra conta já usa o endereço, a resposta é a mesma, mas o link não funciona. Precisa de um servidor SMTP. |
| **Tour do console** | O passeio guiado que abre no primeiro acesso ao console e pode ser refeito pelo botão **Tour** do menu. Ele visita as telas do `master` e só mostra, sem alterar nada. Que ele já foi visto fica guardado no navegador, então aparece de novo em outro dispositivo. |
| **Auditoria** | O registro de quem entrou, de quem errou a senha ou o código, das mudanças que cada usuário fez na própria conta e do que cada admin fez, com data, IP e dispositivo. Fica em `audit_events`, aparece no console em **Auditoria** e na API em `/admin/realms/{realm}/audit`. Os eventos são apagados depois de 180 dias. Criar e excluir um realm fica registrado no `master`. O Gatehouse guarda o nome dos campos alterados, nunca os valores, e não guarda o que foi digitado quando o usuário não existe, porque às vezes é a senha no campo errado. Anonimizar ou excluir um usuário apaga o nome, o IP e o dispositivo dele dos eventos, mas o histórico continua. |
| **Client `account-console`** | O client público por onde a tela da conta faz login. Todo realm ganha o seu na criação ou quando o backend inicia, desde que `GATEHOUSE_ADMIN_CONSOLE_URL` esteja definida. Não pode ser excluído, mas desabilitá-lo desliga a tela naquele realm. |
| **API da conta** | As rotas em `/realms/{realm}/account`. Só aceitam o token de um usuário daquele realm emitido para o `account-console`, e só alcançam a conta do próprio usuário. |
| **Anonimizar** | Trocar os dados pessoais do usuário por valores sem significado e remover sessões, tokens, MFA e papéis. O registro continua existindo, mas não pode mais ser alterado. |
| **Excluir** | Apagar o registro de vez. |

---

## Códigos de erro

### Do OAuth (endpoint `/token`)

Respondem no formato `{ "error": "...", "error_description": "..." }` da RFC 6749 §5.2.

| Código | HTTP | Quando acontece |
|---|---|---|
| **`invalid_request`** | 400 | Requisição malformada: corpo que não é formulário, parâmetro repetido ou faltando, ou os dois métodos de autenticação ao mesmo tempo. |
| **`invalid_client`** | 401 | A autenticação do client falhou. Client inexistente, secret errado, client desabilitado e client público recebem **a mesma** resposta, para não revelar quais `client_id` existem. |
| **`unauthorized_client`** | 400 | O client se autenticou, mas não tem permissão para usar esse grant. |
| **`unsupported_grant_type`** | 400 | O Gatehouse não suporta o `grant_type` pedido. |
| **`invalid_dpop_proof`** | 400 | A prova DPoP falta num client que a exige, é inválida, foi repetida ou é de outra chave. |
| **`use_dpop_nonce`** | 400 | A prova veio sem o nonce atual. O client deve repetir com o valor do cabeçalho `DPoP-Nonce`. Nas rotas protegidas, o status é 401 e o código vem no `WWW-Authenticate`. |

### Do Bearer (rotas protegidas)

| Código | HTTP | Quando acontece |
|---|---|---|
| **`invalid_token`** | 401 | O token está expirado, malformado, assinado por uma chave desconhecida, foi alterado ou pertence a um realm desabilitado. No `/userinfo`, também quando o token é de outro realm ou o usuário foi desabilitado. |
| **`insufficient_scope`** | 403 | O token é válido, mas não tem o escopo exigido. |

### Da Admin API

Respondem no formato `{ "statusCode": ..., "error": "...", "message": "..." }`.

| Código | HTTP | Quando acontece |
|---|---|---|
| **`unauthorized`** | 401 | Falta o token, ou ele é inválido. |
| **`forbidden`** | 403 | O token é válido, mas quem o apresenta não é admin do realm pedido. É decidido antes de consultar o realm, então não revela se o realm existe. |
| **`validation_failed`** | 400 | O corpo da requisição não tem o formato esperado. |
| **`invalid_realm_configuration`** | 422 | O formato está certo, mas o valor quebra uma regra: nome fora do padrão, duração do token fora do intervalo etc. |
| **`weak_password`** | 422 | A senha não atende à política do realm. |
| **`realm_already_exists`** | 409 | Já existe um realm com esse nome. |
| **`realm_not_found`** | 404 | O realm não existe (só um admin global chega a ver essa resposta). |
| **`realm_status_requires_global_admin`** | 403 | Um admin de realm tentou habilitar ou desabilitar o próprio realm; só o admin global pode. |
| **`master_realm_cannot_be_disabled`** | 422 | Tentativa de desabilitar o `master`, que deixaria o Gatehouse sem administração. |
| **`user_not_found`** | 404 | O usuário não existe **neste** realm (um id de outro realm também dá 404). |
| **`user_already_exists`** | 409 | Já existe um usuário com esse username ou e-mail no realm. |
| **`username_required`** | 422 | O realm não usa o e-mail como username, e nenhum username foi enviado. |
| **`invalid_username`** | 422 | Username fora do padrão: 3 a 64 letras, números, `.` `_` `-`. |
| **`role_not_found`** | 404 | O papel não existe neste realm, ou neste client no caso de um papel de client. |
| **`role_already_exists`** | 409 | Já existe um papel com esse nome no realm, ou no client no caso de um papel de client. |
| **`invalid_role_name`** | 422 | Nome de papel fora do padrão: letras, números, `.` `_` `:` `-`, até 64 caracteres. |
| **`reserved_role`** | 422 | Tentativa de apagar o papel `admin`, que todo realm precisa ter. |
| **`client_not_found`** | 404 | O client não existe neste realm. |
| **`client_already_exists`** | 409 | Já existe um client com esse `client_id` no realm. |
| **`invalid_client_configuration`** | 422 | A configuração quebra uma regra do client: `client_id` ou nome fora do padrão, client público com `client_credentials`, `authorization_code` sem redirect URI, redirect URI inválida etc. |
| **`public_client_has_no_secret`** | 422 | Pedido de secret novo para um client público, que não tem secret. |
| **`invalid_grant`** | 400 | Código de autorização ou refresh token desconhecido, expirado, já usado, de outro client ou com PKCE/`redirect_uri` que não confere. A mesma resposta para todos os casos. |
| **`unsupported_response_type`** | redirect | O `/auth` recebeu um `response_type` diferente de `code`. |
| **`invalid_scope`** | redirect | O `/auth` recebeu um escopo fora de `openid`, `profile` e `email`. |
| **`last_realm_admin`** | 409 | Desabilitar o usuário ou tirar o papel `admin` dele deixaria o realm sem nenhum admin habilitado. |
| **`mail_not_configured`** | 409 | Tentativa de exigir a verificação de email sem um servidor SMTP. |
| **`own_email_not_verified`** | 409 | Um admin tentou exigir a verificação de email no próprio realm sem ter o email verificado, e ficaria sem acesso. |
| **`cannot_remove_yourself`** | 409 | Um admin tentou excluir ou anonimizar a própria conta. |
| **`user_anonymized`** | 409 | O usuário foi anonimizado e não pode mais ser alterado. |
| **`session_not_found`** | 404 | A sessão não existe para esse usuário. |
| **`protected_client`** | 409 | Tentativa de excluir o client `admin-console` do `master` ou o `account-console` de um realm, por onde o console e a tela da conta fazem login. |
| **`wrong_password`** | 422 | A senha atual enviada à API da conta está errada. |
| **`email_unchanged`** | 409 | O novo email é o que a conta já tem, e ele já está verificado. |
| **`email_link_too_soon`** | 409 | Um link de verificação foi enviado a esse usuário há menos de um minuto. |
| **`account_locked`** | 409 | A conta está bloqueada por excesso de tentativas, então a API da conta não aceita senha nem código. |
| **`invalid_otp_code`** | 422 | O código do app autenticador não confere ao ativar o MFA. |
| **`otp_setup_expired`** | 409 | A ativação do MFA passou de 10 minutos ou o `setupToken` não é válido. |
| **`otp_already_configured`** | 409 | A conta já tem um app autenticador. É preciso desativá-lo antes de configurar outro. |
| **`otp_not_configured`** | 409 | Pedido de novos códigos de recuperação numa conta sem app autenticador. |
| **`otp_required_by_realm`** | 409 | O realm exige MFA, então o usuário não pode desativá-lo. |
| **`master_realm_cannot_be_deleted`** | 409 | Tentativa de excluir o realm `master`. |
| **`signing_key_not_found`** | 404 | A chave de assinatura não existe neste realm. |
| **`active_signing_key_cannot_be_revoked`** | 409 | Tentativa de revogar a chave ativa. É preciso rotacioná-la antes. |

---

## Criptografia

| Sigla / termo | O que é | Onde o Gatehouse usa |
|---|---|---|
| **ES256** | ECDSA com a curva P-256 e o hash SHA-256 | Assinatura de todos os tokens |
| **ECDSA** | Elliptic Curve Digital Signature Algorithm | O algoritmo de assinatura por trás do ES256. Gera assinaturas curtas com chaves pequenas. |
| **EC** | Elliptic Curve | Família de criptografia baseada em curvas elípticas |
| **P-256** | Curva elíptica padronizada pelo NIST (também chamada secp256r1) | A curva das chaves de assinatura |
| **NIST** | National Institute of Standards and Technology | Órgão americano que padroniza algoritmos criptográficos |
| **SHA-256** | Secure Hash Algorithm, saída de 256 bits | Parte do ES256 e hash dos `client_secret`, guardados como `sha256$<base64url>` |
| **Hash** | Função de mão única: dá para calcular, mas não para desfazer | Senhas e secrets nunca são guardados, só o hash deles |
| **Argon2id** | Algoritmo de hash de senha resistente a força bruta, inclusive em GPU (RFC 9106) | Senhas dos usuários. Diferente do SHA-256, é lento de propósito. |
| **PHC string** | Formato textual de hash que carrega algoritmo, parâmetros e salt (`$argon2id$v=19$m=...`) | Como o hash da senha é guardado |
| **Salt** | Valor aleatório misturado em cada hash | Faz a mesma senha gerar hashes diferentes |
| **AES-256-GCM** | Advanced Encryption Standard, chave de 256 bits, modo Galois/Counter | Criptografa as chaves privadas de assinatura guardadas no banco |
| **GCM** | Galois/Counter Mode | Modo do AES que, além de cifrar, autentica o conteúdo: qualquer alteração faz a decifragem falhar |
| **IV** | Initialization Vector | Valor aleatório de 12 bytes, novo a cada criptografia, para o mesmo conteúdo nunca gerar o mesmo resultado |
| **Auth tag** | Authentication tag | Os 16 bytes que o GCM gera para detectar alteração. O formato salvo é `v1.<iv>.<tag>.<ciphertext>`. |
| **Ciphertext** | Texto cifrado | O conteúdo já criptografado |
| **KEK** | Key Encryption Key | Uma chave que serve para criptografar outras chaves. É a `GATEHOUSE_KEY_ENCRYPTION_KEY`; perdê-la torna ilegíveis todas as chaves de assinatura guardadas. |
| **PKCS#8** | Public-Key Cryptography Standards #8 | Formato padrão de chave privada. É como a chave privada fica antes de ser criptografada. |
| **PEM** | Privacy-Enhanced Mail | O formato texto `-----BEGIN PRIVATE KEY-----` que envolve a chave PKCS#8 |
| **base64** | Codificação de bytes em texto | Formato da `GATEHOUSE_KEY_ENCRYPTION_KEY` |
| **base64url** | Variante do base64 segura para URLs: troca `+/` por `-_` e não usa `=` (RFC 4648 §5) | As partes do JWT, as coordenadas do JWK, os secrets e o `jti` |
| **`timingSafeEqual`** | Comparação que leva o mesmo tempo dando certo ou errado | Na verificação do `client_secret`, para o tempo de resposta não revelar quantos caracteres estão certos |

---

## Banco de dados e infraestrutura

| Sigla / termo | O que é |
|---|---|
| **UUID** | Universally Unique Identifier: o formato dos IDs de todas as tabelas. |
| **UUIDv7** | Versão de UUID que começa pelo horário de criação, então os IDs saem em ordem e ficam mais eficientes em índices (RFC 9562). |
| **citext** | Tipo de texto do Postgres que compara sem diferenciar maiúsculas de minúsculas. Usado em `username` e `email`, para que `Admin` e `admin` sejam o mesmo usuário. |
| **Índice único parcial** | Índice que só vale para parte das linhas. O `signing_keys_one_active_per_realm` garante no banco no máximo uma chave `ACTIVE` por realm. |
| **Migration** | Arquivo SQL versionado que leva o banco de uma versão do schema para a próxima. |
| **ORM** | Object-Relational Mapping: a camada que traduz entre tabelas e objetos. No Gatehouse é o Prisma. |
| **ESM** | ECMAScript Modules: o sistema de módulos `import`/`export` do JavaScript, usado em todo o backend. |
| **E2E** | End-to-end: testes que sobem a aplicação de verdade e falam com o banco. Rodam no banco `gatehouse_test`. |
| **CI** | Continuous Integration: o GitHub Actions, que roda lint, build e testes a cada push e pull request. |
| **nginx** | Servidor web que entrega os arquivos estáticos do frontend no Docker. |
| **SMTP** | O protocolo de envio de email. É configurado em `GATEHOUSE_SMTP_URL`; sem ele, a redefinição de senha fica desligada. |
| **Mailpit** | Servidor de email de desenvolvimento, que captura as mensagens e as mostra em `http://localhost:8025`. |
