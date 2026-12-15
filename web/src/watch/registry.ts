// The component registry: every part of the watch as an independently accessible object, with the transforms it was built at
// (assembled) and the ones it explodes to. The registry is built from the model itself (build.ts), and the exploded view (exploded.ts) moves
// parts only from these stored transforms, so every part is always returned to its exact assembled place.
import * as THREE from 'three'

export type GroupId = 'bracelet' | 'case' | 'dial' | 'movement'

export interface WatchComponent {
  id: string
  name: string
  group: GroupId
  /** The object in the scene (a mesh or a group). Its own origin is the part's frame. */
  object: THREE.Object3D
  // transforms, in the watch's own coordinate system (millimetres, Y up out of the dial, 12 o'clock toward -Z)
  originalPosition: THREE.Vector3
  originalRotation: THREE.Euler
  originalScale: THREE.Vector3
  explodedPosition: THREE.Vector3
  explodedRotation: THREE.Euler
  /** True when something else (the clock) turns this part, so the exploded view never touches its rotation. */
  driven: boolean
}

export class ComponentRegistry {
  readonly list: WatchComponent[] = []
  private byIdMap = new Map<string, WatchComponent>()

  add(c: WatchComponent) {
    this.list.push(c)
    this.byIdMap.set(c.id, c)
  }

  get(id: string): WatchComponent | undefined {
    return this.byIdMap.get(id)
  }

  inGroup(g: GroupId) {
    return this.list.filter((c) => c.group === g)
  }
}
