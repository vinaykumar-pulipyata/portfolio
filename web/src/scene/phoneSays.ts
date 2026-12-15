// What the start hint (the pill at the bottom of the page) should show beyond its usual instruction: the phone's answer when it
// refuses a fingerprint, and whether some object is brought to the middle of the view (the hint then steps aside). The scene sets
// both; a small shared store with a subscription for React.
let text = ''
let centered = false
const listeners = new Set<() => void>()

export const phoneSays = {
  get: () => text,
  set(next: string) {
    if (next === text) return
    text = next
    listeners.forEach((l) => l())
  },
  getCentered: () => centered,
  setCentered(next: boolean) {
    if (next === centered) return
    centered = next
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
}
