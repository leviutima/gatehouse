export const apiErrors = {
  user_anonymized: 'Este usuário foi anonimizado e não pode mais ser alterado.',
  cannot_remove_yourself: 'Você não pode excluir nem anonimizar a sua própria conta. Peça a outro admin.',
  protected_client: 'O próprio Gatehouse usa este client, então ele não pode ser excluído.',
  master_realm_cannot_be_deleted: 'O realm master não pode ser excluído.',
  session_not_found: 'Esta sessão já foi encerrada.',
  active_signing_key_cannot_be_revoked:
    'A chave ativa não pode ser revogada. Rotacione primeiro e depois revogue a antiga.',
  signing_key_not_found: 'Esta chave já não existe no realm.',
  weak_password:
    'A senha não atende à política do realm: ela precisa ter de {{min}} a {{max}} caracteres.',
  invalid_username:
    'O nome de usuário precisa ter de 3 a 64 caracteres e usar apenas letras, dígitos, ".", "_" e "-".',
  username_required: 'Este realm identifica os usuários pelo nome de usuário, então informe um.',
  invalid_role_name:
    'O nome da role precisa ter de 1 a 64 letras, dígitos, pontos, sublinhados, dois-pontos ou hífens, começando com letra ou dígito.',
  user_already_exists: 'Este realm já tem um usuário com este nome de usuário ou e-mail.',
  realm_already_exists: 'Já existe um realm com este nome.',
  client_already_exists: 'Este realm já tem um client com este client ID.',
  role_already_exists: 'Já existe uma role com este nome.',
  mail_not_configured:
    'O Gatehouse não tem um servidor de e-mail configurado, então não consegue enviar o link de verificação.',
  own_email_not_verified:
    'O seu próprio e-mail ainda não foi verificado, e você perderia o acesso a este realm. Marque-o como verificado na sua página de usuário antes.',
  last_realm_admin: 'Esta alteração deixaria o realm sem nenhum admin habilitado.',
  wrong_password: 'A senha atual está errada.',
  email_unchanged: 'Este já é o e-mail confirmado da sua conta.',
  email_link_too_soon: 'Um link foi enviado há menos de um minuto. Espere um pouco e tente de novo.',
  account_locked: 'Muitas tentativas erradas seguidas. Espere alguns minutos e tente de novo.',
  invalid_otp_code: 'O código está errado ou expirou. Digite o que o app mostra agora.',
  otp_setup_expired: 'A ativação demorou demais. Cancele e comece de novo.',
  otp_already_configured: 'A conta já tem um app autenticador.',
  otp_not_configured: 'A conta não tem um app autenticador.',
  otp_required_by_realm: 'A verificação em duas etapas é obrigatória aqui, então não pode ser desativada.',
  realm_status_requires_global_admin:
    'Apenas um admin do realm master pode habilitar ou desabilitar um realm.',
}
