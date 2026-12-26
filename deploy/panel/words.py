import re
import time

REASONS = {
    'wrong_password': 'senha errada',
    'wrong_code': 'código de verificação errado',
    'unknown_user': 'esse usuário não existe',
    'disabled': 'a conta está desabilitada',
    'locked': 'a conta está bloqueada por tentativas demais',
    'email_unverified': 'o e-mail não foi confirmado',
}
AUDIT = {
    'sign_in': '{actor} entrou',
    'sign_in_failed': '{actor} tentou entrar e não conseguiu',
    'sign_out': '{actor} saiu',
    'password_reset': '{actor} criou uma senha nova pelo e-mail',
    'profile_updated': '{actor} alterou o próprio perfil',
    'email_verified': '{actor} confirmou o e-mail',
    'email_changed': '{actor} trocou o e-mail',
    'email_change_requested': '{actor} pediu para trocar o e-mail',
    'password_changed': '{actor} trocou a própria senha',
    'mfa_enabled': '{actor} ativou a verificação em duas etapas',
    'mfa_disabled': '{actor} desativou a verificação em duas etapas',
    'recovery_codes_renewed': '{actor} gerou novos códigos de recuperação',
    'session_ended': '{actor} desconectou um dos seus aparelhos',
    'other_sessions_ended': '{actor} desconectou os seus outros aparelhos',
    'user_created': '{actor} criou o usuário {user}',
    'user_updated': '{actor} alterou o usuário {user}',
    'user_password_set': '{actor} definiu a senha de {user}',
    'user_unlocked': '{actor} desbloqueou {user}',
    'user_mfa_removed': '{actor} removeu a verificação em duas etapas de {user}',
    'user_anonymized': '{actor} anonimizou um usuário',
    'user_deleted': '{actor} excluiu o usuário {user}',
    'user_role_assigned': '{actor} deu a role {subject} a {user}',
    'user_role_removed': '{actor} tirou a role {subject} de {user}',
    'user_session_ended': '{actor} desconectou um aparelho de {user}',
    'user_sessions_ended': '{actor} desconectou todos os aparelhos de {user}',
    'role_created': '{actor} criou a role {subject}',
    'role_deleted': '{actor} excluiu a role {subject}',
    'client_created': '{actor} criou o client {client}',
    'client_updated': '{actor} alterou o client {client}',
    'client_secret_rotated': '{actor} trocou o secret do client {client}',
    'client_tokens_revoked': '{actor} revogou os tokens do client {client}',
    'client_deleted': '{actor} excluiu o client {client}',
    'realm_created': '{actor} criou o realm {realm}',
    'realm_updated': '{actor} alterou o realm {realm}',
    'realm_deleted': '{actor} excluiu o realm {realm}',
    'signing_key_rotated': '{actor} trocou a chave de assinatura',
    'signing_key_revoked': '{actor} revogou uma chave de assinatura',
}
GOOD_EVENTS = {'sign_in', 'mfa_enabled', 'email_verified'}
CAREFUL_EVENTS = {
    'sign_in_failed', 'mfa_disabled', 'user_mfa_removed', 'user_deleted', 'user_anonymized',
    'role_deleted', 'client_deleted', 'realm_deleted', 'signing_key_revoked',
}

