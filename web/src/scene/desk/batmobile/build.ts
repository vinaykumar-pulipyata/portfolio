// Builds the whole Tumbler: hull, armour plates, tyres, turbine, fins, hatch, cockpit, lights and exhaust mist. Nothing here
// touches React; the component only poses the returned handles. Units are centimetres (see config.ts).
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { seeded } from '../../shared/canvas'
import { COCKPIT, COLORS, FRONT_TYRE, REAR_TYRE } from './config'
import { cylBetween, facePlate, facePoint, faceNormal, halfAt, hullGeometry, springGeometry, topPlate } from './loft'
import { makeMaterials, type Materials } from './materials'
import { makeMist, type Mist } from './mist'

const V = THREE.Vector3
const TAU = Math.PI * 2
/** A rounded box. `segments` is how many facets round each corner: 2 for parts you can see up close, 1 (108 triangles, not 300) for small ones that are repeated many times. */
const rbox = (w: number, h: number, d: number, r = 0.05, segments = 2) => new RoundedBoxGeometry(w, h, d, segments, Math.min(r, w / 2.2, h / 2.2, d / 2.2))

export interface Wheel {
  group: THREE.Group
  dir: number // the sign of the spin about the car's x axis that rolls it forward
}
export interface Tumbler {
  root: THREE.Group
  wheels: Wheel[]
  hatch: THREE.Group // the roof lid's swinging group (turn it about x to lift the rear)
  fins: { group: THREE.Group; base: number; side: number }[]
  rotor: THREE.Group // the turbine's vanes
  mats: Materials
  spots: THREE.SpotLight[]
  flare: THREE.SpriteMaterial // the glow around each headlight
  turbineLight: THREE.PointLight
  dashLight: THREE.PointLight
  mist: Mist
  dispose: () => void
}

