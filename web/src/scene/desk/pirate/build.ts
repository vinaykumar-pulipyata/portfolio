// Builds everything for the pirate-ship display (geometry, materials, buffers) in one place, so the component only has to
// show it and move it. Nothing here touches React. Units are the display's own: the glass case is 5.5 wide, 4.6 tall, 2.8 deep.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded } from '../../shared/canvas'
import { buildShip, flagGeometry, sailGeometry, type PartKey } from './shipParts'
import { brassTexture, flagTexture, plankTexture, plaqueTexture, ropeTexture, sailTexture, spartexture, walnutTexture } from './textures'
import { INNER, TANK } from './waves'

export const SHIP_SCALE = 0.7 // the ship, to fit under the lid with its masts and sit in the case with room to rock
export const BASE_H = 0.45
export const FEET_H = 0.07

const SX = 88 // the gel's surface grid
const SZ = 44
const ROWS = 10 // rows up each wall of gel

/** A rounded rectangle ring lying flat (in x and z), `h` tall, from y0 up. */
function flatRing(outerX: number, outerZ: number, innerX: number, innerZ: number, h: number, r: number): THREE.BufferGeometry {
  const rr = (p: THREE.Path, w: number, d: number, rad: number) => {
    const x = -w / 2
    const y = -d / 2
    p.moveTo(x + rad, y)
    p.lineTo(-x - rad, y)
    p.absarc(-x - rad, y + rad, rad, -Math.PI / 2, 0, false)
    p.lineTo(-x, -y - rad)
    p.absarc(-x - rad, -y - rad, rad, 0, Math.PI / 2, false)
    p.lineTo(x + rad, -y)
    p.absarc(x + rad, -y - rad, rad, Math.PI / 2, Math.PI, false)
    p.lineTo(x, y + rad)
    p.absarc(x + rad, y + rad, rad, Math.PI, Math.PI * 1.5, false)
  }
  const s = new THREE.Shape()
  rr(s, outerX, outerZ, r)
  if (innerX > 0) {
    const hole = new THREE.Path()
    rr(hole, innerX, innerZ, Math.max(0.01, r * 0.6))
    s.holes.push(hole)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 })
  g.rotateX(-Math.PI / 2) // extrude up
  return g
}

