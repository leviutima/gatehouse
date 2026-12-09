export const keys = {
  page: {
    title: 'Chaves de assinatura',
    description:
      'A chave ativa assina os tokens do realm. Ao rotacionar, uma chave nova passa a assinar, e a antiga continua validando os tokens que já emitiu até eles expirarem; depois sai do JWKS sozinha.',
  },
  table: {
    loading: 'Carregando as chaves…',
    loadFailed: 'Não foi possível carregar as chaves.',
    kid: 'Key ID (kid)',
    status: 'Status',
    createdAt: 'Criada',
    retireAt: 'Sai do JWKS',
    actions: 'Ações',
    active: 'Ativa',
    passive: 'Passiva',
    signing: 'Assinando',
  },
  rotate: 'Rotacionar agora',
  rotateFailed: 'Não foi possível rotacionar a chave.',
  revoke: 'Revogar',
  revokeQuestion:
    'Revogar esta chave? Os tokens que ela assinou param de funcionar na hora.',
  revokeFailed: 'Não foi possível revogar a chave.',
}
