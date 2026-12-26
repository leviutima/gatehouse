export const tour = {
  button: 'Tour',
  start: 'Fazer o tour do console',
  close: 'Fechar o tour',
  progress: '{{step, number}} de {{total, number}}',
  begin: 'Começar o tour',
  notNow: 'Agora não',
  back: 'Voltar',
  next: 'Próximo',
  done: 'Concluir',
  createRealm: 'Criar um realm',
  smallScreen: 'Nesta tela pequena ele não aparece aqui: procure no menu do topo ou abra em um computador.',
  steps: {
    welcome: {
      title: 'Conheça o Gatehouse',
      body: 'Em poucos minutos você passa por cada tela e entende para que ela serve.\n\nO tour só mostra, nada é alterado. Use os botões ou as setas do teclado, e Esc para sair.',
    },
    realms: {
      title: 'Realms: um espaço para cada produto',
      body: 'Um realm junta usuários, apps e regras de login que não se misturam com os outros.\n\nO master é especial: ele guarda os administradores do Gatehouse. Vamos usá-lo de exemplo.',
    },
    createRealm: {
      title: 'Crie um realm para os seus apps',
      body: 'Deixe o master só para administrar. Para os seus sistemas, crie um realm próprio, com um nome curto como "loja" ou "empresa".',
    },
    realmSwitcher: {
      title: 'Troque de realm por aqui',
      body: 'O menu lateral sempre mostra o realm escolhido neste campo. Antes de criar um usuário ou um client, confira se está no realm certo.',
    },
    clients: {
      title: 'Clients: os apps que fazem login',
      body: 'Cada site, app ou API que usa o Gatehouse é um client. Um app novo começa sempre neste botão.',
    },
    clientType: {
      title: 'Que tipo de app é?',
      body: 'Confidencial é para quem tem servidor. Ele recebe um secret, que aparece uma única vez, então guarde na hora.\n\nPúblico é para site sem servidor ou app de celular, que não consegue esconder um secret.',
    },
    clientGrants: {
      title: 'Como o app consegue os tokens',
      body: 'Para um app em que pessoas fazem login, marque Authorization code. Refresh token evita que elas precisem entrar de novo a toda hora.\n\nClient credentials é só para um servidor que chama uma API sozinho, sem ninguém logado.',
    },
    clientUrls: {
      title: 'Para onde a pessoa volta depois do login',
      body: 'Em Redirect URIs, coloque o endereço exato do seu app que recebe o login, como https://loja.com/callback.\n\nSe o login mostrar erro de redirect_uri, o endereço daqui está diferente do que o app enviou.',
    },
    issuer: {
      title: 'O endereço que o seu app precisa',
      body: 'Copie o issuer e cole na configuração de OpenID Connect do app, junto com o client ID. A maioria das bibliotecas descobre o resto sozinha.',
    },
    users: {
      title: 'Usuários: quem pode entrar',
      body: 'Crie a pessoa uma vez e ela entra em todos os apps deste realm com a mesma senha. A busca encontra por nome, usuário ou e-mail.',
    },
    userStatus: {
      title: 'Alguém não consegue entrar?',
      body: 'Abra o usuário e olhe aqui primeiro. Se ele errou a senha vezes demais, aparece o botão para desbloquear na hora.\n\nDesabilitar impede o login sem apagar a conta.',
    },
    userPassword: {
      title: 'Defina uma senha nova',
      body: 'Para quem esqueceu a senha, defina outra aqui e avise a pessoa. O Gatehouse nunca mostra a senha atual.\n\nPara trocar a sua, prefira o seu perfil, que também desconecta os outros dispositivos.',
    },
    userRoles: {
      title: 'Dê permissões à pessoa',
      body: 'Marque as roles que ela deve ter. No master, a role admin libera este console inteiro, então dê só a quem administra o Gatehouse.',
    },
    roles: {
      title: 'Roles: o que cada um pode fazer',
      body: 'Uma role é só um nome, como "gerente". Ela vai dentro do token, e é o seu app que decide o que ela libera.\n\nRoles criadas aqui valem no realm inteiro. As de um app só ficam na página do client.',
    },
    keys: {
      title: 'Chaves: cuidam-se sozinhas',
      body: 'Elas assinam os tokens, e é assim que os apps sabem que o login é verdadeiro. A troca é automática.\n\nRotacione à mão só se achar que uma chave vazou.',
    },
    audit: {
      title: 'Auditoria: o que aconteceu e quando',
      body: 'Logins, senhas erradas e tudo o que os administradores mudaram, com horário e aparelho. É o primeiro lugar para investigar algo estranho.',
    },
    lockout: {
      title: 'Bloqueio contra tentativas de senha',
      body: 'Nas configurações do realm, você define quantas senhas erradas bloqueiam a conta e por quanto tempo. O padrão é 5 erros e 15 minutos.',
    },
    mfa: {
      title: 'Exija a verificação em duas etapas',
      body: 'Ligado, todo mundo do realm precisa de um código do celular além da senha. Quem ainda não tem configura no próximo login.\n\nTudo nesta página só vale depois de salvar.',
    },
    profile: {
      title: 'O seu perfil',
      body: 'Clique no seu nome para trocar a sua senha, ativar a verificação em duas etapas e ver onde a sua conta está conectada.',
    },
    again: {
      title: 'Refaça o tour quando quiser',
      body: 'Este botão abre o tour de novo. E, nos formulários, o ícone de informação ao lado de cada campo explica o que ele faz.',
    },
    finish: {
      title: 'Para ligar o seu primeiro app',
      body: '1. Crie um realm.\n2. Nele, crie um client com o endereço do app.\n3. Crie um usuário para testar.\n4. Coloque o issuer e o client ID no app e faça login.',
    },
  },
}
