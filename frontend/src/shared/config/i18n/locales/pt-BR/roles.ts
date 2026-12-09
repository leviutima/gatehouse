export const roles = {
  realmPage: {
    title: 'Realm roles',
    description:
      'Roles que valem para o realm inteiro. Elas vão na claim <code>realm_access</code> de todo token de usuário.',
  },
  table: {
    loading: 'Carregando roles…',
    loadFailed: 'Não foi possível carregar as roles.',
    empty: 'Nenhuma role ainda.',
    name: 'Nome',
    description: 'Descrição',
    actions: 'Ações',
    delete: 'Excluir',
    deleteQuestion: 'Excluir {{role}}?',
    deleteFailed: 'Não foi possível excluir.',
  },
  create: {
    name: 'Nome',
    description: 'Descrição',
    submit: 'Criar role',
    existsInRealm: 'Este realm já tem uma role com este nome.',
    existsInClient: 'Este client já tem uma role com este nome.',
    failed: 'Não foi possível criar a role.',
  },
}
