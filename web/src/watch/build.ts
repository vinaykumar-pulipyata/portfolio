// Builds the Seiko 5 Sports SRPJ45K1 (as photographed) and its movement from primitives, and registers every part.
//
// Coordinates: millimetres; Y is up out of the dial; 12 o'clock is toward -Z; 3 o'clock is +X; the crown is at 4 o'clock.
// Every part is a direct child of `root` and keeps its assembled transform in the registry, so any mode can put it back exactly.
// The movement is an illustrative model (see spec.ts), not Seiko's drawings.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { bar, bridge, cyl, disc, flat, gear, hand, merge, spiral, TAU } from './parts'
import { ComponentRegistry, type GroupId } from './registry'
import { makeMaterialLibrary, type MaterialKey } from './materials'
import { LAYERS, type Kind } from './spec'
import { bezelTexture, dialTexture, makeWindow, ringTexture } from './textures'

const V = THREE.Vector3
const rbox = (w: number, h: number, d: number, r = 0.3) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
const DAY_ITEMS = ['SUN', '日', 'MON', '月', 'TUE', '火', 'WED', '水', 'THU', '木', 'FRI', '金', 'SAT', '土']
const CROWN_ANGLE = -Math.PI / 6 // the crown at 4 o'clock: +X turned toward +Z by 30 degrees

export interface Watch {
  root: THREE.Group
  registry: ComponentRegistry
  hands: { hour: THREE.Object3D; minute: THREE.Object3D; second: THREE.Object3D }
  calendar: { day: THREE.Object3D; date: THREE.Object3D; paintWindow: (d: Date) => void }
  dispose: () => void
}

