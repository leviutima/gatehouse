# Gatehouse: console

O console de administração do Gatehouse, em React 19, Vite, TanStack Router, TanStack Query e o design system `@leviutima/ds`. Para uma visão geral do projeto, veja o [README principal](../README.md).

## Desenvolvimento

Requer Node.js 24 e o [backend](../backend/README.md) rodando em http://localhost:9000.

```bash
npm install
npm run dev
```

O console abre em http://localhost:5173. O backend cria o client `admin-console` com o endereço de `GATEHOUSE_ADMIN_CONSOLE_URL` quando ele ainda não existe. Se o seu já existe com outro endereço, ajuste a redirect URI e a web origin dele.

A tela da conta fica no mesmo app, em `/account/{realm}`, e entra pelo client `account-console` daquele realm. O endereço decide, ao carregar a página, qual das duas áreas abre; passar de uma para a outra recarrega o app, porque cada uma tem a sua sessão.

O tour do console fica em `features/console-tour`. Cada parada aponta para um elemento marcado com `data-tour` (ou `tourId`, nos componentes de `shared/ui`), e um teste falha se a marca sumir da tela.

Em desenvolvimento, a URL do Gatehouse vem de `VITE_GATEHOUSE_ISSUER`, no `.env.development`. No Docker, ela vem da variável `GATEHOUSE_ISSUER` do contêiner, entregue ao navegador em `/config.js`. Assim a mesma imagem serve para qualquer endereço.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run lint` | oxlint e Steiger, que confere as regras do FSD |
| `npm test` | Testes |
| `npm run build` | Verificação de tipos e build de produção |

## Estrutura

O código segue o [Feature-Sliced Design](https://feature-sliced.design): `app`, `pages`, `widgets`, `features`, `entities` e `shared`. Uma camada só importa das que estão abaixo dela, sempre pela API pública (`index.ts`) de cada slice.

Os textos ficam em `src/shared/config/i18n/locales`, em português e inglês. Uma tradução que falta quebra a verificação de tipos.

Os tokens ficam só na memória, então recarregar a página passa de novo pelo Gatehouse, que reaproveita a sessão SSO.
