import { Select } from '@leviutima/ds'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useRealmsQuery } from '@/entities/realm'

interface RealmSwitcherProps {
  realm: string | undefined
}

export function RealmSwitcher({ realm }: RealmSwitcherProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data } = useRealmsQuery()
  const names = data?.map(({ name }) => name) ?? []
  const options = realm && !names.includes(realm) ? [realm, ...names] : names

  return (
    <label data-tour="realm-switcher" className="block">
      <span className="mb-1.5 block px-1 text-xs font-medium text-muted-foreground">
        {t('shell.realm')}
      </span>
      <Select
        value={realm ?? ''}
        onChange={(event) =>
          void navigate({
            to: '/realms/$realm/roles',
            params: { realm: event.target.value },
          })
        }
        className="font-medium"
      >
        {!realm && <option value="">{t('shell.chooseRealm')}</option>}
        {options.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </Select>
    </label>
  )
}
