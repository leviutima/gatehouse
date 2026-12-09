export const ADMIN_REALM = 'master'

export function isAdminRealm(name: string): boolean {
  return name === ADMIN_REALM
}

export function realmMonogram(realm: { name: string; displayName: string }): string {
  const source = realm.displayName.trim() || realm.name.trim()
  const first = Array.from(source)[0]
  return first ? first.toLocaleUpperCase() : '?'
}