export function build(env: THREE.Texture) {
  const dispose: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => {
    dispose.push(x)
    return x
  }

  // ---------------------------------------------------------------- textures
  const walnut = walnutTexture()
  walnut.map.repeat.set(2, 1)
  walnut.bump.repeat.set(2, 1)
  const brass = brassTexture()
  const plaque = plaqueTexture()
  const hullTex = plankTexture({ rows: 4, base: [86, 56, 32], vary: 0.55, seed: 3, nails: true })
  const deckTex = plankTexture({ rows: 4, base: [150, 112, 70], vary: 0.4, seed: 8 })
  const oakTex = plankTexture({ rows: 3, base: [132, 98, 62], vary: 0.4, seed: 12, nails: true, size: 256 })
  const spar = spartexture(21, [58, 38, 22])
  const sail = sailTexture()
  const rope = ropeTexture()
  const flag = flagTexture()
  for (const m of [walnut, brass, plaque, hullTex, deckTex, oakTex, spar, sail, rope]) {
    keep(m.map)
    keep(m.bump)
  }
  keep(flag)
  brass.map.repeat.set(1, 1)

  // ---------------------------------------------------------------- materials
  const mat = {
    walnut: keep(new THREE.MeshPhysicalMaterial({ map: walnut.map, bumpMap: walnut.bump, bumpScale: 1.2, roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28, envMap: env, envMapIntensity: 0.7 })),
    brass: keep(new THREE.MeshPhysicalMaterial({ map: brass.map, bumpMap: brass.bump, bumpScale: 0.6, color: '#ffffff', roughness: 0.28, metalness: 0.92, envMap: env, envMapIntensity: 1.3 })),
    plaque: keep(new THREE.MeshPhysicalMaterial({ map: plaque.map, bumpMap: plaque.bump, bumpScale: 1.5, roughness: 0.4, metalness: 0.55, envMap: env, envMapIntensity: 0.8 })),
    felt: keep(new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.95, metalness: 0 })),
    glass: keep(new THREE.MeshPhysicalMaterial({ color: '#e6f6f2', transparent: true, opacity: 0.17, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.47, envMap: env, envMapIntensity: 2, depthWrite: false })),
    glassEdge: keep(new THREE.LineBasicMaterial({ color: '#8fe6d4', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })),
    scratch: keep(new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, depthWrite: false })),
    droplet: keep(new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, roughness: 0.02, clearcoat: 1, envMap: env, envMapIntensity: 2.2, depthWrite: false })),
    bubble: keep(new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.38, roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env, envMapIntensity: 2.4, depthWrite: false })),
    gelWall: keep(new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, opacity: 0.74, roughness: 0.1, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.08, side: THREE.DoubleSide, envMap: env, envMapIntensity: 1.1, depthWrite: false })),
    gelSurface: keep(new THREE.MeshPhysicalMaterial({ color: '#2fc4d0', transparent: true, opacity: 0.88, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide, envMap: env, envMapIntensity: 1.8, depthWrite: false })),
    caustic: keep(
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `
          precision highp float;
          uniform float uTime;
          varying vec2 vUv;
          float layer(vec2 p, float t) {
            float v = 0.0;
            for (int i = 0; i < 4; i++) {
              p = p * 1.55 + vec2(sin(p.y * 1.7 + t * 0.6), cos(p.x * 1.3 - t * 0.5));
              v += abs(sin(p.x * 3.1) * sin(p.y * 2.7));
            }
            return pow(v / 4.0, 2.6);
          }
          void main() {
            vec2 p = vUv * vec2(5.5, 2.8);
            float c = layer(p, uTime) + 0.6 * layer(p * 1.3 + 4.0, -uTime * 0.8);
            float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
            gl_FragColor = vec4(vec3(0.55, 0.95, 1.0) * c * 0.9, c * 0.55 * edge);
          }`,
      }),
    ),
    // the ship
    hull: keep(new THREE.MeshStandardMaterial({ map: hullTex.map, bumpMap: hullTex.bump, bumpScale: 1.6, vertexColors: true, roughness: 0.7, metalness: 0, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.5 })),
    deck: keep(new THREE.MeshStandardMaterial({ map: deckTex.map, bumpMap: deckTex.bump, bumpScale: 1.6, roughness: 0.75, metalness: 0, envMap: env, envMapIntensity: 0.4 })),
    wood: keep(new THREE.MeshStandardMaterial({ map: spar.map, bumpMap: spar.bump, bumpScale: 1.4, roughness: 0.62, metalness: 0, envMap: env, envMapIntensity: 0.5 })),
    oak: keep(new THREE.MeshStandardMaterial({ map: oakTex.map, bumpMap: oakTex.bump, bumpScale: 1.4, roughness: 0.78, metalness: 0, envMap: env, envMapIntensity: 0.4 })),
    shipBrass: keep(new THREE.MeshStandardMaterial({ map: brass.map, color: '#d9b45a', roughness: 0.32, metalness: 0.92, envMap: env, envMapIntensity: 1.2 })),
    iron: keep(new THREE.MeshStandardMaterial({ color: '#2a2b2f', roughness: 0.46, metalness: 0.85, envMap: env, envMapIntensity: 0.9 })),
    rope: keep(new THREE.MeshStandardMaterial({ map: rope.map, bumpMap: rope.bump, bumpScale: 1, roughness: 0.92, metalness: 0, envMap: env, envMapIntensity: 0.3 })),
    shipGlass: keep(new THREE.MeshStandardMaterial({ color: '#17212c', roughness: 0.08, metalness: 0.4, emissive: new THREE.Color('#ffb86a'), emissiveIntensity: 0.22, side: THREE.DoubleSide, envMap: env, envMapIntensity: 1.2 })),
    lantern: keep(new THREE.MeshBasicMaterial({ color: '#ffc874', toneMapped: false })),
    sail: keep(new THREE.MeshStandardMaterial({ map: sail.map, bumpMap: sail.bump, bumpScale: 0.8, roughness: 0.96, metalness: 0, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.25 })),
    flag: keep(new THREE.MeshStandardMaterial({ map: flag, roughness: 0.9, side: THREE.DoubleSide })),
  }
  const partMat: Record<PartKey, THREE.Material> = { hull: mat.hull, deck: mat.deck, wood: mat.wood, oak: mat.oak, brass: mat.shipBrass, iron: mat.iron, rope: mat.rope, glass: mat.shipGlass }

  // ---------------------------------------------------------------- the base
  const baseGeos = {
    slab: keep(new RoundedBoxGeometry(6.1, 0.34, 3.4, 4, 0.06)),
    plinth: keep(new RoundedBoxGeometry(5.8, 0.11, 3.1, 3, 0.03)),
    trim: keep(flatRing(5.88, 3.18, 5.77, 3.07, 0.022, 0.05)),
    groove: keep(flatRing(5.64, 2.94, 5.38, 2.68, 0.008, 0.05)),
    foot: keep(new THREE.LatheGeometry([[0, 0], [0.11, 0], [0.13, 0.015], [0.13, 0.055], [0.1, FEET_H], [0, FEET_H]].map(([x, y]) => new THREE.Vector2(x, y)), 20)),
    screw: keep(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 14)),
    slot: keep(new THREE.BoxGeometry(0.05, 0.016, 0.01)),
    plaqueBody: keep(new RoundedBoxGeometry(1.74, 0.34, 0.04, 3, 0.012)),
    plaqueFace: keep(new THREE.PlaneGeometry(1.64, 0.3)),
    plaqueScrew: keep(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 10)),
  }

  // ---------------------------------------------------------------- the glass case
  const panels = [
    { size: [5.5, 4.48, 0.12], pos: [0, 2.24, TANK.d / 2 - 0.06] },
    { size: [5.5, 4.48, 0.12], pos: [0, 2.24, -TANK.d / 2 + 0.06] },
    { size: [0.12, 4.48, 2.56], pos: [-TANK.w / 2 + 0.06, 2.24, 0] },
    { size: [0.12, 4.48, 2.56], pos: [TANK.w / 2 - 0.06, 2.24, 0] },
    { size: [5.5, 0.12, 2.8], pos: [0, TANK.h - 0.06, 0] },
  ].map((p) => {
    const geo = keep(new RoundedBoxGeometry(p.size[0], p.size[1], p.size[2], 3, 0.018))
    const edges = keep(new THREE.EdgesGeometry(geo, 30))
    return { geo, edges, pos: p.pos as [number, number, number] }
  })
  // a few faint scratches on the front pane
  const rand = seeded(404)
  const scratchPts: number[] = []
  for (let i = 0; i < 7; i++) {
    const x = (rand() - 0.5) * 4.6
    const y = 0.8 + rand() * 3.2
    const a = (rand() - 0.5) * 1.4
    const len = 0.12 + rand() * 0.35
    scratchPts.push(x, y, TANK.d / 2 + 0.001, x + Math.cos(a) * len, y + Math.sin(a) * len, TANK.d / 2 + 0.001)
  }
  const scratches = keep(new THREE.BufferGeometry())
  scratches.setAttribute('position', new THREE.Float32BufferAttribute(scratchPts, 3))

  // ---------------------------------------------------------------- the gel
  const iw = INNER.w - 0.012
  const id = INNER.d - 0.012
  const surface = keep(new THREE.PlaneGeometry(iw, id, SX, SZ))
  surface.rotateX(-Math.PI / 2)
  const surfaceXZ = new Float32Array((SX + 1) * (SZ + 1) * 2)
  {
    const p = surface.attributes.position
    for (let i = 0; i < p.count; i++) {
      surfaceXZ[i * 2] = p.getX(i)
      surfaceXZ[i * 2 + 1] = p.getZ(i)
    }
  }
  // four walls of gel, each a grid whose top edge follows the surface
  const walls = [
    { cols: SX, at: (c: number) => [-iw / 2 + (iw * c) / SX, id / 2] as [number, number], n: [0, 0, -1] },
    { cols: SX, at: (c: number) => [-iw / 2 + (iw * c) / SX, -id / 2] as [number, number], n: [0, 0, 1] },
    { cols: SZ, at: (c: number) => [-iw / 2, -id / 2 + (id * c) / SZ] as [number, number], n: [1, 0, 0] },
    { cols: SZ, at: (c: number) => [iw / 2, -id / 2 + (id * c) / SZ] as [number, number], n: [-1, 0, 0] },
  ]
  const wallCount = walls.reduce((s, w) => s + (w.cols + 1) * (ROWS + 1), 0)
  const wallPos = new Float32Array(wallCount * 3)
  const wallNor = new Float32Array(wallCount * 3)
  const wallCol = new Float32Array(wallCount * 3)
  const wallXZ = new Float32Array(wallCount * 2)
  const wallRow = new Float32Array(wallCount)
  const wallIdx: number[] = []
  {
    const top = new THREE.Color('#1fb6c4') // turquoise at the surface ...
    const deep = new THREE.Color('#032a52') // ... down to a deep ocean blue
    const c = new THREE.Color()
    let v = 0
    for (const w of walls) {
      const start = v
      for (let col = 0; col <= w.cols; col++) {
        const [x, z] = w.at(col)
        for (let r = 0; r <= ROWS; r++) {
          const f = r / ROWS
          wallXZ[v * 2] = x
          wallXZ[v * 2 + 1] = z
          wallRow[v] = f
          wallPos[v * 3] = x
          wallPos[v * 3 + 2] = z
          wallNor.set(w.n, v * 3)
          c.copy(deep).lerp(top, Math.pow(f, 1.4))
          wallCol[v * 3] = c.r
          wallCol[v * 3 + 1] = c.g
          wallCol[v * 3 + 2] = c.b
          v++
        }
      }
      for (let col = 0; col < w.cols; col++) {
        for (let r = 0; r < ROWS; r++) {
          const a = start + col * (ROWS + 1) + r
          const b = a + 1
          const cc = a + ROWS + 1
          const d = cc + 1
          wallIdx.push(a, cc, b, b, cc, d)
        }
      }
    }
  }
  const gelWalls = keep(new THREE.BufferGeometry())
  gelWalls.setAttribute('position', new THREE.BufferAttribute(wallPos, 3))
  gelWalls.setAttribute('normal', new THREE.BufferAttribute(wallNor, 3))
  gelWalls.setAttribute('color', new THREE.BufferAttribute(wallCol, 3))
  gelWalls.setIndex(wallIdx)
  const gelFloor = keep(new THREE.PlaneGeometry(iw, id))
  gelFloor.rotateX(-Math.PI / 2)
  const floorMat = keep(new THREE.MeshStandardMaterial({ color: '#042a4e', roughness: 0.5, metalness: 0.2, envMap: env, envMapIntensity: 0.5 }))

  // ---------------------------------------------------------------- the ship
  const ship = buildShip()
  const shipMeshes = Object.entries(ship.parts).map(([key, geo]) => {
    keep(geo)
    return { key: key as PartKey, geo, material: partMat[key as PartKey] }
  })
  const sails = ship.sails.map((spec) => ({ spec, geo: keep(sailGeometry(spec)) }))
  const flagGeo = keep(flagGeometry(ship.flag))
  const lanternGeo = keep(new THREE.SphereGeometry(0.026, 10, 8))

  // ---------------------------------------------------------------- bubbles and droplets
  const foam = Array.from({ length: 300 }, () => ({
    x: (rand() - 0.5) * (iw - 0.2),
    z: (rand() - 0.5) * (id - 0.2),
    size: Math.pow(rand(), 2.4) * 0.05 + 0.009,
    speed: 0.05 + rand() * 0.07,
    phase: rand(),
    kind: 0,
    y0: 0,
    rise: 0,
  }))
  const suspended = Array.from({ length: 70 }, () => ({
    x: (rand() - 0.5) * (iw - 0.3),
    z: (rand() - 0.5) * (id - 0.3),
    size: Math.pow(rand(), 2) * 0.034 + 0.008,
    speed: 0,
    phase: rand(),
    kind: 1,
    y0: rand() * 1.2,
    rise: 0.025 + rand() * 0.05,
  }))
  const bubbles = [...foam, ...suspended]
  const bubbleGeo = keep(new THREE.SphereGeometry(1, 8, 6)) // 80 triangles, not 192: a bubble is a few pixels across
  const dropletGeo = keep(new THREE.SphereGeometry(1, 8, 6))
  const droplets = Array.from({ length: 46 }, () => {
    const front = rand() < 0.5
    return { x: (rand() - 0.5) * (iw - 0.3), y: 2.6 + rand() * 1.7, z: front ? id / 2 - 0.003 : -id / 2 + 0.003, r: 0.01 + rand() * rand() * 0.042 }
  })

  return {
    dispose: () => dispose.forEach((d) => d.dispose()),
    mat,
    baseGeos,
    panels,
    scratches,
    gel: { surface, surfaceXZ, walls: gelWalls, wallXZ, wallRow, wallPos, floor: gelFloor, floorMat },
    ship,
    shipMeshes,
    sails,
    flagGeo,
    lanternGeo,
    bubbles,
    bubbleGeo,
    dropletGeo,
    droplets,
    // the shaped pieces of the base that depend on the glass
    toCreased: toCreasedNormals,
  }
}
export type Display = ReturnType<typeof build>
