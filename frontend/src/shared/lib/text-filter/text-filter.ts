export function matchesQuery(
  query: string,
  values: readonly (string | null | undefined)[],
): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return values.some((value) => value?.toLowerCase().includes(needle))
}

export function countLabel(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`
}
