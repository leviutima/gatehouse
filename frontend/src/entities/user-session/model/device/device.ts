export interface Device {
  browser: string | null
  os: string | null
  mobile: boolean
}

const browsers: [RegExp, string][] = [
  [/Edg(A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Version\/[\d.]+.*Safari\//, 'Safari'],
]

const systems: [RegExp, string][] = [
  [/iPhone|iPad|iPod/, 'iOS'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/CrOS/, 'ChromeOS'],
  [/Linux/, 'Linux'],
]

function firstMatch(userAgent: string, patterns: [RegExp, string][]): string | null {
  return patterns.find(([pattern]) => pattern.test(userAgent))?.[1] ?? null
}

export function deviceOf(userAgent: string | null): Device {
  if (!userAgent) {
    return { browser: null, os: null, mobile: false }
  }
  const os = firstMatch(userAgent, systems)
  return {
    browser: firstMatch(userAgent, browsers),
    os,
    mobile: os === 'iOS' || os === 'Android' || /Mobile/.test(userAgent),
  }
}
