export const realms = {
  home: {
    welcome: 'Bem-vindo de volta, {{username}}',
    description:
      'Escolha um realm para gerenciar seus usuários, clients e roles. Cada realm tem as próprias chaves de assinatura, e tokens de um realm nunca são aceitos por outro.',
  },
  picker: {
    loading: 'Carregando realms…',
    forbidden:
      'Esta conta não é administradora do realm master, por isso não pode listar os realms.',
    loadFailed: 'Não foi possível carregar os realms.',
    emptyTitle: 'Nenhum realm ainda',
    emptyBody: 'Crie um realm para começar a adicionar usuários, clients e roles.',
    create: 'Criar realm',
    createHint: 'Com usuários, clients e chaves próprios',
    filterLabel: 'Filtrar realms',
    filterPlaceholder: 'Filtrar por nome ou nome de exibição',
    count_zero: 'Nenhum realm',
    count_one: '{{count, number}} realm',
    count_other: '{{count, number}} realms',
    noMatchTitle: 'Nenhum realm corresponde ao filtro',
    noMatchBody: 'Confira a grafia ou limpe o filtro para ver todos os realms.',
    listLabel: 'Realms',
    admin: 'Admin',
    adminRealm: ', realm de administração',
    noDisplayName: 'Sem nome de exibição',
  },
  guard: {
    loading: 'Carregando realm…',
    notFound: 'Não existe um realm chamado {{realm}}.',
    loadFailed: 'Não foi possível carregar o realm.',
    disabledTitle: 'Este realm está desabilitado',
    disabledBody:
      'Seus usuários não conseguem entrar e seus tokens são rejeitados. Habilite-o em <badge>Configurações</badge>.',
  },
  create: {
    title: 'Novo realm',
    realmTitle: 'Realm',
    realmDescription: 'O nome aparece em todas as URLs do realm, inclusive no issuer.',
    name: 'Nome',
    nameHint: 'Letras minúsculas, dígitos e hífens. Não pode ser alterado depois.',
    displayName: 'Nome de exibição',
    loginIdentifier: 'Os usuários entram com',
    loginIdentifierHint: 'Não pode ser alterado depois.',
    adminTitle: 'Primeiro admin',
    adminDescription:
      'Alguém que gerencia este realm sem depender de um admin do master. Você também pode adicionar depois.',
    withAdmin: 'Criar o primeiro admin do realm',
    adminUsername: 'Nome de usuário do admin',
    adminEmail: 'E-mail do admin',
    adminPassword: 'Senha do admin',
    submit: 'Criar realm',
    failed: 'Não foi possível criar o realm.',
  },
  loginIdentifiers: {
    USERNAME_OR_EMAIL: 'Nome de usuário ou e-mail',
    USERNAME: 'Nome de usuário',
    EMAIL: 'E-mail',
  },
  delete: {
    title: 'Zona de perigo',
    description: 'Ações que não têm volta.',
    body: 'Exclui o realm e tudo o que há nele: usuários, clients, roles, chaves e sessões. As aplicações que confiam neste realm param na hora.',
    typeName: 'Digite {{realm}} para confirmar',
    action: 'Excluir realm',
    failed: 'Não foi possível excluir o realm.',
    master: 'O realm master guarda os admins do Gatehouse e não pode ser excluído.',
  },
  accountPage: {
    title: 'Tela da conta',
    description: 'Onde cada usuário do realm cuida do próprio e-mail, da senha, do MFA e das sessões.',
    copy: 'Copiar o endereço da tela da conta',
    hint: 'Envie este endereço aos usuários. Para desligar a tela neste realm, desabilite o client account-console.',
  },
  settings: {
    title: 'Configurações',
    description: {
      USERNAME_OR_EMAIL:
        'Os usuários deste realm entram com nome de usuário ou e-mail. Isso foi definido na criação do realm e não pode mudar.',
      USERNAME:
        'Os usuários deste realm entram com o nome de usuário. Isso foi definido na criação do realm e não pode mudar.',
      EMAIL:
        'Os usuários deste realm entram com o e-mail. Isso foi definido na criação do realm e não pode mudar.',
    },
    generalTitle: 'Geral',
    generalDescription: 'O nome que as pessoas veem para este realm e se ele aceita logins.',
    displayName: 'Nome de exibição',
    enabled: 'Habilitado',
    enabledHelp: 'Um realm desabilitado recusa logins e seus tokens deixam de funcionar.',
    passwordsTitle: 'Senhas',
    passwordsDescription:
      'A regra para as senhas definidas daqui em diante. As senhas atuais continuam funcionando.',
    passwordMinLength: 'Tamanho mínimo',
    passwordMinLengthHint: 'Nunca menos que 8.',
    bruteForceTitle: 'Proteção contra força bruta',
    bruteForceDescription:
      'Bloqueia o usuário por um tempo depois de muitas senhas erradas seguidas. O usuário bloqueado vê a mensagem normal de senha errada, então o bloqueio nunca revela quais contas existem. Desbloqueie pela página do usuário.',
    bruteForceEnabled: 'Habilitada',
    bruteForceHelp:
      'Desligar permite que qualquer pessoa continue tentando senhas, e quem está bloqueado agora volta a entrar na hora.',
    maxLoginFailures: 'Máximo de falhas de login',
    maxLoginFailuresHint:
      'Senhas erradas seguidas antes do bloqueio. De {{min}} a {{max}}.',
    lockoutDuration: 'Duração do bloqueio',
    lockoutDurationHint: 'Em minutos, de {{min}} a {{max}} (24 h).',
    keysTitle: 'Rotação de chaves',
    keysDescription:
      'O realm troca a chave que assina os tokens de tempos em tempos. A troca acontece sozinha, na próxima vez que um token for assinado, e não derruba ninguém: a chave antiga continua validando os tokens que emitiu.',
    keyRotationEnabled: 'Rotacionar automaticamente',
    keyRotationHelp:
      'Desligada, a chave só muda quando você rotacionar pela página Chaves.',
    keyRotationDays: 'Rotacionar a cada',
    keyRotationDaysHint: 'Em dias, de {{min}} a {{max}}.',
    mfaTitle: 'Verificação em duas etapas',
    mfaDescription:
      'Além da senha, o login pede um código de 6 dígitos de um app autenticador. Quem já configurou um app sempre precisa do código, com esta opção ligada ou não.',
    otpRequired: 'Exigir para todos',
    otpRequiredHelp:
      'Quem ainda não tem um app autenticador configura no próximo login, logo depois da senha. Sessões abertas continuam até expirar.',
    emailVerificationTitle: 'Verificação de e-mail',
    emailVerificationDescription:
      'Confirma que o e-mail pertence ao usuário antes do primeiro acesso. O Gatehouse envia um link, que vale por 24 horas.',
    emailVerificationRequired: 'Exigir e-mail verificado',
    emailVerificationRequiredHelp:
      'Quem ainda não tem o e-mail verificado recebe o link ao tentar entrar. Sessões abertas continuam até expirar.',
    tokensTitle: 'Tokens e sessões',
    tokensDescription:
      'Durações em segundos. Mais curto é mais seguro; mais longo pede login com menos frequência.',
    accessTokenLifespan: 'Validade do access token',
    accessTokenLifespanHint:
      'Por quanto tempo um access token vale. Curto evita que roles removidas continuem valendo.',
    sessionIdleTimeout: 'Tempo de inatividade da sessão',
    sessionIdleTimeoutHint: 'A sessão de login termina depois desse tempo sem uso.',
    sessionMaxLifespan: 'Duração máxima da sessão',
    sessionMaxLifespanHint: 'A sessão de login termina depois desse tempo, usada ou não.',
    failed: 'Não foi possível salvar as configurações.',
  },
}
