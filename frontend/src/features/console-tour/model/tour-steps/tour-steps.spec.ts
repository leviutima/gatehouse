import { describe, expect, it } from 'vitest'
import { resources } from '@/shared/config'
import { tourSteps } from './tour-steps.ts'
import type { TourStep } from './tour-steps.ts'

const sources = Object.values(
  import.meta.glob<string>(['/src/**/*.tsx'], { query: '?raw', import: 'default', eager: true }),
).join('\n')

const steps: readonly TourStep[] = tourSteps

describe('tourSteps', () => {
  it.each(steps.filter(({ target }) => target).map(({ target }) => target))(
    'finds "%s" marked once in the console',
    (target) => {
      expect(sources.match(new RegExp(`(?:data-tour|tourId)="${target}"`, 'g'))).toHaveLength(1)
    },
  )

  it.each(['pt-BR', 'en'] as const)('has a text for each step and no other in %s', (language) => {
    expect(Object.keys(resources[language].translation.tour.steps)).toEqual(
      steps.map(({ id }) => id),
    )
  })

  it('falls back to the list while the user to show is unknown', () => {
    const status = steps.find(({ id }) => id === 'userStatus')

    expect(status?.path?.({})).toBe('/realms/master/users')
    expect(status?.path?.({ userId: '42' })).toBe('/realms/master/users/42')
  })
})
