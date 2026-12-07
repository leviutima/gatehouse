import { describe, expect, it } from 'vitest'
import { formatDuration, minutesToSeconds, secondsToMinutes } from './duration.ts'

describe('formatDuration', () => {
  it.each([
    [300, '5 min'],
    [1_800, '30 min'],
    [36_000, '10 hr'],
    [90, '1 min 30 sec'],
    [90_061, '1 day 1 hr 1 min 1 sec'],
    [172_800, '2 days'],
  ])('writes %i seconds as %s in English', (seconds, text) => {
    expect(formatDuration(seconds, 'en')).toBe(text)
  })

  it.each([
    [300, '5 min'],
    [36_000, '10 h'],
    [90, '1 min 30 s'],
    [90_061, '1 dia 1 h 1 min 1 s'],
    [172_800, '2 dias'],
  ])('writes %i seconds as %s in Brazilian Portuguese', (seconds, text) => {
    expect(formatDuration(seconds, 'pt-BR')).toBe(text)
  })

  it.each([0, -5, Number.NaN])('writes nothing for %d', (seconds) => {
    expect(formatDuration(seconds, 'en')).toBe('')
  })
})

describe('minutes and seconds', () => {
  it.each([
    [1, 60],
    [15, 900],
    [1_440, 86_400],
    [1.5, 90],
  ])('turns %d minutes into %i seconds', (minutes, seconds) => {
    expect(minutesToSeconds(minutes)).toBe(seconds)
    expect(secondsToMinutes(seconds)).toBe(minutes)
  })

  it('rounds minutes that do not land on a whole second', () => {
    expect(minutesToSeconds(1.0001)).toBe(60)
  })
})
