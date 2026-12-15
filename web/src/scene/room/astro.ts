// Where the sun and the moon really are, for the visitor's date, time and (roughly) place.
// Low-precision formulas (a degree or so for the sun, a few for the moon), enough for a sky.
// No React, no three.js.

const RAD = Math.PI / 180
const DAY_MS = 86400000
const J1970 = 2440588
const J2000 = 2451545
const OBLIQUITY = RAD * 23.4397

export interface Place {
  /** Degrees north. */
  lat: number
  /** Degrees east. */
  lng: number
}

// An approximate latitude by region: the browser gives a time zone, not a position.
const LAT_BY_ZONE: [RegExp, number][] = [
  [/Kolkata|Calcutta/, 17.4],
  [/^Asia\/(Tokyo|Seoul|Shanghai)/, 35],
  [/^Asia\/(Singapore|Jakarta|Kuala)/, 1.5],
  [/^Asia\/(Dubai|Riyadh|Karachi)/, 25],
  [/^Asia\//, 28],
  [/^Europe\/(Helsinki|Stockholm|Oslo)/, 60],
  [/^Europe\//, 48],
  [/^America\/(Sao_Paulo|Argentina|Santiago|Lima|Bogota)/, -15],
  [/^America\//, 38],
  [/^Australia\/|^Pacific\/Auckland/, -34],
  [/^Africa\/(Johannesburg|Cape)/, -28],
  [/^Africa\//, 8],
]

/** The longitude comes from the clock's offset from UTC (15 degrees per hour); the latitude from the time zone's region. */
export function guessPlace(date: Date): Place {
  let zone = ''
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    zone = ''
  }
  const lat = LAT_BY_ZONE.find(([re]) => re.test(zone))?.[1] ?? 30
  return { lat, lng: -date.getTimezoneOffset() / 4 }
}

const toDays = (date: Date) => date.valueOf() / DAY_MS - 0.5 + J1970 - J2000

const rightAscension = (l: number, b: number) => Math.atan2(Math.sin(l) * Math.cos(OBLIQUITY) - Math.tan(b) * Math.sin(OBLIQUITY), Math.cos(l))
const declination = (l: number, b: number) => Math.asin(Math.sin(b) * Math.cos(OBLIQUITY) + Math.cos(b) * Math.sin(OBLIQUITY) * Math.sin(l))
const azimuth = (h: number, phi: number, dec: number) => Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi))
const altitude = (h: number, phi: number, dec: number) => Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(h))
const siderealTime = (d: number, lw: number) => RAD * (280.16 + 360.9856235 * d) - lw

function sunCoords(d: number) {
  const M = RAD * (357.5291 + 0.98560028 * d)
  const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M))
  const L = M + C + RAD * 102.9372 + Math.PI
  return { dec: declination(L, 0), ra: rightAscension(L, 0) }
}

function moonCoords(d: number) {
  const L = RAD * (218.316 + 13.176396 * d)
  const M = RAD * (134.963 + 13.064993 * d)
  const F = RAD * (93.272 + 13.22935 * d)
  const l = L + RAD * 6.289 * Math.sin(M)
  const b = RAD * 5.128 * Math.sin(F)
  return { ra: rightAscension(l, b), dec: declination(l, b), dist: 385001 - 20905 * Math.cos(M) }
}

export interface Heavens {
  /** Altitude above the horizon (radians) and azimuth from south toward west (radians). */
  sun: { alt: number; az: number }
  moon: { alt: number; az: number }
  /** The angle at the moon between the sun and the earth (0 = full face lit, pi = new). */
  moonPhaseAngle: number
  /** The share of the moon's disc that is lit, 0 to 1. */
  moonFraction: number
  /** 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
  moonPhase: number
}

export function heavens(date: Date, place: Place = guessPlace(date)): Heavens {
  const lw = RAD * -place.lng
  const phi = RAD * place.lat
  const d = toDays(date)
  const s = sunCoords(d)
  const m = moonCoords(d)
  const st = siderealTime(d, lw)
  const sunH = st - s.ra
  const moonH = st - m.ra

  const sdist = 149598000
  const elong = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra))
  const inc = Math.atan2(sdist * Math.sin(elong), m.dist - sdist * Math.cos(elong))
  const angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra))
  return {
    sun: { alt: altitude(sunH, phi, s.dec), az: azimuth(sunH, phi, s.dec) },
    moon: { alt: altitude(moonH, phi, m.dec), az: azimuth(moonH, phi, m.dec) },
    moonPhaseAngle: inc,
    moonFraction: (1 + Math.cos(inc)) / 2,
    moonPhase: 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI,
  }
}

/** Unit vector in the room's frame for a body at this altitude and azimuth. The window looks out toward the south (+x), so west is +z and up is +y. */
export function toRoom(alt: number, az: number): [number, number, number] {
  return [Math.cos(alt) * Math.cos(az), Math.sin(alt), Math.cos(alt) * Math.sin(az)]
}

/**
 * Where a body is drawn in the window. The real position is kept for the sky's colour; for the picture
 * it is composed so that the sun and the moon cross the part of the sky the window shows: altitude is
 * compressed and azimuth squeezed to about 20 degrees either side of the window's middle.
 */
export function composeInWindow(alt: number, az: number, keepUp = false): [number, number] {
  // `keepUp`: the moon is always drawn in the sky, a little above the hills, even when it has really set
  const altD = Math.max(keepUp ? 0.32 : -9, alt >= 0 ? 0.06 + 0.24 * alt : 0.8 * alt)
  const azD = -5 * RAD + 20 * RAD * Math.max(-1, Math.min(1, az / (Math.PI / 2)))
  return [altD, azD]
}
