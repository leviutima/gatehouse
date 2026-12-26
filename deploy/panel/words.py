import re
import time

FAILURES = {
    'wrong_password': 'errou a senha',
    'wrong_code': 'errou o código de verificação',
    'unknown_user': 'usuário não existe',
    'disabled': 'conta desabilitada',
    'locked': 'conta bloqueada',
    'email_unverified': 'e-mail não confirmado',
}
AUDIT = {
    'sign_in': 'entrou',
    'sign_out': 'saiu',
    'password_reset': 'criou uma senha nova pelo e-mail',
    'profile_updated': 'alterou o próprio perfil',
    'email_verified': 'confirmou o e-mail',
    'email_changed': 'trocou o e-mail',
    'email_change_requested': 'pediu para trocar o e-mail',
    'password_changed': 'trocou a própria senha',
    'mfa_enabled': 'ativou a verificação em duas etapas',
    'mfa_disabled': 'desativou a verificação em duas etapas',
    'recovery_codes_renewed': 'gerou novos códigos de recuperação',
    'session_ended': 'desconectou um dos seus aparelhos',
    'other_sessions_ended': 'desconectou os seus outros aparelhos',
    'user_created': 'criou o usuário {user}',
    'user_updated': 'alterou o usuário {user}',
    'user_password_set': 'definiu a senha de {user}',
    'user_unlocked': 'desbloqueou {user}',
    'user_mfa_removed': 'removeu a verificação em duas etapas de {user}',
    'user_anonymized': 'anonimizou um usuário',
    'user_deleted': 'excluiu o usuário {user}',
    'user_role_assigned': 'deu a role {subject} a {user}',
    'user_role_removed': 'tirou a role {subject} de {user}',
    'user_session_ended': 'desconectou um aparelho de {user}',
    'user_sessions_ended': 'desconectou todos os aparelhos de {user}',
    'role_created': 'criou a role {subject}',
    'role_deleted': 'excluiu a role {subject}',
    'client_created': 'criou o client {subject}',
    'client_updated': 'alterou o client {subject}',
    'client_secret_rotated': 'trocou o secret do client {subject}',
    'client_tokens_revoked': 'revogou os tokens do client {subject}',
    'client_deleted': 'excluiu o client {subject}',
    'realm_created': 'criou o realm {subject}',
    'realm_updated': 'alterou o realm {subject}',
    'realm_deleted': 'excluiu o realm {subject}',
    'signing_key_rotated': 'trocou a chave de assinatura',
    'signing_key_revoked': 'revogou uma chave de assinatura',
}
GOOD_EVENTS = {'sign_in', 'mfa_enabled', 'email_verified'}
CAREFUL_EVENTS = {
    'mfa_disabled', 'user_mfa_removed', 'user_deleted', 'user_anonymized',
    'role_deleted', 'client_deleted', 'realm_deleted', 'signing_key_revoked',
}
ASSET = re.compile(r'^/(assets/|config\.js$|favicon|robots\.txt$)|\.(js|css|map|svg|png|jpe?g|webp|ico|woff2?)$')
WEEKDAYS = ('seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom')


def audit_text(event):
    kind = event['type']
    text = AUDIT.get(kind, kind).format(
        user=event.get('user_name') or 'um usuário',
        subject=event.get('subject') or (event['realm'] if kind.startswith('realm_') else ''),
    )
    if kind == 'sign_in' and 'otp' in (event.get('details') or []):
        text += ' com verificação em duas etapas'
    return text


def audit_level(kind):
    if kind in CAREFUL_EVENTS:
        return 'warn'
    return 'good' if kind in GOOD_EVENTS else 'text'


def failure_text(reasons):
    parts = []
    for reason, amount in reasons.items():
        text = FAILURES.get(reason, reason)
        parts.append(f'{text} {amount}×' if amount > 1 and reason != 'locked' else text)
    return ', '.join(parts) or 'não conseguiu entrar'


def device(agent):
    agent = agent or ''
    browser = next((name for mark, name in (
        ('Edg/', 'Edge'), ('OPR/', 'Opera'), ('Firefox/', 'Firefox'), ('Chrome/', 'Chrome'), ('Safari/', 'Safari'),
    ) if mark in agent), '')
    system = next((name for mark, name in (
        ('Windows', 'Windows'), ('Android', 'Android'), ('iPhone', 'iPhone'), ('iPad', 'iPad'), ('Mac OS', 'Mac'), ('Linux', 'Linux'),
    ) if mark in agent), '')
    return ' no '.join(part for part in (browser, system) if part) or 'aparelho desconhecido'


def is_asset(path):
    return bool(ASSET.search(path))


def number(value, digits=0):
    return f'{value:,.{digits}f}'.translate(str.maketrans(',.', '.,'))


def milliseconds(value):
    if value >= 1000:
        return f'{number(value / 1000, 1)} s'
    return f'{number(value, 1 if value < 10 else 0)} ms'


def duration(seconds):
    seconds = max(0, int(seconds))
    if seconds < 60:
        return f'{seconds} s'
    if seconds < 3600:
        return f'{seconds // 60} min'
    if seconds < 86400:
        return f'{seconds // 3600} h {seconds % 3600 // 60:02} min'
    return f'{seconds // 86400} d {seconds % 86400 // 3600} h'


def ago(moment):
    return f'há {duration(time.time() - moment)}' if moment else 'nunca'


def size(amount):
    for unit, step in (('GB', 1024 ** 3), ('MB', 1024 ** 2), ('kB', 1024)):
        if amount >= step:
            value = amount / step
            return f'{number(value, 1 if value < 10 else 0)} {unit}'
    return f'{int(amount)} B'


def plural(amount, one, many):
    return f'{number(amount)} {one if amount == 1 else many}'


def day(at):
    moment, today = time.localtime(at), time.localtime()
    distance = time.mktime(today[:3] + (12, 0, 0, 0, 0, -1)) - time.mktime(moment[:3] + (12, 0, 0, 0, 0, -1))
    names = {0: 'hoje', 1: 'ontem'}
    return names.get(round(distance / 86400), f'{WEEKDAYS[moment.tm_wday]} {time.strftime("%d/%m", moment)}')