export function buildTumbler(env: THREE.Texture): Tumbler {
  const mats = makeMaterials(env)
  const geos: THREE.BufferGeometry[] = []
  const root = new THREE.Group()
  root.name = 'Tumbler'

  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, pos?: [number, number, number], rot?: [number, number, number], cast = false): THREE.Mesh => {
    geos.push(g)
    const mesh = new THREE.Mesh(g, m)
    if (pos) mesh.position.set(...pos)
    if (rot) mesh.rotation.set(...rot)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const instanced = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, mats4: THREE.Matrix4[]) => {
    geos.push(g)
    const im = new THREE.InstancedMesh(g, m, mats4.length)
    mats4.forEach((mx, i) => im.setMatrixAt(i, mx))
    im.instanceMatrix.needsUpdate = true
    im.receiveShadow = true
    parent.add(im)
    return im
  }
  const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(s, s, s))
  const lathe = (pts: [number, number][], seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg)
  const rnd = seeded(5)

  // ---------------------------------------------------------------- hull and armour
  const hull = add(root, hullGeometry(), mats.armor, undefined, undefined, true)
  hull.name = 'Hull'

  for (const s of [-1, 1]) {
    // layered armour plates on the flanks: each its own piece, alternating finish
    add(root, facePlate(0, s, -7.6, 2.6, 0.12, 0.9, 0.34), mats.armor2, undefined, undefined, true).name = 'LowerFlankPlate'
    add(root, facePlate(0, s, 3.2, 5.0, 0.15, 0.8, 0.3), mats.armor, undefined, undefined, true)
    add(root, facePlate(1, s, -4.6, -2.0, 0.12, 0.5, 0.3), mats.armor2).name = 'SidePlateFront'
    add(root, facePlate(1, s, -0.4, 4.9, 0.05, 0.42, 0.38), mats.armor2, undefined, undefined, true).name = 'SideSlab'
    add(root, facePlate(1, s, -8.2, -6.0, 0.06, 0.4, 0.22), mats.armor2) // forward cheek plate
    // side window: a dark frame with the glass set in it
    add(root, facePlate(1, s, -3.8, 1.3, 0.52, 0.97, 0.2), mats.armor2).name = 'SideWindowFrame'
    add(root, facePlate(1, s, -3.5, 0.9, 0.58, 0.9, 0.23), mats.glass).name = 'SideWindow'
    // louvred vent low on the flank
    for (let i = 0; i < 4; i++) add(root, facePlate(0, s, -2.8 + i * 0.52, -2.5 + i * 0.52, 0.2, 0.62, 0.45), mats.interior)
    // two gold fasteners under the side window
    for (const k of [0, 1]) {
      const p = facePoint(1.25, 0.53, 1, s)
      const n = faceNormal(1.25, 0.53, 1, s)
      const g = new THREE.CylinderGeometry(0.2, 0.2, 0.12, 14)
      const m = add(root, g, mats.gold, [p.x + n.x * 0.25, p.y + n.y * 0.25 - k * 0.52, p.z + n.z * 0.25 + 0.0])
      m.quaternion.setFromUnitVectors(new V(0, 1, 0), n)
      add(m, new THREE.BoxGeometry(0.2, 0.14, 0.03), mats.rim, [0, 0.05, 0])
    }
  }

  // the windshield, in the centre of the hood: two angled panes either side of a raised spine, in a common frame
  add(root, topPlate(-7.9, -5.7, -2.5, 2.5, -2.6, 2.6, 0.2), mats.armor2, undefined, undefined, true).name = 'WindshieldFrame'
  add(root, topPlate(-7.9, -5.7, -0.5, 0.5, -0.55, 0.55, 0.42), mats.armor2).name = 'WindshieldSpine'
  for (const s of [-1, 1]) {
    add(root, topPlate(-7.55, -5.95, s * 0.78, s * 2.1, s * 0.68, s * 2.3, 0.26), mats.glass).name = 'Windshield'
  }

  // ---------------------------------------------------------------- front: arms, hubs, lights
  const frontLamp: [number, number, number][] = []
  for (const s of [-1, 1]) {
    // the swing arm: a long wedge from the hull out to the hub, ending in a gold nub
    const shape = new THREE.Shape()
    const pts: [number, number][] = [[8.0, 1.3], [11.6, 1.7], [11.95, 2.9], [8.0, 4.8]] // (-z, y)
    pts.forEach(([a, b], i) => (i ? shape.lineTo(s < 0 ? a : -a, b) : shape.moveTo(s < 0 ? a : -a, b)))
    const arm = new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 })
    arm.rotateY(s < 0 ? Math.PI / 2 : -Math.PI / 2)
    arm.translate(s * (s < 0 ? 5.3 : 5.3), 0, 0)
    add(root, arm, mats.armor2, undefined, undefined, true).name = 'FrontArm'
    // gold hub nub with a small locking detail
    const nub = new THREE.Group()
    nub.position.set(s * 5.75, FRONT_TYRE.r, FRONT_TYRE.z)
    root.add(nub)
    add(nub, rbox(0.7, 0.9, 1.0, 0.1), mats.gold).name = 'GoldHubNub'
    add(nub, new THREE.TorusGeometry(0.2, 0.05, 6, 14), mats.gold, [s * 0.36, 0.05, 0], [0, Math.PI / 2, 0])
    add(nub, new THREE.BoxGeometry(0.1, 0.4, 0.14), mats.gold, [s * 0.36, -0.15, 0.2])
    // silver pins on the arm
    for (const [pz, py] of [[-9.4, 2.15], [-8.5, 3.8]]) add(root, cylBetween(new V(s * 5.4, py, pz), new V(s * 5.4, py, pz + 1.7), 0.07), mats.steel)
    frontLamp.push([s * 4.9, 2.55, -11.7])
  }

  // ---------------------------------------------------------------- tyres
  const wheels: Wheel[] = []
  const frontProfile = (): [number, number][] => {
    const hw = FRONT_TYRE.w / 2
    const R = FRONT_TYRE.r
    const half: [number, number][] = [[1.3, -hw + 0.05], [1.55, -hw], [2.0, -hw - 0.01], [R - 0.12, -hw + 0.18], [R - 0.02, -hw + 0.45]]
    for (const gz of [-0.55, 0, 0.55]) half.push([R, gz - 0.18], [R - 0.07, gz - 0.12], [R - 0.07, gz + 0.12], [R, gz + 0.18])
    const lower = half.map(([r, a]) => [r, a] as [number, number])
    const upper = half.slice().reverse().map(([r, a]) => [r, -a] as [number, number])
    return [...lower, ...upper]
  }
  const hubFace = (r: number, a: number): THREE.BufferGeometry => {
    // a black dish with a step, lying with its face toward +x at distance a from the axle plane
    const g = lathe([[0.001, a - 0.05], [0.5, a - 0.05], [0.56, a + 0.07], [0.66, a + 0.07], [0.7, a - 0.1], [r * 0.62, a - 0.12], [r * 0.7, a + 0.02], [r * 0.95, a + 0.02], [r, a - 0.18], [r - 0.02, a - 0.6]], 36)
    g.rotateZ(-Math.PI / 2)
    return g
  }
  const bolts = (group: THREE.Group, a: number, rad: number, n: number, size: number) => {
    const m: THREE.Matrix4[] = []
    for (let i = 0; i < n; i++) m.push(place(a, Math.cos((i / n) * TAU) * rad, Math.sin((i / n) * TAU) * rad, 0, 0, Math.PI / 2))
    instanced(group, new THREE.CylinderGeometry(size, size, 0.16, 6), mats.steel, m)
  }

  for (const s of [-1, 1]) {
    // ---- front: wide, smooth tyre with a moulded grid and three circumferential grooves
    const fg = new THREE.Group()
    fg.position.set(s * FRONT_TYRE.x, FRONT_TYRE.r, FRONT_TYRE.z)
    fg.rotation.y = s < 0 ? Math.PI : 0
    root.add(fg)
    const ft = new THREE.LatheGeometry(frontProfile().map(([r, y]) => new THREE.Vector2(r, y)), 72)
    ft.rotateZ(Math.PI / 2)
    add(fg, ft, mats.rubberGrid, undefined, undefined, true).name = s < 0 ? 'FrontTyreL' : 'FrontTyreR'
    // the dish faces the centre line (the outer side is covered by the arm)
    const inner = new THREE.Group()
    inner.rotation.y = Math.PI
    fg.add(inner)
    add(inner, hubFace(FRONT_TYRE.r - 0.5, FRONT_TYRE.w / 2 - 0.25), mats.rim)
    bolts(inner, FRONT_TYRE.w / 2 - 0.2, 0.95, 5, 0.1)
    wheels.push({ group: fg, dir: -1 })
  }

  // lug shapes shared by every rear tyre
  const lugGeo = rbox(0.8, 0.5, 0.8, 0.12, 1)
  const shoulderGeo = rbox(0.5, 0.95, 0.72, 0.1, 1)
  const carcass = lathe([[1.7, -1.25], [2.2, -1.3], [2.8, -1.28], [2.98, -1.1], [3.0, -0.7], [3.0, 0.7], [2.98, 1.1], [2.8, 1.28], [2.2, 1.3], [1.7, 1.25]], 56)
  carcass.rotateZ(Math.PI / 2)
  geos.push(lugGeo, shoulderGeo, carcass)
  const rearTyre = (x: number, side: number, outerFace: boolean, name: string) => {
    const g = new THREE.Group()
    g.position.set(x * side, REAR_TYRE.r, REAR_TYRE.z)
    g.rotation.y = side < 0 ? Math.PI : 0
    root.add(g)
    const body = new THREE.Mesh(carcass, mats.rubber)
    body.castShadow = true
    body.name = name
    g.add(body)
    // deep tread blocks: three staggered columns across the face, each block turned and sized a little differently
    const blocks: THREE.Matrix4[] = []
    const N = 20
    ;[-0.88, 0, 0.88].forEach((a, col) => {
      for (let i = 0; i < N; i++) {
        const th = ((i + (col % 2) * 0.5) / N) * TAU
        const sc = 0.9 + rnd() * 0.25
        blocks.push(place(a, Math.cos(th) * 3.12, Math.sin(th) * 3.12, th, (rnd() - 0.5) * 0.45, 0, sc))
      }
    })
    instanced(g, lugGeo, mats.rubber, blocks) // (no shadow of its own: a tread block's shadow is smaller than a pixel on the desk)
    // shoulder lugs wrapping round onto the sidewalls
    const sh: THREE.Matrix4[] = []
    for (const a of [-1.2, 1.2]) {
      for (let i = 0; i < N; i++) {
        const th = ((i + (a > 0 ? 0.5 : 0)) / N) * TAU
        sh.push(place(a, Math.cos(th) * 2.82, Math.sin(th) * 2.82, th, 0, a > 0 ? -0.18 : 0.18, 0.95 + rnd() * 0.15))
      }
    }
    instanced(g, shoulderGeo, mats.rubber, sh)
    // wheel disc on the face that can be seen
    const face = new THREE.Group()
    if (!outerFace) face.rotation.y = Math.PI
    g.add(face)
    add(face, hubFace(2.0, 1.0), mats.rim)
    bolts(face, 1.02, 0.85, 6, 0.1)
    wheels.push({ group: g, dir: -1 })
  }
  for (const s of [-1, 1]) {
    rearTyre(REAR_TYRE.xs[1], s, true, s < 0 ? 'RearOuterTyreL' : 'RearOuterTyreR')
    rearTyre(REAR_TYRE.xs[0], s, false, s < 0 ? 'RearInnerTyreL' : 'RearInnerTyreR')
  }
  // axles
  add(root, cylBetween(new V(-5.2, REAR_TYRE.r, REAR_TYRE.z), new V(5.2, REAR_TYRE.r, REAR_TYRE.z), 0.35, 12), mats.gunmetal)
  add(root, cylBetween(new V(-3, FRONT_TYRE.r, FRONT_TYRE.z), new V(3, FRONT_TYRE.r, FRONT_TYRE.z), 0.22, 10), mats.gunmetal)

  // ---------------------------------------------------------------- rear: spine, turbine pod, springs, fins
  const spine = add(root, rbox(4.5, 2.6, 5.9, 0.15), mats.armor, [0, 5.2, 8.35], undefined, true)
  spine.name = 'RearSpine'
  add(root, rbox(4.2, 0.5, 5.6, 0.1), mats.armor2, [0, 6.65, 8.45]).name = 'RearSpineCap'
  // slab armour either side of the pod, standing in front of the rear tyres, with hinges
  for (const s of [-1, 1]) {
    add(root, rbox(0.55, 5.4, 1.5, 0.08), mats.armor, [s * 6.9, 3.8, 4.7], undefined, true).name = 'RearFender'
    for (const y of [2.4, 5.1]) add(root, new THREE.CylinderGeometry(0.13, 0.13, 1.1, 8), mats.rim, [s * 7.25, y, 4.0], [Math.PI / 2, 0, 0])
    // the red tail lenses
    add(root, rbox(1.0, 0.5, 0.14, 0.05), mats.tail, [s * 4.9, 3.4, 5.5]).name = 'TailLight'
    add(root, rbox(0.6, 0.35, 0.12, 0.05), mats.tail, [s * 2.0, 6.95, 11.15])
  }

  const podProfile: [number, number][] = [[0.001, 0], [1.9, 0.05], [2.25, 0.7], [2.4, 2.0], [2.38, 3.6], [2.15, 5.2], [1.8, 6.5], [1.6, 7.3], [1.55, 7.7], [1.3, 7.7], [1.25, 6.9]]
  const pod = lathe(podProfile, 48)
  pod.rotateX(Math.PI / 2)
  add(root, pod, mats.armor, [0, 3.4, 5.6], undefined, true).name = 'TurbinePod'
  const zEnd = 5.6 + 7.7
  add(root, new THREE.TorusGeometry(1.43, 0.14, 8, 40), mats.copper, [0, 3.4, zEnd]).name = 'TurbineRing'
  // the nozzle: a ribbed titanium sleeve with a vaned rotor inside and a lit core
  const sleeve = lathe([[1.25, -0.2], [1.25, -1.7], [1.1, -1.7]], 40)
  sleeve.rotateX(Math.PI / 2)
  add(root, sleeve, mats.titanium, [0, 3.4, zEnd + 0.1]).name = 'TurbineSleeve'
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU
    add(root, rbox(0.16, 0.16, 1.3, 0.03), mats.titanium, [Math.cos(a) * 1.2, 3.4 + Math.sin(a) * 1.2, zEnd - 0.7]) // the ribs
  }
  const rotor = new THREE.Group()
  rotor.position.set(0, 3.4, zEnd - 1.15)
  root.add(rotor)
  const vane = new THREE.BoxGeometry(0.7, 0.07, 0.5)
  geos.push(vane)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU
    const v = new THREE.Mesh(vane, mats.titanium)
    v.position.set(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0)
    v.rotation.set(0.5, 0, a)
    rotor.add(v)
  }
  add(rotor, new THREE.CylinderGeometry(0.28, 0.28, 0.6, 14), mats.gunmetal, [0, 0, 0], [Math.PI / 2, 0, 0])
  add(root, new THREE.CircleGeometry(1.0, 32), mats.turbine, [0, 3.4, zEnd - 1.55]).name = 'TurbineCore'

  // suspension springs rising from the pod to the rear frame
  for (const s of [-1, 1]) {
    const x = s * 1.35
    add(root, springGeometry(0.42, 0.07, 6, 2.0), mats.steel, [x, 5.85, 8.6]).name = 'RearSpring'
    add(root, new THREE.CylinderGeometry(0.1, 0.1, 2.3, 8), mats.gunmetal, [x, 6.1, 8.6])
    add(root, new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), mats.steel, [x, 5.8, 8.6])
  }
  // rear frame: a loop over the pod and a cross bar, and a rear roll hoop
  add(root, new THREE.TorusGeometry(1.15, 0.1, 6, 24, Math.PI), mats.interior, [0, 5.7, 11.6], [0, 0, 0])
  add(root, rbox(7.4, 0.26, 0.3, 0.06), mats.interior, [0, 7.0, 6.4])
  add(root, rbox(7.4, 0.26, 0.3, 0.06), mats.interior, [0, 7.6, 12.6])
  for (const x of [-3.3, -1.1, 1.1, 3.3]) add(root, cylBetween(new V(x, 7.0, 6.4), new V(x, 7.6, 12.6), 0.07), mats.interior)

  // the three raised fins either side: ribbed top plates on gold A-frame struts, each hinged at the foot so the set can tilt
  const fins: Tumbler['fins'] = []
  const ribGeo = rbox(0.22, 0.06, 0.22, 0.02, 1)
  geos.push(ribGeo)
  for (const s of [-1, 1]) {
    ;[3.0, 4.9, 6.8].forEach((xc, k) => {
      const topY = 9.0 - k * 0.3
      const gr = new THREE.Group()
      gr.position.set(s * xc, 6.95, 9.5)
      const base = -s * 0.12
      gr.rotation.z = base
      root.add(gr)
      add(gr, rbox(0.5, 0.3, 7.4, 0.06), mats.interior, [0, 0, 0]) // the stringer
      const plate = add(gr, rbox(1.7, 0.22, 7.4, 0.06), mats.armor2, [0, topY - 6.95, 0], undefined, true)
      plate.name = 'RearFin'
      const ribs: THREE.Matrix4[] = []
      for (let i = 0; i < 7; i++) ribs.push(place(0, topY - 6.95 + 0.13, -2.6 + i * 0.85, 0, Math.PI / 4, 0))
      instanced(gr, ribGeo, mats.interior, ribs)
      for (const z of [-1.9, 1.9]) {
        for (const d of [-1, 1]) add(gr, cylBetween(new V(d * 0.62, 0.2, z), new V(d * 0.04, topY - 6.95 - 0.1, z), 0.07, 6), mats.gold)
      }
      fins.push({ group: gr, base, side: s })
    })
  }

  // ---------------------------------------------------------------- roof: one faceted lid, hinged across its rear edge
  // The lid is a single shell: sloped side facets rising to a flat plateau, with the raised arrow-shaped crease pointing to the
  // nose and a ribbed hump at the rear. It is hinged at the rear and the front lifts.
  const slope = Math.atan2(halfAt(COCKPIT.z1)[2][1] - halfAt(COCKPIT.z0)[2][1], COCKPIT.z1 - COCKPIT.z0)
  const panelLen = (COCKPIT.z1 - COCKPIT.z0) / Math.cos(slope)
  const HW = COCKPIT.wHinge
  const rise = halfAt(COCKPIT.z0)[3][1] - halfAt(COCKPIT.z0)[2][1] // how far the plateau stands above the shoulder line
  const facetW = HW - COCKPIT.wTop
  const TH = 0.26
  for (const s of [-1, 1]) {
    const rim = cylBetween(new V(s * HW, halfAt(COCKPIT.z0)[2][1], COCKPIT.z0), new V(s * HW, halfAt(COCKPIT.z1)[2][1], COCKPIT.z1), 0.16, 6)
    add(root, rim, mats.interior).name = 'CockpitSill'
  }
  const hatch = new THREE.Group() // turns about the hinge line across the rear of the lid, level with the plateau
  hatch.position.set(0, halfAt(COCKPIT.z1)[3][1] + 0.02, COCKPIT.z1)
  hatch.rotation.x = -slope
  root.add(hatch)
  const swing = new THREE.Group()
  hatch.add(swing)
  const lid = new THREE.Group()
  lid.position.set(0, -rise, -panelLen) // the shoulder line is `rise` below the hinge, and the lid runs forward from it
  swing.add(lid)
  const prof = new THREE.Shape()
  prof.moveTo(-HW - 0.14, 0)
  prof.lineTo(-HW + facetW, rise)
  prof.lineTo(HW - facetW, rise)
  prof.lineTo(HW + 0.14, 0)
  prof.lineTo(HW + 0.14, -TH)
  prof.lineTo(HW - facetW, rise - TH)
  prof.lineTo(-HW + facetW, rise - TH)
  prof.lineTo(-HW - 0.14, -TH)
  const shell = new THREE.ExtrudeGeometry(prof, { depth: panelLen, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 })
  add(lid, shell, mats.armor, undefined, undefined, true).name = 'RoofLid'
  // the arrow crease, pointing to the nose
  const arrow = new THREE.Shape()
  ;[[0, -1.4], [1.85, -4.4], [1.85, -7.9], [-1.85, -7.9], [-1.85, -4.4]].forEach(([a, b], i) => (i ? arrow.lineTo(a, b) : arrow.moveTo(a, b)))
  const crease = new THREE.ExtrudeGeometry(arrow, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 1 })
  crease.rotateX(-Math.PI / 2)
  add(lid, crease, mats.armor2).position.set(0, rise + 0.03, 0)
  add(lid, rbox(1.8, 0.1, 1.2, 0.03), mats.armor2, [0, rise + 0.07, 0.8]) // a step at the nose
  for (const s of [-1, 1]) {
    add(lid, rbox(0.4, 0.1, panelLen - 2.2, 0.03), mats.armor2, [s * (HW - facetW * 0.5), rise * 0.5 + 0.18, panelLen * 0.55], [0, 0, -s * Math.atan2(rise, facetW)]) // chamfer plates on the facets
    add(lid, rbox(0.34, 0.12, panelLen - 1.6, 0.04), mats.armor2, [s * 1.0, rise + 0.07, panelLen * 0.5]) // ridges either side of the centre
  }
  for (let i = 0; i < 5; i++) add(lid, rbox(3.2, 0.1, 0.16, 0.03), mats.armor2, [0, rise + 0.07, panelLen - 0.5 - i * 0.42]) // the ribbed hump
  // hinge barrels and brackets across the rear edge
  for (const x of [-4.4, -1.6, 1.6, 4.4]) {
    add(swing, new THREE.CylinderGeometry(0.2, 0.2, 1.0, 10), mats.gunmetal, [x, 0, -0.1], [0, 0, Math.PI / 2])
    add(hatch, rbox(0.9, 0.35, 0.5, 0.05), mats.steel, [x, -0.3, 0.1])
  }

  // ---------------------------------------------------------------- cockpit: a high-backed ribbed bucket seat, side consoles and dash
  const cab = new THREE.Group()
  root.add(cab)
  add(cab, rbox(7.4, 0.25, 9.8, 0.05), mats.interior, [0, 2.0, -1.0])
  add(cab, rbox(0.5, 3.4, 9.0, 0.08), mats.interior, [-3.3, 3.5, -0.8]).name = 'CockpitWallL'
  add(cab, rbox(0.5, 3.4, 9.0, 0.08), mats.interior, [3.3, 3.5, -0.8]).name = 'CockpitWallR'
  // seat: cushion with bolsters on rails, then the tall backrest
  const seat = new THREE.Group()
  seat.position.set(0, 2.05, 0.4)
  cab.add(seat)
  add(seat, rbox(2.7, 0.65, 2.7, 0.2), mats.interior, [0, 0.5, 0.1], [0.1, 0, 0]).name = 'SeatCushion'
  for (const s of [-1, 1]) {
    add(seat, rbox(0.5, 0.9, 2.6, 0.18), mats.armor2, [s * 1.42, 0.75, 0.1], [0.1, 0, s * 0.12]) // bolsters
    add(seat, rbox(0.14, 0.22, 3.2, 0.04), mats.steel, [s * 0.9, 0.12, 0.1]) // rails
  }
  const back = new THREE.Shape()
  back.moveTo(-1.3, 0)
  back.lineTo(1.3, 0)
  back.lineTo(1.5, 2.1)
  back.quadraticCurveTo(1.5, 3.05, 0.95, 3.2)
  back.lineTo(-0.95, 3.2)
  back.quadraticCurveTo(-1.5, 3.05, -1.5, 2.1)
  const shellGeo = new THREE.ExtrudeGeometry(back, { depth: 0.55, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 2 })
  const backGroup = new THREE.Group()
  backGroup.position.set(0, 0.55, 1.45)
  backGroup.rotation.x = 0.2 // leans back a little
  seat.add(backGroup)
  add(backGroup, shellGeo, mats.interior, [0, 0, 0]).name = 'SeatBack'
  const ribs: THREE.Matrix4[] = []
  for (let i = -4; i <= 4; i++) ribs.push(place(i * 0.27, 1.5, -0.19))
  instanced(backGroup, rbox(0.12, 2.3, 0.08, 0.03, 1), mats.gunmetal, ribs) // the vertical ribs down the front of the backrest
  add(backGroup, rbox(1.7, 0.9, 0.5, 0.2), mats.armor2, [0, 2.85, -0.15]).name = 'Headrest'
  for (const s of [-1, 1]) add(backGroup, rbox(0.3, 0.8, 0.5, 0.12), mats.armor2, [s * 0.95, 2.75, -0.1], [0, s * 0.35, 0])
  // harness straps over the shoulders
  for (const s of [-1, 1]) add(backGroup, rbox(0.28, 2.4, 0.05, 0.02), mats.armor, [s * 0.55, 1.7, -0.24], [0, 0, s * 0.05])
  // the bulkhead behind the seat, with its own ribs
  add(cab, rbox(5.4, 3.6, 0.35, 0.08), mats.interior, [0, 4.0, 3.15], [-0.12, 0, 0])
  const bulk: THREE.Matrix4[] = []
  for (let i = -5; i <= 5; i++) bulk.push(place(i * 0.45, 4.0, 2.95, -0.12))
  instanced(cab, rbox(0.16, 3.0, 0.1, 0.03, 1), mats.gunmetal, bulk)
  // centre console between the seat and the dash, with the copper pins seen in the reference
  add(cab, rbox(1.5, 0.9, 2.4, 0.1), mats.armor2, [0, 2.65, -2.2])
  for (const x of [-0.35, 0.35]) add(cab, new THREE.CylinderGeometry(0.14, 0.14, 0.25, 10), mats.copper, [x, 3.2, -1.6], [0.4, 0, 0])
  const dash = add(cab, rbox(5.6, 0.9, 1.8, 0.1), mats.interior, [0, 3.9, -4.3], [-0.5, 0, 0])
  dash.name = 'Dashboard'
  const lit: THREE.Matrix4[] = []
  for (let i = -2; i <= 2; i++) lit.push(place(i * 0.9, 4.26, -4.5, -0.5))
  instanced(cab, new THREE.BoxGeometry(0.6, 0.04, 0.38), mats.dash, lit)
  for (const s of [-1, 1]) add(cab, new THREE.CylinderGeometry(0.15, 0.15, 0.22, 10), mats.copper, [s * 2.2, 4.4, -4.4], [-0.5, 0, 0])
  add(cab, cylBetween(new V(0, 3.4, -4.2), new V(0, 3.9, -2.6), 0.1), mats.gunmetal)
  add(cab, rbox(2.2, 0.22, 0.3, 0.05), mats.interior, [0, 4.0, -2.55])
  for (const s of [-1, 1]) {
    add(cab, rbox(0.3, 0.5, 0.34, 0.06), mats.interior, [s * 1.1, 3.85, -2.55])
    add(cab, rbox(0.5, 0.12, 0.7, 0.04), mats.gunmetal, [s * 0.6, 2.4, -3.5], [0.35, 0, 0]) // pedals
  }
  const wire = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(-2.6, 2.3, -4), new V(-2.2, 2.6, -2.5), new V(-2.4, 2.4, -0.5), new V(-2.0, 2.3, 1.8)]), 24, 0.06, 5)
  geos.push(wire)
  cab.add(new THREE.Mesh(wire, mats.gunmetal))

  // ---------------------------------------------------------------- underside: rails, cross-members, pipes, fasteners
  const under = new THREE.Group()
  root.add(under)
  for (const x of [-2.3, 2.3]) add(under, rbox(0.55, 0.45, 17, 0.08), mats.gunmetal, [x, 1.15, -1.6])
  for (const z of [-7.5, -3.2, 1.2, 4.6]) add(under, rbox(10.8, 0.4, 0.7, 0.08), mats.gunmetal, [0, 1.12, z])
  add(under, rbox(3.4, 0.2, 5.5, 0.06), mats.interior, [0, 1.1, -1.6])
  const pipe = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(-1.1, 1.1, -9), new V(-1.0, 1.0, -4), new V(-1.4, 1.05, 2), new V(-1.2, 1.1, 5)]), 24, 0.12, 6)
  geos.push(pipe)
  under.add(new THREE.Mesh(pipe, mats.steel))
  const nuts: THREE.Matrix4[] = []
  for (const x of [-2.3, 2.3]) for (let i = 0; i < 9; i++) nuts.push(place(x, 0.9, -9 + i * 1.9))
  instanced(under, new THREE.CylinderGeometry(0.14, 0.14, 0.1, 6), mats.steel, nuts)

  // ---------------------------------------------------------------- lights
  const spots: THREE.SpotLight[] = []
  const flareTex = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grd.addColorStop(0, 'rgba(255,255,255,1)')
    grd.addColorStop(0.25, 'rgba(210,235,255,0.7)')
    grd.addColorStop(1, 'rgba(160,210,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  })()
  const flare = new THREE.SpriteMaterial({ map: flareTex, color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  for (const s of [-1, 1]) {
    // on the front cheek, level with the tops of the tyres, so the lamps show from the front and from above
    const z = -8.4
    const p = facePoint(z, 0.55, 2, s)
    const n = faceNormal(z, 0.55, 2, s)
    const fwd = new V(s * 0.1, 0.06, -1).normalize()
    const hz = new V(0, 1, 0).cross(fwd).normalize()
    const hy = fwd.clone().cross(hz)
    const centre = p.clone().addScaledVector(n, 0.2).addScaledVector(fwd, 0.25)
    const lamp = new THREE.Group()
    lamp.applyMatrix4(new THREE.Matrix4().makeBasis(hz, hy, fwd).setPosition(centre))
    root.add(lamp)
    add(lamp, rbox(2.7, 1.1, 0.7, 0.1), mats.armor2, [0, 0, 0]).name = 'HeadlightHousing'
    add(lamp, new THREE.BoxGeometry(2.3, 0.75, 0.1), mats.interior, [0, 0, 0.33]) // the recess
    const leds: THREE.Matrix4[] = []
    for (let i = 0; i < 4; i++) leds.push(place(-0.84 + i * 0.56, 0, 0.4))
    instanced(lamp, new THREE.BoxGeometry(0.44, 0.4, 0.14), mats.head, leds).name = 'HeadlightLEDs'
    add(lamp, new THREE.PlaneGeometry(2.2, 0.68), mats.glass, [0, 0, 0.48])
    const sprite = new THREE.Sprite(flare)
    sprite.position.set(0, 0, 0.7)
    sprite.scale.set(4.2, 3.0, 1)
    lamp.add(sprite)
    const sp = new THREE.SpotLight(COLORS.headlight, 0, 6, 0.8, 0.7, 2)
    sp.position.copy(centre).addScaledVector(fwd, 0.6)
    sp.target.position.copy(centre).addScaledVector(fwd, 12)
    root.add(sp, sp.target)
    spots.push(sp)
  }
  for (const [x, y, z] of frontLamp) {
    add(root, new THREE.CylinderGeometry(0.34, 0.34, 0.18, 16), mats.rim, [x, y, z], [Math.PI / 2, 0, 0])
    add(root, new THREE.CircleGeometry(0.24, 16), mats.aux, [x, y, z - 0.1], [0, Math.PI, 0]).name = 'AuxLamp'
  }
  const turbineLight = new THREE.PointLight(COLORS.turbine, 0, 4, 2)
  turbineLight.position.set(0, 3.4, zEnd + 1.2)
  root.add(turbineLight)
  const dashLight = new THREE.PointLight(COLORS.dash, 0, 2, 2)
  dashLight.position.set(0, 4.8, -3)
  root.add(dashLight)

  // ---------------------------------------------------------------- exhaust mist
  const mist = makeMist(new V(0, 3.4, zEnd + 0.4))
  root.add(mist.points)

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name === '') o.name = 'TumblerPart'
  })

  return {
    root,
    wheels,
    hatch: swing,
    fins,
    rotor,
    mats,
    spots,
    flare,
    turbineLight,
    dashLight,
    mist,
    dispose() {
      geos.forEach((g) => g.dispose())
      mist.dispose()
      mats.dispose()
      flare.dispose()
      flareTex.dispose()
    },
  }
}
