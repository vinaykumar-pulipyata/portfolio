// A headless check of the watch (run with Node, not part of the site): builds it with a stand-in canvas, then verifies the registry,
// that every part returns to its exact assembled transform after exploding, and that no two parts overlap when fully exploded.
import * as THREE from 'three'
import { buildWatch } from './build'
import { applyExploded, stackViolations } from './exploded'
import { updateClock } from './clock'

const noop = () => undefined
const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop: noop }) : noop), set: () => true })
;(globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
;(globalThis as unknown as { window: unknown }).window = globalThis

const env = new THREE.Texture()
const w = buildWatch(env)
const reg = w.registry
const report: string[] = []
const ids = new Set<string>()
for (const c of reg.list) {
  if (ids.has(c.id)) report.push(`DUPLICATE id ${c.id}`)
  ids.add(c.id)
}
report.push(`parts: ${reg.list.length}; by group: ${['bracelet', 'case', 'dial', 'movement'].map((g) => `${g} ${reg.inGroup(g as 'case').length}`).join(', ')}`)

// 1. explode and collapse many times: every part must be back at its exact assembled transform
const snap = reg.list.map((c) => ({ id: c.id, p: c.object.position.clone(), q: c.object.quaternion.clone() }))
for (let i = 0; i < 25; i++) {
  applyExploded(reg, Math.random())
  applyExploded(reg, 1)
}
applyExploded(reg, 0)
let worst = 0
for (const s of snap) {
  const c = reg.get(s.id)!
  worst = Math.max(worst, c.object.position.distanceTo(s.p), c.object.quaternion.angleTo(s.q))
}
report.push(`worst drift after 25 explode/collapse cycles: ${worst.toExponential(2)}`)

// 2. the vertical stack when fully exploded: parts in different layers must be apart in height wherever they share a footprint
applyExploded(reg, 1)
w.root.updateMatrixWorld(true)
const lateral = (id: string) => id === 'case' || id.startsWith('link') || id.startsWith('pin-') || id.startsWith('end-link') || id.startsWith('clasp') || id === 'crown' || id === 'crown-stem'
const bad = stackViolations(reg, lateral)
report.push(`stack violations when exploded: ${bad.length}`)
for (const v of bad.slice(0, 40)) report.push(`  ${v.a} x ${v.b}: overlap ${v.overlap.toFixed(2)} mm`)
// the bracelet and the crown are exploded sideways: their rows must stay apart
const rows = reg.list.filter((c) => c.id.startsWith('link-L'))
let minGap = 1e9
for (let i = 0; i + 1 < rows.length; i++) minGap = Math.min(minGap, rows[i].object.position.distanceTo(rows[i + 1].object.position))
report.push(`exploded centre spacing of neighbouring bracelet rows: ${minGap.toFixed(2)} mm (a row is about 6 mm long)`)

// 3. the clock
updateClock(w, new Date(2026, 11, 7, 10, 10, 30))
report.push(`hands at 10:10:30 -> hour ${(-w.hands.hour.rotation.y * 180 / Math.PI).toFixed(1)} deg, minute ${(-w.hands.minute.rotation.y * 180 / Math.PI).toFixed(1)} deg, second ${(-w.hands.second.rotation.y * 180 / Math.PI).toFixed(1)} deg`)

// 4. the geometry itself: no NaN vertices, and how big it is
let tris = 0
let nan = 0
w.root.traverse((o) => {
  const m = o as THREE.Mesh
  if (!m.isMesh) return
  const pos = m.geometry.attributes.position
  tris += (m.geometry.index ? m.geometry.index.count : pos.count) / 3
  for (let i = 0; i < pos.count * 3; i++) if (!Number.isFinite(pos.array[i])) nan++
})
report.push(`triangles: ${Math.round(tris)}; NaN vertex values: ${nan}`)
applyExploded(reg, 0)
const stand = new THREE.Group()
stand.rotation.x = Math.PI / 2
stand.add(w.root)
stand.updateMatrixWorld(true)
const box = new THREE.Box3().setFromObject(stand)
const sz = box.getSize(new THREE.Vector3())
report.push(`assembled, standing (mm): x ${box.min.x.toFixed(1)}..${box.max.x.toFixed(1)}, y ${box.min.y.toFixed(1)}..${box.max.y.toFixed(1)}, z ${box.min.z.toFixed(1)}..${box.max.z.toFixed(1)}  size ${sz.x.toFixed(0)} x ${sz.y.toFixed(0)} x ${sz.z.toFixed(0)}`)
applyExploded(reg, 1)
stand.updateMatrixWorld(true)
const eb = new THREE.Box3().setFromObject(stand)
report.push(`exploded, standing (mm): x ${eb.min.x.toFixed(1)}..${eb.max.x.toFixed(1)}, y ${eb.min.y.toFixed(1)}..${eb.max.y.toFixed(1)}, z ${eb.min.z.toFixed(1)}..${eb.max.z.toFixed(1)}`)
// 5. leaning the standing watch back about the cushion's axis (25.5 mm behind the dial): where does the bracelet's loop bottom out?
applyExploded(reg, 0)
for (const tilt of [0, 20]) {
  const pivot = new THREE.Group()
  pivot.position.z = 25.5 // the cushion's axis comes to the origin
  pivot.add(stand)
  const tilted = new THREE.Group()
  tilted.rotation.x = -(tilt * Math.PI) / 180
  tilted.add(pivot)
  tilted.updateMatrixWorld(true)
  const b = new THREE.Box3().setFromObject(tilted)
  const bracelet = new THREE.Box3()
  for (const c of reg.inGroup('bracelet')) bracelet.union(new THREE.Box3().setFromObject(c.object))
  report.push(`tilted back ${tilt} deg about the cushion's axis: lowest point of the whole watch ${b.min.y.toFixed(2)} mm; of the bracelet ${bracelet.min.y.toFixed(2)} mm; dial centre is at ${new THREE.Vector3(0, 0, 0).applyMatrix4(w.root.matrixWorld).toArray().map((v) => v.toFixed(2)).join(', ')} (mm, from the axis)`)
}
console.log(report.join('\n'))
