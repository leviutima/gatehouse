export const clients = {
  list: {
    title: 'Clients',
    description: 'Aplicações que fazem login de usuários ou chamam APIs por meio deste realm.',
    create: 'Novo client',
    loading: 'Carregando clients…',
    loadFailed: 'Não foi possível carregar os clients.',
    empty: 'Nenhum client ainda.',
    clientId: 'Client ID',
    name: 'Nome',
    type: 'Tipo',
    status: 'Status',
  },
  types: {
    PUBLIC: 'Público',
    CONFIDENTIAL: 'Confidencial',
  },
  page: {
    loading: 'Carregando client…',
    notFound: 'Não existe um client chamado {{clientId}}.',
    loadFailed: 'Não foi possível carregar o client.',
    secretTitle: 'Client secret',
    secretDescription:
      'A senha que este client usa para obter tokens. O Gatehouse guarda apenas o hash dela.',
    tokensTitle: 'Tokens',
    tokensDescription:
      'Revoga todos os access tokens e refresh tokens que este client recebeu até agora. O client secret continua o mesmo.',
    rolesTitle: 'Client roles',
    rolesDescription:
      'Roles que só fazem sentido para este client. Elas vão em <code>resource_access.{{clientId}}</code> dos tokens que este client recebe.',
  },
  create: {
    title: 'Novo client',
    created: 'Client <code>{{clientId}}</code> criado',
    open: 'Abrir o client',
    publicNoSecret:
      'Clients públicos não têm client secret. Eles precisam usar PKCE para proteger o código de autorização.',
    submit: 'Criar client',
    failed: 'Não foi possível criar o client.',
    exists: 'Este realm já tem um client com este client ID.',
  },
  form: {
    identityTitle: 'Identidade',
    identityDescription: 'Como o client se apresenta nas requisições OAuth.',
    clientId: 'Client ID',
    clientIdHintCreate: 'Enviado como client_id. Não pode ser alterado depois.',
    clientIdHintEdit: 'Não pode ser alterado depois da criação.',
    name: 'Nome',
    namePlaceholder: 'Serviço de cobrança',
    type: 'Tipo de client',
    typeConfidential: 'Confidencial: roda em um servidor e guarda um client secret',
    typePublic: 'Público: roda em um navegador ou app e não consegue guardar um secret',
    typeFixed: '{{type}}. Não pode ser alterado depois da criação.',
    grantsTitle: 'Grant types',
    grantsDescription: 'As formas pelas quais este client pode obter tokens.',
    grants: {
      AUTHORIZATION_CODE: {
        label: 'Authorization code',
        hint: 'Os usuários entram pela página de login do Gatehouse.',
      },
      REFRESH_TOKEN: {
        label: 'Refresh token',
        hint: 'Renova os tokens do usuário sem um novo login.',
      },
      CLIENT_CREDENTIALS: {
        label: 'Client credentials',
        hint: 'Um serviço chama APIs em nome próprio, sem usuário.',
      },
    },
    urlsTitle: 'URLs',
    urlsDescription:
      'Para onde o Gatehouse pode mandar os usuários de volta e quais origens do navegador podem chamá-lo. Uma por linha.',
    redirectUris: 'Redirect URIs',
    redirectUrisHint: 'Obrigatório com o grant authorization code.',
    postLogoutRedirectUris: 'Post-logout redirect URIs',
    webOrigins: 'Web origins',
    webOriginsHint: 'Podem chamar os endpoints de token, userinfo e admin (CORS).',
    bindingTitle: 'Vínculo de tokens',
    bindingDescription:
      'Vincula os tokens a uma chave que o client guarda, então um token roubado não serve sem essa chave.',
    requireDpop: 'Exigir DPoP',
    requireDpopHelp:
      'O Gatehouse recusa tokens a este client, a menos que cada requisição de token traga uma prova DPoP de posse da chave (RFC 9449). Ligue apenas se o client envia provas DPoP.',
    nativeTitle: 'App de celular',
    nativeDescription: 'Como as pessoas entram em um app feito por você.',
    nativeLogin: 'Login dentro do app',
    nativeLoginHelp:
      'O app mostra a própria tela de login em vez de abrir a página do Gatehouse. Ligue apenas em apps feitos por você: o app vê a senha.',
    statusTitle: 'Status',
    statusDescription: 'Um client desabilitado não obtém tokens novos nem renova os antigos.',
    enabled: 'Habilitado',
    failed: 'Não foi possível salvar o client.',
  },
  secret: {
    body: 'Um novo client secret substitui o atual na hora e revoga todos os tokens que este client recebeu. Serviços que ainda usam o secret antigo deixam de obter tokens.',
    action: 'Gerar um novo secret',
    question: 'Substituir o secret atual?',
    failure: 'Não foi possível gerar um secret.',
  },
  delete: {
    title: 'Zona de perigo',
    description: 'Ações que não têm volta.',
    body: 'Exclui o client com as roles, códigos e tokens dele. As aplicações que usam este client param na hora.',
    action: 'Excluir client',
    question: 'Excluir {{clientId}} para sempre?',
    failed: 'Não foi possível excluir o client.',
    protected:
      'O próprio Gatehouse faz login por este client. Sem ele, ninguém entraria no console nem na tela da conta, então ele não pode ser excluído.',
  },
  revoke: {
    body: 'Todos que entraram por este client precisam entrar de novo, e serviços que usam client credentials precisam pedir um novo token. Tokens emitidos depois funcionam normalmente.',
    lastRevoked: 'Última revogação:',
    never: 'nunca',
    consoleTitle: 'O console faz login por este client',
    consoleBody:
      'Revogar os tokens dele também desconecta você, junto com todos os outros administradores. Depois o console leva você para a página de login.',
    doneSelf: 'Tokens revogados. Desconectando você…',
    doneOthers: 'Todos os tokens emitidos até agora foram revogados.',
    action: 'Revogar todos os tokens',
    questionSelf: 'Revogar todos os tokens e desconectar você?',
    questionOthers: 'Desconectar todos deste client?',
    failure: 'Não foi possível revogar os tokens.',
  },
}
