// The exploded view. Each part has an assembled transform and an exploded one (both fixed when the watch is built); `progress` runs
// from 0 (assembled) to 1 (fully apart) and every part is set to the mix of the two, from scratch each time, so nothing ever
// accumulates and a part always returns to its exact assembled place. Parts that something else turns (the hands, the gears) keep
// their own rotation.
import * as THREE from 'three'
import type { ComponentRegistry } from './registry'

export const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

const qa = new THREE.Quaternion()
const qb = new THREE.Quaternion()

/** Set every part for an exploded `progress` (0 to 1). Pass the eased value if you want the cinematic curve. */
export function applyExploded(reg: ComponentRegistry, progress: number) {
  const t = Math.min(1, Math.max(0, progress))
  for (const c of reg.list) {
    c.object.position.lerpVectors(c.originalPosition, c.explodedPosition, t)
    if (!c.driven) {
      qa.setFromEuler(c.originalRotation)
      qb.setFromEuler(c.explodedRotation)
      c.object.quaternion.copy(qa).slerp(qb, t)
    }
    c.object.scale.copy(c.originalScale)
  }
}

/**
 * The stack check. Parts that explode straight up or down (everything except the case, the bracelet and the crown) form a vertical
 * stack. Two of them in different layers that share the same footprint must be apart in height when fully exploded; otherwise one
 * would pass through the other. Parts in the same layer move together and are meant to touch (meshing gears, a jewel in its bridge).
 * Call after `applyExploded(reg, 1)`. Returns the offending pairs with how far they overlap in height (mm).
 */
export function stackViolations(reg: ComponentRegistry, skip: (id: string) => boolean, minGap = 0.2): { a: string; b: string; overlap: number }[] {
  const items = reg.list
    .filter((c) => !skip(c.id))
    .map((c) => ({ c, box: new THREE.Box3().setFromObject(c.object), layer: Math.round((c.explodedPosition.y - c.originalPosition.y) * 100) }))
  const out: { a: string; b: string; overlap: number }[] = []
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const A = items[i]
      const B = items[j]
      if (A.layer === B.layer) continue
      const footprint = A.box.min.x < B.box.max.x - 0.05 && A.box.max.x > B.box.min.x + 0.05 && A.box.min.z < B.box.max.z - 0.05 && A.box.max.z > B.box.min.z + 0.05
      if (!footprint) continue
      const overlap = Math.min(A.box.max.y, B.box.max.y) - Math.max(A.box.min.y, B.box.min.y)
      if (overlap > -minGap) out.push({ a: A.c.id, b: B.c.id, overlap })
    }
  }
  return out
}
