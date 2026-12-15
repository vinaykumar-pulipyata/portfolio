// Sets the watch to a time: the three hands, and the calendar discs behind the window. Pure setting of rotations (no state of its own),
// so it can be called every frame by the desk watch.
import { TAU } from './parts'
import type { Watch } from './build'

const BEATS = 6 // the 4R36 beats six times a second (21,600 vibrations per hour), so its seconds hand moves in six steps a second

/** Turn the hands to `date`. With `stepped`, the seconds hand moves in beats like a mechanical watch; otherwise it sweeps. */
export function updateClock(w: Watch, date: Date, stepped = true) {
  const s = date.getSeconds() + (stepped ? Math.floor((date.getMilliseconds() / 1000) * BEATS) / BEATS : date.getMilliseconds() / 1000)
  const m = date.getMinutes()
  const h = date.getHours()
  w.hands.second.rotation.y = -(s / 60) * TAU
  w.hands.minute.rotation.y = -((m + s / 60) / 60) * TAU
  w.hands.hour.rotation.y = -(((h % 12) + m / 60 + s / 3600) / 12) * TAU
  // the calendar changes only when the day does
  const key = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
  if (w.root.userData.dayKey !== key) {
    w.root.userData.dayKey = key
    w.calendar.paintWindow(date)
    // an item at angle a on a disc turns to the window at 3 o'clock by rotating the disc by a about the vertical axis
    w.calendar.day.rotation.y = ((date.getDay() * 2) / 14) * TAU - Math.PI / 2
    w.calendar.date.rotation.y = ((date.getDate() - 1) / 31) * TAU - Math.PI / 2
  }
}