export function buildWatch(env: THREE.Texture): Watch {
  const lib = makeMaterialLibrary(env)
  const root = new THREE.Group()
  root.name = 'SeikoSRPJ45K1'
  const registry = new ComponentRegistry()
  const disposables: { dispose: () => void }[] = []
  const track = <T extends { dispose: () => void }>(x: T): T => (disposables.push(x), x)
  const mat = (k: MaterialKey) => track(lib[k]())
  const mesh = (g: THREE.BufferGeometry, k: MaterialKey | THREE.Material) => new THREE.Mesh(track(g), typeof k === 'string' ? mat(k) : track(k))

  interface AddArgs {
    id: string
    name: string
    kind: Kind
    group: GroupId
    object: THREE.Object3D
    driven?: boolean
    explode?: THREE.Vector3
  }
  const add = (a: AddArgs) => {
    const o = a.object
    o.name = a.name
    root.add(o)
    const layer = LAYERS[a.kind]
    const delta = a.explode ?? (layer ? new V(0, layer.to - layer.y, 0) : new V())
    registry.add({
      id: a.id, name: a.name, group: a.group, object: o,
      originalPosition: o.position.clone(), originalRotation: o.rotation.clone(), originalScale: o.scale.clone(),
      explodedPosition: o.position.clone().add(delta), explodedRotation: o.rotation.clone(),
      driven: a.driven ?? false,
    })
  }
  const single = (g: THREE.BufferGeometry, k: MaterialKey | THREE.Material, y = 0) => {
    const m = mesh(g, k)
    m.position.y = y
    return m
  }

  // ===================================================================== THE CASE
  {
    const prof = [[18.4, -5.0], [20.0, -5.0], [21.0, -3.8], [21.0, 1.8], [20.4, 3.0], [18.4, 3.0], [18.4, -5.0]].map(([r, y]) => new THREE.Vector2(r, y))
    const parts: THREE.BufferGeometry[] = [new THREE.LatheGeometry(prof, 120)]
    const lug = [[15.5, 3.0], [21.5, 2.4], [23.8, 0.2], [24.0, -2.2], [22.6, -4.6], [16.5, -5.0]]
    for (const sz of [1, -1]) {
      for (const sx of [1, -1]) {
        const s = new THREE.Shape()
        lug.forEach(([z, y], i) => (i ? s.lineTo(sz * z, y) : s.moveTo(sz * z, y)))
        const g = new THREE.ExtrudeGeometry(s, { depth: 3.4, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 2 })
        g.rotateY(-Math.PI / 2) // the outline's x becomes +z, and the extrusion runs toward -x
        g.translate(sx > 0 ? 11 + 3.4 : -11, 0, 0)
        parts.push(g)
      }
    }
    const guard = rbox(6.4, 8.8, 10.2, 1.1)
    guard.rotateY(CROWN_ANGLE)
    guard.translate(19.6 * Math.cos(CROWN_ANGLE), -0.8, -19.6 * Math.sin(CROWN_ANGLE))
    parts.push(guard)
    add({ id: 'case', name: 'Main case', kind: 'case', group: 'case', object: single(merge(parts), 'brushed') })
  }
  {
    // the bezel: a ring with coin-edge serrations
    const s = new THREE.Shape()
    const N = 90
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU
      const p = TAU / N
      const pts: [number, number][] = [[20.35, 0], [20.35, 0.2], [20.95, 0.35], [20.95, 0.65], [20.35, 0.8]]
      pts.forEach(([r, f], j) => {
        const x = Math.cos(a + f * p) * r
        const y = Math.sin(a + f * p) * r
        if (i === 0 && j === 0) s.moveTo(x, y)
        else s.lineTo(x, y)
      })
    }
    const hole = new THREE.Path()
    hole.absarc(0, 0, 17.5, 0, TAU, true)
    s.holes.push(hole)
    const g = new THREE.ExtrudeGeometry(s, { depth: 3.2, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    g.translate(0, 3.0, 0)
    add({ id: 'bezel', name: 'Bezel', kind: 'bezel', group: 'case', object: single(g, 'brushed') })
  }
  {
    const g = new THREE.RingGeometry(17.6, 20.0, 160)
    g.rotateX(-Math.PI / 2)
    const m = new THREE.MeshStandardMaterial({ map: bezelTexture(), metalness: 0.2, roughness: 0.35, envMap: env, envMapIntensity: 0.9, side: THREE.DoubleSide })
    track(m.map as THREE.Texture)
    add({ id: 'bezel-insert', name: 'Bezel insert', kind: 'bezel-insert', group: 'case', object: single(g, m, 6.22) })
  }
  {
    const prof = [[0, 3.75], [7, 3.72], [13, 3.4], [16.5, 2.8], [17.5, 2.3], [17.6, 2.0], [17.2, 2.0], [16.2, 2.5], [12.5, 3.05], [6.8, 3.38], [0, 3.4]].map(([r, y]) => new THREE.Vector2(r, y))
    add({ id: 'crystal', name: 'Crystal', kind: 'crystal', group: 'case', object: single(new THREE.LatheGeometry(prof, 120), 'glass') })
  }
  {
    // the crown at 4 o'clock: a knurled knob on a stem, both turned to face outward
    const crown = new THREE.Group()
    const s = new THREE.Shape()
    const T = 28
    for (let i = 0; i < T; i++) {
      const a = (i / T) * TAU
      const p = TAU / T
      ;([[2.75, 0], [3.15, 0.3], [3.15, 0.7], [2.75, 1]] as [number, number][]).forEach(([r, f], j) => {
        const x = Math.cos(a + f * p) * r
        const y = Math.sin(a + f * p) * r
        if (i === 0 && j === 0) s.moveTo(x, y)
        else s.lineTo(x, y)
      })
    }
    const kg = new THREE.ExtrudeGeometry(s, { depth: 3.6, bevelEnabled: false })
    kg.rotateY(Math.PI / 2) // the extrusion now runs along +x
    const cap = cyl(2.6, 0.5, 0, 0, 0, 40)
    cap.rotateZ(Math.PI / 2)
    cap.translate(3.8, 0, 0)
    crown.add(mesh(merge([kg, cap]), 'polished'))
    crown.position.set(20.6 * Math.cos(CROWN_ANGLE), -0.8, -20.6 * Math.sin(CROWN_ANGLE))
    crown.rotation.y = CROWN_ANGLE
    add({ id: 'crown', name: 'Crown', kind: 'crown', group: 'case', object: crown, explode: new V(Math.cos(CROWN_ANGLE), 0, -Math.sin(CROWN_ANGLE)).multiplyScalar(26) })

    const stem = new THREE.Group()
    const sg = new THREE.CylinderGeometry(0.6, 0.6, 9, 16)
    sg.rotateZ(Math.PI / 2)
    stem.add(mesh(sg, 'brushed'))
    stem.position.set(17.4 * Math.cos(CROWN_ANGLE), -0.8, -17.4 * Math.sin(CROWN_ANGLE))
    stem.rotation.y = CROWN_ANGLE
    add({ id: 'crown-stem', name: 'Crown stem', kind: 'crown-stem', group: 'case', object: stem, explode: new V(Math.cos(CROWN_ANGLE), 0, -Math.sin(CROWN_ANGLE)).multiplyScalar(12) })
  }
  {
    const prof = [[0, -6.5], [19.0, -6.5], [19.4, -5.9], [18.7, -5.3], [0, -5.3]].map(([r, y]) => new THREE.Vector2(r, y))
    const lathe = new THREE.LatheGeometry(prof, 120)
    const ring = new THREE.TorusGeometry(15, 0.15, 6, 120)
    ring.rotateX(Math.PI / 2)
    ring.translate(0, -6.5, 0)
    add({ id: 'caseback', name: 'Caseback', kind: 'caseback', group: 'case', object: single(merge([lathe, ring]), 'brushed') })
    const seal = new THREE.TorusGeometry(18.2, 0.45, 10, 120)
    seal.rotateX(Math.PI / 2)
    add({ id: 'caseback-seal', name: 'Caseback seal', kind: 'caseback-seal', group: 'case', object: single(seal, 'rubber', -5.2) })
  }

  // ===================================================================== THE DIAL ASSEMBLY
  const dialY = 0.5
  {
    const g = new THREE.CircleGeometry(17.2, 160)
    g.rotateX(-Math.PI / 2)
    const m = new THREE.MeshPhysicalMaterial({ map: dialTexture(), roughness: 0.45, metalness: 0.1, transparent: true, opacity: 0.9, envMap: env, envMapIntensity: 0.8, side: THREE.DoubleSide, clearcoat: 0.6 })
    track(m.map as THREE.Texture)
    add({ id: 'dial', name: 'Translucent teal dial', kind: 'dial', group: 'dial', object: single(g, m, dialY) })
  }
  {
    const geos: THREE.BufferGeometry[] = []
    for (let i = 0; i < 60; i++) {
      const five = i % 5 === 0
      const g = new THREE.BoxGeometry(five ? 0.55 : 0.28, 0.08, five ? 1.9 : 1.1)
      g.translate(0, 0, -16.1)
      g.rotateY(-(i / 60) * TAU)
      geos.push(g)
    }
    add({ id: 'minute-track', name: 'Minute track', kind: 'minute-track', group: 'dial', object: single(merge(geos), 'lume', 0.75) })
  }
  {
    // twelve hour markers (none at 3 o'clock: that is the window): lume in a polished frame
    const g = new THREE.Group()
    for (let h = 1; h <= 12; h++) {
      if (h === 3) continue
      const a = (h / 12) * TAU
      const at = new V(Math.sin(a) * 13.4, 0, -Math.cos(a) * 13.4)
      const m = new THREE.Group()
      m.position.copy(at)
      if (h === 12) {
        const s = new THREE.Shape()
        s.moveTo(-1.9, 0.9)
        s.lineTo(1.9, 0.9)
        s.lineTo(0, -2.5)
        s.closePath()
        const tri = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false })
        tri.rotateX(-Math.PI / 2)
        tri.translate(0, 0, 0)
        const inner = tri.clone()
        inner.scale(0.72, 1.1, 0.72)
        inner.translate(0, 0.05, 0.22)
        m.add(mesh(tri, 'polished'), mesh(inner, 'lume'))
      } else if (h === 6 || h === 9) {
        const frame = new THREE.CapsuleGeometry(1.25, 3.4, 4, 20)
        frame.rotateX(Math.PI / 2)
        frame.scale(1, 0.32, 1)
        const lume = frame.clone()
        lume.scale(0.82, 1.15, 0.82)
        if (h === 9) {
          frame.rotateY(Math.PI / 2)
          lume.rotateY(Math.PI / 2)
        }
        m.add(mesh(frame, 'polished'), mesh(lume, 'lume'))
      } else {
        const frame = new THREE.CylinderGeometry(1.35, 1.35, 0.5, 32)
        const lume = new THREE.CylinderGeometry(1.1, 1.1, 0.6, 32)
        m.add(mesh(frame, 'polished'), mesh(lume, 'lume'))
      }
      g.add(m)
    }
    g.position.y = 0.95
    add({ id: 'hour-indices', name: 'Hour indices', kind: 'hour-indices', group: 'dial', object: g })
  }
  const win = makeWindow()
  track(win.texture)
  win.paint(new Date())
  {
    const g = new THREE.PlaneGeometry(6.8, 3.4)
    g.rotateX(-Math.PI / 2)
    const m = new THREE.MeshBasicMaterial({ map: win.texture, side: THREE.DoubleSide })
    const o = single(g, m, 0.7)
    o.position.x = 12.2
    add({ id: 'day-window', name: 'Day-date window', kind: 'day-window', group: 'dial', object: o })
  }
  const discs: Record<'day' | 'date', THREE.Object3D> = { day: new THREE.Group(), date: new THREE.Group() }
  for (const k of ['day', 'date'] as const) {
    const g = new THREE.Group()
    const r = k === 'day' ? 15.6 : 14.4
    const items = k === 'day' ? DAY_ITEMS : Array.from({ length: 31 }, (_, i) => String(i + 1))
    const base = new THREE.MeshStandardMaterial({ color: '#d6eef2', roughness: 0.7, envMap: env })
    g.add(mesh(new THREE.CylinderGeometry(r, r, 0.22, 96), base))
    const lab = new THREE.CircleGeometry(r, 96)
    lab.rotateX(-Math.PI / 2)
    const lm = new THREE.MeshBasicMaterial({ map: ringTexture(items, k === 'day' ? '#14395a' : '#10324f', true, k === 'day' ? 62 : 50), transparent: true, side: THREE.DoubleSide, depthWrite: false })
    track(lm.map as THREE.Texture)
    const l = mesh(lab, lm)
    l.position.y = 0.12
    g.add(l)
    g.position.y = k === 'day' ? -0.3 : 0
    discs[k] = g
    add({ id: `${k}-disc`, name: k === 'day' ? 'Day disc' : 'Date disc', kind: k === 'day' ? 'day-disc' : 'date-disc', group: 'dial', object: g, driven: true })
  }
  // the hands: a metal blade with a lume inlay, each turning about the centre
  const makeHand = (id: string, name: string, kind: Kind, y: number, blade: [number, number][], lume: [number, number][], th: number) => {
    const g = new THREE.Group()
    g.add(mesh(hand(blade, th), 'polished'))
    const l = mesh(hand(lume, th + 0.04), 'lume')
    g.add(l)
    g.position.y = y
    add({ id, name, kind, group: 'dial', object: g, driven: true })
    return g
  }
  const hourHand = makeHand('hour-hand', 'Hour hand', 'hour-hand', 1.1, [[-0.65, -2.2], [0.65, -2.2], [0.95, 0], [1.6, 2.4], [1.35, 6.8], [0, 10], [-1.35, 6.8], [-1.6, 2.4], [-0.95, 0]], [[-0.7, 1.3], [0.7, 1.3], [0.9, 6.6], [0, 9], [-0.9, 6.6]], 0.3)
  const minuteHand = makeHand('minute-hand', 'Minute hand', 'minute-hand', 1.4, [[-0.6, -2.6], [0.6, -2.6], [0.85, 0], [1.15, 3.2], [1.2, 11], [0, 15.6], [-1.2, 11], [-1.15, 3.2], [-0.85, 0]], [[-0.6, 2.2], [0.6, 2.2], [0.75, 11], [0, 14.2], [-0.75, 11]], 0.3)
  const secondHand = new THREE.Group()
  {
    const shaft = hand([[-0.17, -5.2], [0.17, -5.2], [0.17, 16.2], [-0.17, 16.2]], 0.16)
    const weight = cyl(0.85, 0.16, 0, 0, 3.9)
    const cap = cyl(0.8, 0.16, 0, 0, 0)
    secondHand.add(mesh(merge([shaft, weight, cap]), 'orange'))
    secondHand.position.y = 1.7
    add({ id: 'second-hand', name: 'Seconds hand', kind: 'second-hand', group: 'dial', object: secondHand, driven: true })
  }
  {
    const g = new THREE.Group()
    g.add(mesh(merge([cyl(0.7, 2.4), cyl(1.15, 0.5, 0, 1.2, 0), cyl(1.0, 0.6, 0, -0.9, 0)]), 'polished'))
    g.position.y = 1.4
    add({ id: 'pinion', name: 'Central pinion and hand cap', kind: 'pinion', group: 'dial', object: g })
  }

  // ===================================================================== THE BRACELET
  {
    const C = new V(0, -24, 0) // the middle of the loop, for pointing outward and for exploding
    const half = new THREE.CatmullRomCurve3([[23.8, -3.2], [28.5, -10], [30.5, -22], [27, -35], [17, -44.5], [0, -48]].map(([z, y]) => new V(0, y, z)), false, 'centripetal')
    const len = half.getLength()
    const END = 8
    const CLASP = 14
    const ROWS = 7
    const pitch = (len - END - CLASP) / ROWS
    const frameAt = (d: number, side: number) => {
      const u = Math.min(1, Math.max(0, d / len))
      const p = half.getPointAt(u)
      const t = half.getTangentAt(u)
      p.z *= side
      t.z *= side
      let ny = t.z
      let nz = -t.y
      if (ny * (p.y - C.y) + nz * (p.z - C.z) < 0) {
        ny = -ny
        nz = -nz
      }
      const n = new V(0, ny, nz).normalize()
      const x = new V(1, 0, 0)
      const z = new V().crossVectors(x, n)
      return { p, m: new THREE.Matrix4().makeBasis(x, n, z).setPosition(p) }
    }
    const place = (o: THREE.Object3D, f: { p: THREE.Vector3; m: THREE.Matrix4 }) => {
      f.m.decompose(o.position, o.quaternion, o.scale)
    }
    const out = (p: THREE.Vector3) => new V(0, 0.7 * (p.y - C.y), 0.7 * (p.z - C.z)) // the loop opens out about its middle
    for (const side of [1, -1]) {
      const tag = side > 0 ? 'L' : 'R'
      const label = side > 0 ? 'left' : 'right'
      // the end link, filling the gap between the lugs
      {
        const f = frameAt(END / 2, side)
        const o = single(rbox(21.8, 3.4, END - 0.5, 0.7), 'brushed')
        place(o, f)
        add({ id: `end-link-${tag}`, name: `End link (${label})`, kind: 'end-link', group: 'bracelet', object: o, explode: out(f.p) })
      }
      for (let i = 0; i < ROWS; i++) {
        const d = END + (i + 0.5) * pitch
        const f = frameAt(d, side)
        const row = merge([rbox(9.5, 3.2, pitch - 0.5, 0.6), (() => { const g = rbox(5.9, 3.0, pitch - 0.5, 0.6); g.translate(7.9, 0, 0); return g })(), (() => { const g = rbox(5.9, 3.0, pitch - 0.5, 0.6); g.translate(-7.9, 0, 0); return g })()])
        const o = single(row, 'brushed')
        place(o, f)
        add({ id: `link-${tag}${i + 1}`, name: `Bracelet link ${tag}${i + 1}`, kind: 'bracelet-link', group: 'bracelet', object: o, explode: out(f.p) })
      }
      for (let i = 0; i <= ROWS; i++) {
        const d = END + i * pitch
        const f = frameAt(d, side)
        const pin = merge([(() => { const g = new THREE.CylinderGeometry(0.55, 0.55, 21, 12); g.rotateZ(Math.PI / 2); return g })(), (() => { const g = new THREE.CylinderGeometry(0.8, 0.8, 0.4, 16); g.rotateZ(Math.PI / 2); g.translate(10.7, 0, 0); return g })(), (() => { const g = new THREE.CylinderGeometry(0.8, 0.8, 0.4, 16); g.rotateZ(Math.PI / 2); g.translate(-10.7, 0, 0); return g })()])
        const o = single(pin, 'polished')
        o.position.copy(f.p)
        add({ id: `pin-${tag}${i}`, name: `Connecting pin ${tag}${i}`, kind: 'bracelet-pin', group: 'bracelet', object: o, explode: out(f.p) })
      }
    }
    // the clasp, at the bottom of the loop: a base plate, a folding cover and two hinges
    const bottom = new V(0, -48, 0)
    const cl = (g: THREE.BufferGeometry, k: MaterialKey, p: THREE.Vector3) => {
      const o = single(g, k)
      o.position.copy(p)
      return o
    }
    add({ id: 'clasp-base', name: 'Clasp base plate', kind: 'clasp-base', group: 'bracelet', object: cl(rbox(21.8, 2.6, 26, 0.7), 'brushed', bottom.clone().add(new V(0, 0.4, 0))), explode: out(bottom) })
    add({ id: 'clasp-cover', name: 'Clasp cover', kind: 'clasp-cover', group: 'bracelet', object: cl(rbox(21.4, 2.0, 24, 0.7), 'polished', bottom.clone().add(new V(0, -2.4, 0))), explode: out(bottom).add(new V(0, -12, 0)) })
    for (const s of [1, -1]) {
      const g = new THREE.CylinderGeometry(1.2, 1.2, 21.4, 16)
      g.rotateZ(Math.PI / 2)
      const p = bottom.clone().add(new V(0, -0.8, s * 13.6))
      add({ id: `clasp-hinge-${s > 0 ? 1 : 2}`, name: `Clasp hinge ${s > 0 ? 1 : 2}`, kind: 'clasp-hinge', group: 'bracelet', object: cl(g, 'polished', p), explode: out(p).add(new V(0, -6, 0)) })
    }
  }

  // ===================================================================== THE MOVEMENT (illustrative)
  const M = 0.18 // the module of the illustrative gears (mm per tooth)
  const pitchR = (teeth: number) => (M * teeth) / 2
  const LEVEL = 0.45
  const polar = (from: [number, number], dist: number, deg: number): [number, number] => [from[0] + dist * Math.cos((deg * Math.PI) / 180), from[1] + dist * Math.sin((deg * Math.PI) / 180)]
  const gearMesh = (teeth: number, level: number, mk: MaterialKey) => {
    const r = pitchR(teeth)
    return single(gear(teeth, r + 0.18, r - 0.22, 0.34, 0.25), mk, (level - 0.5) * 2 * LEVEL)
  }
  // the train: barrel -> centre pinion; centre wheel -> third pinion; third wheel -> fourth pinion; fourth wheel -> escape pinion
  const CEN: [number, number] = [0, 0]
  const BAR = polar(CEN, pitchR(64) + pitchR(10), 215)
  const THI = polar(CEN, pitchR(60) + pitchR(8), 20)
  const FOU = polar(THI, pitchR(56) + pitchR(8), 100)
  const ESC = polar(FOU, pitchR(50) + pitchR(7), 190)
  const PAL: [number, number] = [-3.4, 5.6]
  const BAL: [number, number] = [-7.0, 6.0]
  const TRAIN_Y = -1.9
  const wheel = (id: string, name: string, kind: Kind, at: [number, number], wheel: THREE.Object3D[], mk: MaterialKey) => {
    const g = new THREE.Group()
    wheel.forEach((w) => g.add(w))
    g.add(mesh(cyl(0.28, 1.9), mk))
    g.position.set(at[0], TRAIN_Y, at[1])
    add({ id, name, kind, group: 'movement', object: g, driven: true })
  }
  // the main plate
  add({ id: 'main-plate', name: 'Main plate', kind: 'main-plate', group: 'movement', object: single(merge([disc(13.7, 0.8, 0, 120), disc(13.7, 0.5, 13.0, 120)]), 'nickel', -0.9) })
  {
    // the barrel: a drum with teeth, over the mainspring (not modelled)
    const g = new THREE.Group()
    g.add(gearMesh(64, 1, 'brass'))
    g.add(single(cyl(pitchR(64) - 0.5, 0.7), 'nickel'))
    g.add(single(cyl(0.9, 1.9), 'blued'))
    g.position.set(BAR[0], TRAIN_Y, BAR[1])
    add({ id: 'barrel', name: 'Mainspring barrel', kind: 'barrel', group: 'movement', object: g, driven: true })
  }
  wheel('center-wheel', 'Center wheel', 'center-wheel', CEN, [gearMesh(60, 0, 'brass'), gearMesh(10, 1, 'nickel')], 'nickel')
  wheel('third-wheel', 'Third wheel', 'third-wheel', THI, [gearMesh(56, 1, 'brass'), gearMesh(8, 0, 'nickel')], 'nickel')
  wheel('fourth-wheel', 'Fourth (seconds) wheel', 'fourth-wheel', FOU, [gearMesh(50, 0, 'brass'), gearMesh(8, 1, 'nickel')], 'nickel')
  {
    const teeth = (() => {
      const s = new THREE.Shape()
      const N = 15
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU
        const p = TAU / N
        ;([[2.2, 0.0], [3.0, 0.15], [3.0, 0.3], [2.2, 0.75]] as [number, number][]).forEach(([r, f], j) => {
          const x = Math.cos(a + f * p) * r
          const y = Math.sin(a + f * p) * r
          if (i === 0 && j === 0) s.moveTo(x, y)
          else s.lineTo(x, y)
        })
      }
      s.closePath()
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false })
      g.rotateX(-Math.PI / 2)
      g.translate(0, -0.17 + LEVEL, 0)
      return g
    })()
    wheel('escape-wheel', 'Escape wheel', 'escape-wheel', ESC, [mesh(teeth, 'blued'), gearMesh(7, 0, 'nickel')], 'nickel')
  }
  {
    // the pallet fork: a lever pivoting between the escape wheel and the balance, with ruby pallets at one end and a fork at the other
    const g = new THREE.Group()
    const toE = new V(ESC[0] - PAL[0], 0, ESC[1] - PAL[1]).normalize()
    const side = new V(-toE.z, 0, toE.x)
    const e1 = toE.clone().multiplyScalar(2.4).addScaledVector(side, 1.15)
    const e2 = toE.clone().multiplyScalar(2.4).addScaledVector(side, -1.15)
    const tail = new V(BAL[0] - PAL[0], 0, BAL[1] - PAL[1]).normalize().multiplyScalar(2.9)
    g.add(mesh(merge([bar(0, 0, e1.x, e1.z, 0.7, 0.34), bar(0, 0, e2.x, e2.z, 0.7, 0.34), bar(0, 0, tail.x, tail.z, 0.7, 0.34), cyl(0.7, 0.34)]), 'blued'))
    for (const e of [e1, e2]) {
      const p = cyl(0.32, 0.4, e.x, 0, e.z, 12)
      g.add(mesh(p, 'ruby'))
    }
    g.position.set(PAL[0], TRAIN_Y + LEVEL, PAL[1])
    add({ id: 'pallet-fork', name: 'Pallet fork', kind: 'pallet-fork', group: 'movement', object: g, driven: true })
  }
  {
    // the balance: a rim with three spokes, its staff and the hairspring
    const g = new THREE.Group()
    const rim = new THREE.TorusGeometry(3.7, 0.3, 10, 64)
    rim.rotateX(Math.PI / 2)
    const spokes = merge([0, 1, 2].map((i) => bar(0, 0, Math.cos((i / 3) * TAU) * 3.7, Math.sin((i / 3) * TAU) * 3.7, 0.3, 0.25)))
    g.add(mesh(merge([rim, spokes, cyl(0.28, 1.7)]), 'brass'))
    const sp = spiral(0.7, 2.7, 7, 0.04)
    sp.translate(0, -0.35, 0)
    g.add(mesh(sp, 'blued'))
    g.add(mesh(cyl(0.2, 0.6, 3.3, 0.1, 0, 12), 'ruby')) // the impulse pin
    g.position.set(BAL[0], TRAIN_Y, BAL[1])
    add({ id: 'balance', name: 'Balance wheel and hairspring', kind: 'balance', group: 'movement', object: g, driven: true })
  }
  // the bridges: pads over each pivot, joined by bars
  const BY = -2.9
  add({ id: 'barrel-bridge', name: 'Barrel bridge', kind: 'barrel-bridge', group: 'movement', object: single(bridge([[BAR[0], BAR[1], 3.4], [-1.6, -1.2, 1.8], [-8.5, -6.5, 1.5]], [[0, 1], [0, 2]], 0.7, BY), 'nickel') })
  add({ id: 'train-bridge', name: 'Train bridge', kind: 'train-bridge', group: 'movement', object: single(bridge([[0, 0, 2.6], [THI[0], THI[1], 2.4], [FOU[0], FOU[1], 2.4]], [[0, 1], [1, 2]], 0.7, BY), 'nickel') })
  add({ id: 'pallet-bridge', name: 'Pallet bridge', kind: 'pallet-bridge', group: 'movement', object: single(bridge([[ESC[0], ESC[1], 2.0], [PAL[0], PAL[1], 1.6]], [[0, 1]], 0.7, BY), 'nickel') })
  add({ id: 'balance-cock', name: 'Balance cock', kind: 'balance-cock', group: 'movement', object: single(bridge([[BAL[0], BAL[1], 2.3], [-9.6, 3.0, 1.2], [-10, 8.4, 1.2]], [[0, 1], [0, 2]], 0.7, BY), 'nickel') })
  // the automatic winding assembly: a bridge, two winding gears, and the rotor on top
  add({ id: 'auto-bridge', name: 'Automatic winding bridge', kind: 'auto-bridge', group: 'movement', object: single(bridge([[0, 0, 4.8], [7.5, -5, 2.2], [-8, -6, 2.2]], [[0, 1], [0, 2]], 0.5, -3.75), 'nickel') })
  {
    const A: [number, number] = [3.0, -1.8]
    const B = polar(A, 3.8, 200) // the two winding gears mesh: their pitch radii (2.2 and 1.6) add up to 3.8
    const mk = (id: string, name: string, at: [number, number], teeth: number, r: number) => {
      const g = new THREE.Group()
      g.add(mesh(gear(teeth, r + 0.15, r - 0.2, 0.35, 0.3), 'brass'))
      g.position.set(at[0], -3.4, at[1])
      add({ id, name, kind: 'winding-gear', group: 'movement', object: g, driven: true })
    }
    mk('winding-gear-1', 'Winding gear 1', A, 30, 2.2)
    mk('winding-gear-2', 'Winding gear 2', B, 20, 1.6)
  }
  {
    // the rotor: a half-disc weight on a hub
    const pts: [number, number][] = []
    for (let i = 0; i <= 40; i++) {
      const a = (-20 + (i / 40) * 180) * (Math.PI / 180)
      pts.push([Math.cos(a) * 13.0, Math.sin(a) * 13.0])
    }
    for (let i = 40; i >= 0; i--) {
      const a = (-20 + (i / 40) * 180) * (Math.PI / 180)
      pts.push([Math.cos(a) * 3.6, Math.sin(a) * 3.6])
    }
    const g = new THREE.Group()
    g.add(mesh(merge([flat(pts, 0.8), disc(3.4, 1.0), disc(1.4, 1.4)]), 'rotor'))
    g.position.y = -4.5
    add({ id: 'rotor', name: 'Automatic rotor', kind: 'rotor', group: 'movement', object: g, driven: true })
  }
  // jewels and screws
  {
    const sites: [string, [number, number]][] = [['barrel', BAR], ['center wheel', CEN], ['third wheel', THI], ['fourth wheel', FOU], ['escape wheel', ESC], ['pallet fork', PAL], ['balance', BAL], ['rotor', [0, 0.01]]]
    sites.forEach(([n, at], i) => {
      const g = new THREE.Group()
      g.add(mesh(cyl(0.55, 0.3, 0, 0, 0, 20), 'ruby'))
      g.add(mesh(disc(0.95, 0.3, 0.52, 24), 'brass'))
      g.position.set(at[0], -3.35, at[1])
      add({ id: `jewel-${i + 1}`, name: `Jewel (${n})`, kind: 'jewel', group: 'movement', object: g })
    })
    const screws: [number, number][] = [[-8.5, -6.5], [7.5, -5], [-8, -6.3], [9.2, 4.5], [8.2, 9.2], [-10, 8.4], [-9.6, 3.0], [-1.6, -1.2]]
    screws.forEach(([x, z], i) => {
      const g = new THREE.Group()
      g.add(mesh(cyl(0.9, 0.3, 0, 0, 0, 20), i % 2 ? 'blued' : 'brushed'))
      const slot = new THREE.BoxGeometry(1.5, 0.12, 0.22)
      slot.translate(0, -0.15, 0)
      g.add(mesh(slot, 'black'))
      g.rotation.y = i * 0.9
      g.position.set(x, -3.35, z)
      add({ id: `screw-${i + 1}`, name: `Bridge screw ${i + 1}`, kind: 'screw', group: 'movement', object: g })
    })
  }

  root.updateMatrixWorld(true)
  return {
    root,
    registry,
    hands: { hour: hourHand, minute: minuteHand, second: secondHand },
    calendar: { day: discs.day, date: discs.date, paintWindow: win.paint },
    dispose: () => {
      root.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.isMesh) {
          m.geometry.dispose()
          ;(Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose())
        }
      })
      disposables.forEach((d) => d.dispose())
    },
  }
}
