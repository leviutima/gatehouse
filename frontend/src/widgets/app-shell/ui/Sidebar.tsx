import { Link } from '@tanstack/react-router'
import { Boxes, Building2, FileKey, KeyRound, ScrollText, Settings, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { accountPath } from '@/entities/session'
import { SignOutButton } from '@/features/sign-out'
import { LanguageSwitcher } from '@/features/switch-language'
import { BrandMark } from '@/shared/ui'
import { RealmSwitcher } from './RealmSwitcher.tsx'

interface SidebarProps {
  realm: string | undefined
  username: string
  onNavigate(): void
}

const CONSOLE_REALM = 'master'

const realmNav = [
  { to: '/realms/$realm/roles', label: 'shell.nav.roles', icon: KeyRound },
  { to: '/realms/$realm/clients', label: 'shell.nav.clients', icon: Boxes },
  { to: '/realms/$realm/users', label: 'shell.nav.users', icon: Users },
  { to: '/realms/$realm/keys', label: 'shell.nav.keys', icon: FileKey },
  { to: '/realms/$realm/audit', label: 'shell.nav.audit', icon: ScrollText },
  { to: '/realms/$realm/settings', label: 'shell.nav.settings', icon: Settings },
] as const

const itemClass =
  'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors'
const activeClass = 'bg-subtle-hover font-medium text-foreground'
const inactiveClass = 'text-muted-foreground hover:bg-subtle-hover hover:text-foreground'

function NavLabel({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <>
      <Icon className="size-4 shrink-0" strokeWidth={1.75} />
      {children}
    </>
  )
}

export function Sidebar({ realm, username, onNavigate }: SidebarProps) {
  const { t } = useTranslation()
  return (
    <div className="flex h-full flex-col gap-6 px-3 py-4">
      <Link
        to="/realms"
        onClick={onNavigate}
        className="flex items-center gap-2 px-1.5 text-sm font-semibold"
      >
        <BrandMark />
        {t('common.appName')}
      </Link>

      <RealmSwitcher realm={realm} />

      {realm && (
        <nav aria-label={t('shell.nav.realmNav')} className="flex flex-col gap-0.5">
          {realmNav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              params={{ realm }}
              onClick={onNavigate}
              className={itemClass}
              activeProps={{ className: activeClass }}
              inactiveProps={{ className: inactiveClass }}
            >
              <NavLabel icon={item.icon}>{t(item.label)}</NavLabel>
            </Link>
          ))}
        </nav>
      )}

      <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
        <Link
          to="/realms"
          activeOptions={{ exact: true }}
          onClick={onNavigate}
          className={itemClass}
          activeProps={{ className: activeClass }}
          inactiveProps={{ className: inactiveClass }}
        >
          <NavLabel icon={Building2}>{t('shell.nav.allRealms')}</NavLabel>
        </Link>
        <div className="flex items-center gap-1 pl-1">
          <a
            href={accountPath(CONSOLE_REALM)}
            title={t('account.title')}
            className="flex min-w-0 items-center gap-2 rounded-md text-sm hover:underline"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-subtle-hover text-xs font-medium uppercase">
              {username.charAt(0)}
            </span>
            <span className="truncate">{username}</span>
          </a>
          <span className="ml-auto flex shrink-0 items-center">
            <LanguageSwitcher />
            <SignOutButton />
          </span>
        </div>
      </div>
    </div>
  )
}
