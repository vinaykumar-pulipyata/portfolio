import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { canvas, seeded } from '../shared/canvas'
import { lathe } from '../shared/lathe'

/**
 * One sword-shaped leaf. Local frame: it grows along +y, its face looks along +z, and `bend` curves the
 * tip toward +z (outward, once the leaf is placed). The blade is folded along its midrib, its edges ripple
 * a little, and it tapers to a point.
 */
function blade({ len, width, thick, bend, twist, fold }: { len: number; width: number; thick: number; bend: number; twist: number; fold: number }): THREE.BufferGeometry {
  const T = 36
  const S = 10
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const widthAt = (t: number) => {
    if (t < 0.3) return width * (0.62 + 0.38 * Math.sin((t / 0.3) * (Math.PI / 2))) // narrow at the base, widest about a third up
    const k = (t - 0.3) / 0.7
    return width * Math.pow(Math.max(0, 1 - k * k), 0.7)
  }
  for (const side of [1, -1]) {
    const base = pos.length / 3
    for (let i = 0; i <= T; i++) {
      const t = i / T
      const w = widthAt(t)
      const ang = twist * t
      for (let j = 0; j <= S; j++) {
        const s = (j / S) * 2 - 1
        const edge = Math.abs(s)
        const lx = (s * w) / 2
        const lz =
          side * thick * (1 - s * s) * (1 - 0.55 * t) + // the lens-shaped section
          fold * w * (edge - 0.3) * Math.min(1, t * 4) + // folded along the midrib: the edges lift toward the face
          0.011 * edge * edge * Math.sin(t * 22 + s * 3) * Math.min(1, t * 3) + // a slight ripple at the edge
          bend * t * t * len * 0.32 // the tip curves outward
        const x = lx * Math.cos(ang) - lz * Math.sin(ang)
        const z = lx * Math.sin(ang) + lz * Math.cos(ang)
        pos.push(x, t * len - bend * t * t * len * 0.05, z)
        uv.push(0.5 + s / 2, (t * len) / 1.1)
      }
    }
    for (let i = 0; i < T; i++) {
      for (let j = 0; j < S; j++) {
        const a = base + i * (S + 1) + j
        const b = a + 1
        const c = a + (S + 1)
        const d = c + 1
        if (side > 0) idx.push(a, c, b, b, c, d)
        else idx.push(a, b, c, b, d, c)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/** Leaf skin: deep green with silvery-grey wavy cross-bands, a lighter midrib, and a crisp golden margin. */
function leafTexture(): THREE.CanvasTexture {
  const W = 192
  const H = 384
  const c = canvas(W, H)
  const ctx = c.getContext('2d')!
  const rand = seeded(41)
  // base: darker at the edges, a little lighter toward the middle
  const base = ctx.createLinearGradient(0, 0, W, 0)
  base.addColorStop(0, '#24402c')
  base.addColorStop(0.5, '#34593b')
  base.addColorStop(1, '#24402c')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, W, H)
  // fine lengthwise veins
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = rand() < 0.5 ? 'rgba(14,30,18,0.28)' : 'rgba(150,185,140,0.12)'
    ctx.lineWidth = 0.6 + rand() * 1.4
    const x = rand() * W
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + (rand() - 0.5) * 8, H)
    ctx.stroke()
  }
  // silvery wavy cross-bands, broken and uneven like the real thing
  for (let y = 4; y < H; y += 9 + rand() * 12) {
    const alpha = 0.22 + rand() * 0.26
    ctx.strokeStyle = `rgba(166,194,160,${alpha})`
    ctx.lineWidth = 1.5 + rand() * 4.5
    ctx.beginPath()
    let pen = false
    for (let x = 0; x <= W; x += 6) {
      const yy = y + Math.sin(x * 0.11 + y * 0.7) * 4 + Math.sin(x * 0.27 + y) * 1.6
      if (rand() < 0.07) pen = false
      if (!pen) {
        ctx.moveTo(x, yy)
        pen = true
      } else ctx.lineTo(x, yy)
    }
    ctx.stroke()
  }
  // small dark flecks
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = `rgba(16,34,20,${0.1 + rand() * 0.2})`
    ctx.fillRect(rand() * W, rand() * H, 1 + rand() * 2.5, 1 + rand() * 4)
  }
  // a faint lighter midrib
  const rib = ctx.createLinearGradient(W / 2 - 8, 0, W / 2 + 8, 0)
  rib.addColorStop(0, 'rgba(160,190,130,0)')
  rib.addColorStop(0.5, 'rgba(160,190,130,0.22)')
  rib.addColorStop(1, 'rgba(160,190,130,0)')
  ctx.fillStyle = rib
  ctx.fillRect(W / 2 - 8, 0, 16, H)
  // the golden margin on both edges, with a soft inner fade
  for (const edge of [0, 1]) {
    const w = 22
    const x0 = edge ? W : 0
    const g = ctx.createLinearGradient(x0, 0, edge ? W - w : w, 0)
    g.addColorStop(0, 'rgba(226,206,96,1)')
    g.addColorStop(0.3, 'rgba(206,196,92,0.92)')
    g.addColorStop(1, 'rgba(176,190,96,0)')
    ctx.fillStyle = g
    ctx.fillRect(edge ? W - w : 0, 0, w, H)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.ClampToEdgeWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

/** A snake plant in a matte ceramic pot: upright, sword-shaped leaves, the tallest in the middle. */
/** After a spray the leaves are wet: shinier and smoother, fading as they dry (a plain function: it mutates the shared material). */
function glisten(mat: THREE.MeshPhysicalMaterial, wet: number) {
  mat.roughness = 0.38 - 0.28 * wet
  mat.clearcoat = 0.35 + 0.65 * wet
  mat.envMapIntensity = 0.6 + 1.0 * wet
}

export default function SnakePlant({ env, position, wet }: { env: THREE.Texture; position: [number, number, number]; wet: RefObject<number> }) {
  const parts = useMemo(() => {
    const rand = seeded(9)
    const skin = leafTexture()
    const COUNT = 17
    const leaves = Array.from({ length: COUNT }, (_, i) => {
      const f = i / (COUNT - 1) // 0: the tall leaves in the middle, 1: the short ones at the rim
      const around = i * 2.399963 + rand() * 0.25 // golden angle: no two leaves line up
      const len = (3.05 - f * 1.55 + (rand() - 0.5) * 0.3) * 0.58 // leaves about 40% shorter than the original
      const r = 0.03 + f * 0.2 // outer leaves stand nearer the rim
      return {
        geo: blade({
          len,
          width: (0.3 + (1 - f) * 0.06 + rand() * 0.04) * 0.78,
          thick: 0.02,
          bend: 0.06 + f * 0.2 + rand() * 0.1, // the taller leaves are straighter, the outer ones arch outward
          twist: (rand() - 0.5) * 0.7,
          fold: 0.07 + rand() * 0.05,
        }),
        pos: [Math.cos(around) * r, 0.63, Math.sin(around) * r] as [number, number, number],
        yaw: Math.PI / 2 - around, // turns the leaf's outward side (+z) to face away from the middle
        lean: 0.03 + f * 0.13 + rand() * 0.04, // tilts it outward
      }
    })
    // pebbles over the soil
    const pebble = new THREE.IcosahedronGeometry(1, 1)
    return {
      skin,
      leaves,
      pebble,
      pot: lathe([[0, 0], [0.33, 0], [0.37, 0.03], [0.43, 0.2], [0.45, 0.58], [0.47, 0.62], [0.47, 0.68], [0.43, 0.68], [0.41, 0.64], [0, 0.64]]),
      saucer: lathe([[0, 0], [0.5, 0], [0.55, 0.02], [0.58, 0.06], [0.56, 0.065], [0.53, 0.04], [0, 0.04]]),
      rim: new THREE.TorusGeometry(0.455, 0.012, 10, 64),
      soil: new THREE.CircleGeometry(0.405, 40),
      ceramic: new THREE.MeshPhysicalMaterial({ color: '#f6f4ef', roughness: 0.4, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.35, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.45 }),
      brass: new THREE.MeshStandardMaterial({ color: '#b08d57', roughness: 0.3, metalness: 1, envMap: env, envMapIntensity: 1 }),
      dirt: new THREE.MeshStandardMaterial({ color: '#2a1f17', roughness: 1 }),
      stone: new THREE.MeshStandardMaterial({ color: '#8d877b', roughness: 0.85 }),
      leaf: new THREE.MeshPhysicalMaterial({ map: skin, roughness: 0.38, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.35, sheenColor: new THREE.Color('#c4dba6'), sheenRoughness: 0.5, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.6 }),
    }
  }, [env])

  useFrame(() => glisten(parts.leaf, wet.current))

  // scatter the pebbles once
  const stones = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = stones.current
    if (!mesh) return
    const rand = seeded(3)
    const m = new THREE.Matrix4()
    for (let i = 0; i < 46; i++) {
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand()) * 0.36
      const s = 0.025 + rand() * 0.03
      m.compose(new THREE.Vector3(Math.cos(a) * r, 0.635 + s * 0.2, Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3)), new THREE.Vector3(s * 1.2, s * 0.7, s))
      mesh.setMatrixAt(i, m)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [])

  useEffect(() => () => {
    parts.skin.dispose()
    parts.leaves.forEach((l) => l.geo.dispose())
    ;[parts.pot, parts.saucer, parts.rim, parts.soil, parts.pebble, parts.ceramic, parts.brass, parts.dirt, parts.stone, parts.leaf].forEach((x) => x.dispose())
  }, [parts])

  return (
    <group name="SnakePlant" position={position} scale={[1.15, 1.15, 1.15]}>
      <mesh name="Saucer" geometry={parts.saucer} material={parts.ceramic} />
      <group position={[0, 0.045, 0]}>
        {/* the pot does not take shadows: seventeen leaves would streak its lower half and make it look dirty */}
        <mesh name="Pot" geometry={parts.pot} material={parts.ceramic} castShadow />
        <mesh geometry={parts.rim} material={parts.brass} position={[0, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]} />
        <mesh name="Soil" geometry={parts.soil} material={parts.dirt} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.625, 0]} />
        <instancedMesh ref={stones} args={[parts.pebble, parts.stone, 46]} frustumCulled={false} />
        {parts.leaves.map((l, i) => (
          <group key={i} position={l.pos} rotation={[0, l.yaw, 0]}>
            <mesh name="Leaf" geometry={l.geo} material={parts.leaf} rotation={[l.lean, 0, 0]} castShadow receiveShadow />
          </group>
        ))}
      </group>
    </group>
  )
}
