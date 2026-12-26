export const tips = {
  keys: {
    rotate:
      'Cria uma chave nova que passa a assinar na hora. A atual vira passiva: continua validando os tokens que já assinou até expirarem e depois sai do JWKS. Use se suspeitar que a chave vazou ou para antecipar a rotação automática.',
    keyRotationEnabled:
      'Ligada, o realm troca a chave de assinatura sozinho no intervalo abaixo. É o recomendado: limita o estrago se uma chave vazar sem que ninguém perceba.',
    keyRotationDays:
      'De quantos em quantos dias o realm troca a chave sozinho, na próxima vez que assinar um token. Intervalos curtos expõem menos tokens a uma chave vazada; 90 dias é um bom padrão.',
  },
  realm: {
    name: 'Identificador do realm em todas as URLs, inclusive no issuer em que os clients confiam (/realms/<nome>). Escolha algo curto e estável: ele não pode ser alterado, e mudar o issuer quebraria todos os clients.',
    displayName:
      'Nome amigável mostrado às pessoas, por exemplo na página de login e neste console. Pode ser alterado a qualquer momento sem afetar tokens nem URLs.',
    loginIdentifier:
      'O que os usuários digitam para entrar. "E-mail" torna o e-mail o identificador único e dispensa nomes de usuário; "Nome de usuário ou e-mail" é o mais flexível. Não pode mudar depois da criação, então decida antes de adicionar usuários.',
    withAdmin:
      'Cria um usuário com a role admin deste realm, que consegue gerenciá-lo sem acesso ao realm master. Recomendado quando outra equipe é dona do realm.',
    adminUsername:
      'Nome de usuário do primeiro admin. Use de 3 a 64 letras, dígitos, pontos, sublinhados ou hífens.',
    adminEmail:
      'E-mail do primeiro admin. Precisa ser único no realm e também pode servir para entrar, conforme o identificador de login.',
    adminPassword:
      'Senha inicial do primeiro admin, validada pela política de senha do realm (no mínimo 8 caracteres por padrão). Entregue-a por um canal seguro.',
    enabled:
      'Desligado, nenhum usuário deste realm consegue entrar e todo token emitido por ele é rejeitado na hora. Use para suspender um realm temporariamente; só admins do realm master podem alterar.',
    passwordMinLength:
      'Menor senha aceita quando uma senha é definida ou trocada. Senhas longas resistem melhor a tentativas; 12 ou mais é uma boa escolha. Senhas atuais continuam valendo até serem trocadas.',
    bruteForce:
      'Bloqueia a conta temporariamente depois de muitas senhas erradas seguidas. O usuário bloqueado vê a mensagem normal de senha errada, então um atacante não descobre quais contas existem ou estão bloqueadas. Mantenha ligado, a menos que outra camada já limite as tentativas de login.',
    maxLoginFailures:
      'Quantas senhas erradas seguidas bloqueiam a conta. Valores baixos param ataques mais cedo, mas bloqueiam quem digita errado; de 5 a 10 é um equilíbrio comum. Um login bem-sucedido zera a contagem.',
    lockoutDuration:
      'Por quanto tempo a conta fica bloqueada, em minutos. Bloqueios longos atrasam mais o atacante, mas o usuário legítimo espera mais; um admin pode desbloquear antes pela página do usuário.',
    otpRequired:
      'Obriga todo usuário do realm a usar um app autenticador (TOTP), como Google Authenticator, Authy ou 1Password. Mesmo com a senha vazada, ninguém entra sem o celular do usuário. No primeiro login o usuário escaneia um QR code e recebe 10 códigos de recuperação de uso único.',
    emailVerificationRequired:
      'Só deixa entrar quem confirmou o e-mail. Precisa de um servidor SMTP configurado no Gatehouse. Antes de ligar, confira o e-mail dos outros admins do realm: quem não conseguir abrir o link fica sem acesso até alguém marcar o e-mail como verificado na página do usuário.',
    accessTokenLifespan:
      'Por quantos segundos as APIs aceitam um access token. Validades curtas (5 a 15 minutos) limitam o estrago de um token vazado e fazem mudanças de roles valerem antes; enquanto isso, o refresh token mantém o usuário conectado.',
    sessionIdleTimeout:
      'A sessão de login termina depois desses segundos sem atividade, e seus refresh tokens param de funcionar. Mais curto é mais seguro em dispositivos compartilhados; não pode passar da duração máxima da sessão.',
    sessionMaxLifespan:
      'O máximo que uma sessão de login dura, ativa ou não, em segundos. Depois disso o usuário precisa entrar de novo, o que limita por quanto tempo uma sessão roubada continua útil.',
  },
  client: {
    clientId:
      'O identificador que a aplicação envia como client_id em toda requisição OAuth. Não é segredo. Use um nome curto e estável, como billing-api; ele não pode ser alterado depois.',
    name: 'Nome legível deste client, mostrado neste console. Não vai nas requisições OAuth e pode ser alterado a qualquer momento.',
    type: 'Clients confidenciais rodam em um servidor e se autenticam com um client secret. Clients públicos (SPAs, apps mobile e desktop) não conseguem guardar segredo, então não têm um e precisam usar PKCE. O tipo não pode mudar depois da criação.',
    grants: {
      AUTHORIZATION_CODE:
        'O usuário entra na página de login do Gatehouse e o client troca o código recebido por tokens. É o padrão para qualquer app com usuários; exige ao menos uma redirect URI, e clients públicos precisam enviar PKCE.',
      REFRESH_TOKEN:
        'Permite ao client obter novos access tokens sem pedir um novo login, até a sessão terminar. Ligue junto com authorization code para manter os access tokens curtos.',
      CLIENT_CREDENTIALS:
        'O client obtém tokens em nome próprio, sem usuário, usando o client secret. Apenas para chamadas entre serviços; exige um client confidencial.',
    },
    redirectUris:
      'URLs para onde o Gatehouse pode devolver o usuário com o código de autorização, uma por linha. Use URLs completas com HTTPS e evite entradas amplas: uma redirect URI frouxa permite que um atacante receba códigos.',
    postLogoutRedirectUris:
      'Para onde o Gatehouse pode mandar o usuário depois do logout (post_logout_redirect_uri), uma por linha. URLs fora desta lista são recusadas, o que impede redirecionamentos abertos.',
    webOrigins:
      'Origens do navegador (esquema, host e porta, sem caminho) que podem chamar endpoints do Gatehouse, como token e userinfo, via CORS. Uma por linha. Necessário para SPAs; deixe vazio em clients que rodam no servidor.',
    requireDpop:
      'O DPoP vincula os tokens a uma chave que só o client tem, então um token roubado é inútil sem ela. Ligado, o Gatehouse recusa requisições de token sem uma prova DPoP válida; ligue apenas se o client já envia provas DPoP (RFC 9449).',
    nativeLogin:
      'Para apps de celular feitos por você. O app pede a senha e o código na própria tela e envia direto ao Gatehouse, que mantém o bloqueio, a verificação em duas etapas e a auditoria. Nunca ligue em um app feito por outra pessoa.',
    enabled:
      'Um client desabilitado não obtém tokens novos nem renova os existentes. Use para cortar o acesso de uma aplicação rapidamente sem perder a configuração dela.',
    secret:
      'Gera um novo client secret e invalida o antigo na hora, junto com todos os tokens emitidos para este client. Troque quando o secret pode ter vazado ou quando alguém que o conhecia sai da equipe; atualize o serviço logo em seguida, pois o novo secret aparece uma única vez.',
    revoke:
      'Invalida todos os access tokens e refresh tokens emitidos para este client até agora, obrigando usuários a entrar de novo e serviços a pedir novos tokens. Use depois de um possível vazamento; o client secret continua o mesmo.',
    roles:
      'Roles que só fazem sentido para esta aplicação, como billing:read. Aparecem na claim resource_access, sob este client ID; atribua-as na página de cada usuário.',
  },
  role: {
    name: 'O valor que aparece nos tokens e que seus serviços verificam. Use até 64 letras, dígitos, pontos, sublinhados, dois-pontos ou hífens, como orders:write. Escolha um nome estável: seus serviços dependem dele.',
    description:
      'Nota opcional explicando o que a role concede, para outros admins. Não aparece nos tokens.',
  },
  user: {
    username:
      'O nome com que o usuário entra. Use de 3 a 64 letras, dígitos, pontos, sublinhados ou hífens; precisa ser único no realm.',
    email:
      'Precisa ser único no realm. Conforme a configuração do realm, o usuário também pode entrar com ele.',
    password:
      'Senha inicial, validada pela política de senha do realm. Entregue-a por um canal seguro; você pode definir outra depois na página do usuário.',
    enabled:
      'Desligado, o usuário não consegue entrar, e suas sessões e refresh tokens param de funcionar na hora. Use para suspender o acesso sem perder as roles da conta.',
    emailVerified:
      'Registra que o usuário provou ser dono deste e-mail. Ligue apenas se você confirmou o endereço; as aplicações podem confiar nisso pela claim email_verified.',
    setPassword:
      'Substitui a senha do usuário na hora; a política de senha do realm se aplica. Avise o usuário por um canal seguro.',
    realmRoles:
      'Realm roles valem em todos os clients do realm e aparecem na claim realm_access. Mudanças chegam só em tokens novos; tokens já emitidos mantêm as roles até expirarem. A role admin dá controle total deste realm.',
    clientRoles:
      'Roles definidas por um client, visíveis apenas nos tokens desse client (resource_access). Escolha o client e depois atribua as roles dele.',
    anonymize:
      'Use para atender um pedido de exclusão da LGPD quando aplicações ainda guardam o ID (sub) do usuário: o ID continua existindo, mas não identifica mais ninguém.',
    delete:
      'Use para atender um pedido de exclusão da LGPD quando nada mais precisa do ID do usuário. Para só suspender o acesso, desabilite em vez de excluir.',
    endAllSessions:
      'Desconecta o usuário de todos os dispositivos: os access e refresh tokens param na hora, e ele precisa entrar de novo. Use se suspeitar que a conta foi comprometida, junto com a troca de senha.',
    resetOtp:
      'Apaga o app autenticador e os códigos de recuperação do usuário. Use quando ele perder o celular. Se o realm exige MFA, ele configura um novo app no próximo login; senão, volta a entrar só com a senha. Confirme a identidade do usuário antes.',
    unlock:
      'Encerra o bloqueio agora e zera a contagem de falhas, então o usuário pode entrar de imediato. Confirme antes que as tentativas vieram do próprio usuário, e não de um atacante.',
  },
}