OIDC = r'^/realms/([^/]+)/protocol/openid-connect/'
REQUESTS = [
    (r'GET', OIDC + r'auth$', 'abriu a tela de login ({0})'),
    (r'POST', OIDC + r'token$', 'pediu ou renovou o acesso ({0})'),
    (r'GET|POST', OIDC + r'userinfo$', 'consultou os dados de quem entrou ({0})'),
    (r'GET|POST', OIDC + r'logout$', 'pediu para sair ({0})'),
    (r'POST', OIDC + r'revoke$', 'cancelou um token ({0})'),
    (r'POST', OIDC + r'token/introspect$', 'conferiu se um token vale ({0})'),
    (r'GET', OIDC + r'certs$', 'buscou as chaves públicas ({0})'),
    (r'POST', OIDC + r'auth$', 'enviou usuário e senha ({0})'),
    (r'POST', OIDC + r'auth/otp', 'enviou o código de verificação ({0})'),
    (r'GET|POST', OIDC + r'auth/', 'pediu para recuperar a senha ({0})'),
    (r'GET|POST', OIDC + r'reset-password$', 'abriu a troca de senha por e-mail ({0})'),
    (r'GET|POST', OIDC + r'verify-email$', 'abriu a confirmação de e-mail ({0})'),
    (r'GET', r'^/realms/([^/]+)/\.well-known/', 'leu a configuração do login ({0})'),
    (r'GET', r'^/realms/([^/]+)/account', 'abriu o próprio perfil ({0})'),
    (r'GET', r'^/admin/realms/([^/]+)/audit', 'consultou a auditoria ({0})'),
    (r'GET', r'^/admin/realms/([^/]+)/users/[^/]+', 'abriu um usuário ({0})'),
    (r'GET', r'^/admin/realms/([^/]+)/users$', 'listou os usuários ({0})'),
    (r'GET', r'^/admin/realms/([^/]+)/clients/([^/]+)', 'abriu o client {1} ({0})'),
    (r'GET', r'^/admin/realms/([^/]+)/clients$', 'listou os clients ({0})'),
    (r'GET', r'^/admin/realms/([^/]+)/roles', 'listou as roles ({0})'),
    (r'GET', r'^/admin/realms/([^/]+)/keys', 'consultou as chaves ({0})'),
    (r'GET', r'^/admin/realms/([^/]+)$', 'abriu o realm {0}'),
    (r'GET', r'^/admin/realms$', 'listou os realms'),
    (r'POST|PUT|PATCH|DELETE', r'^/admin/realms/([^/]+)', 'fez uma alteração no realm {0}'),
    (r'POST|PUT|PATCH|DELETE', r'^/realms/([^/]+)/account', 'alterou a própria conta ({0})'),
]
METHODS = {'GET': 'abriu', 'POST': 'enviou', 'PUT': 'alterou', 'PATCH': 'alterou', 'DELETE': 'apagou'}
ASSET = re.compile(r'^/(assets/|config\.js$|favicon|robots\.txt$)|\.(js|css|map|svg|png|jpe?g|webp|ico|woff2?)$')


def audit_text(event):
    actor = event.get('actor_name') or 'Alguém'
    text = AUDIT.get(event['type'], '{actor}: ' + event['type']).format(
        actor=actor,
        user=event.get('user_name') or 'um usuário',
        subject=event.get('subject') or '',
        client=event.get('client_id') or event.get('subject') or '',
        realm=event.get('subject') or event['realm'],
    )
    reasons = [REASONS[detail] for detail in event.get('details') or [] if detail in REASONS]
    if reasons:
        text += ': ' + ', '.join(reasons)
    elif event['type'] == 'sign_in' and 'otp' in (event.get('details') or []):
        text += ' com verificação em duas etapas'
    if 'realm {realm}' not in AUDIT.get(event['type'], ''):
        text += f' (realm {event["realm"]})'
    return text


def audit_level(kind):
    if kind in CAREFUL_EVENTS:
        return 'warn'
    return 'good' if kind in GOOD_EVENTS else 'info'


def is_asset(path):
    return bool(ASSET.search(path))


def request_text(method, path, gatehouse, part=''):
    if gatehouse and part == 'Console':
        return 'voltou do login para o console' if path == '/callback' else 'abriu o console'
    if gatehouse:
        for methods, pattern, text in REQUESTS:
            match = re.search(pattern, path)
            if match and re.fullmatch(methods, method):
                return text.format(*match.groups())
    return f'{METHODS.get(method, method)} {path}'


def outcome(status):
    if status >= 500:
        return 'bad', 'erro no servidor'
    if status in (401, 403):
        return 'warn', 'sem permissão'
    if status == 404:
        return 'warn', 'não encontrado'
    if status == 429:
        return 'warn', 'pedidos demais'
    if status >= 400:
        return 'warn', 'recusado'
    return 'plain', 'ok'


def duration(seconds):
    seconds = max(0, int(seconds))
    if seconds < 60:
        return 'agora'
    if seconds < 3600:
        return f'{seconds // 60} min'
    if seconds < 86400:
        return f'{seconds // 3600} h'
    days = seconds // 86400
    return f'{days} dia' if days == 1 else f'{days} dias'


def ago(moment):
    if not moment:
        return 'nunca'
    text = duration(time.time() - moment)
    return text if text == 'agora' else f'há {text}'


def size(amount):
    if amount >= 1024 ** 3:
        return f'{amount / 1024 ** 3:.1f} GB'.replace('.', ',')
    return f'{amount / 1024 ** 2:.0f} MB'


def plural(amount, one, many):
    return f'{amount} {one if amount == 1 else many}'
