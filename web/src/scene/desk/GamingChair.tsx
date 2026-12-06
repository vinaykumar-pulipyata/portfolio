import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { canvas, seeded } from '../shared/canvas'
import { slab } from '../shared/slab'

// A racing-style gaming chair after the reference render (design-references/chair.png): black leather with
// crimson accents: red piping along the seams, red carbon-weave panels on the headrest and the back, a black
// five-star base with red tips and red caster rims, flat 2D armrests. About 125 cm tall (1 unit = 100 mm).
// Local frame: it faces +z, its origin is on the floor under the gas lift.

const RED = '#c4122f'

/** The silhouette of the backrest: wide shoulder wings, a narrower waist, a rounded top. `k` scales it, `y0` lifts it. */
function backOutline(k: number, y0: number): THREE.Shape {
  const P = (x: number, y: number): [number, number] => [x * k, y0 + y * k]
  const s = new THREE.Shape()
  s.moveTo(...P(-2.0, 0))
  s.lineTo(...P(2.0, 0))
  s.quadraticCurveTo(...P(2.6, 1.2), ...P(2.2, 2.6))
  s.quadraticCurveTo(...P(2.0, 3.6), ...P(2.7, 5.0))
  s.quadraticCurveTo(...P(2.95, 6.4), ...P(2.3, 7.4))
  s.quadraticCurveTo(...P(1.9, 7.9), ...P(1.2, 7.9))
  s.lineTo(...P(-1.2, 7.9))
  s.quadraticCurveTo(...P(-1.9, 7.9), ...P(-2.3, 7.4))
  s.quadraticCurveTo(...P(-2.95, 6.4), ...P(-2.7, 5.0))
  s.quadraticCurveTo(...P(-2.0, 3.6), ...P(-2.2, 2.6))
  s.quadraticCurveTo(...P(-2.6, 1.2), ...P(-2.0, 0))
  return s
}

/** A rounded polygon panel (used for the red insets): corners are rounded by the extrusion's bevel. */
function panel(pts: [number, number][], depth: number, bevel: number): THREE.BufferGeometry {
  const s = new THREE.Shape()
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)))
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 })
  return toCreasedNormals(g, 0.7)
}

/** Leather: a fine pebbled grain, used as a bump map. */
function leatherGrain(): THREE.CanvasTexture {
  const c = canvas(128, 128)
  const ctx = c.getContext('2d')!
  const rand = seeded(17)
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 900; i++) {
    const r = 1.2 + rand() * 2
    const v = 105 + Math.floor(rand() * 50)
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`
    ctx.beginPath()
    ctx.arc(rand() * 128, rand() * 128, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(6, 6)
  return t
}

/** The red carbon-fibre look: a fine diagonal twill in two reds. Colour data (sRGB). */
function carbonTwill(): THREE.CanvasTexture {
  const c = canvas(128, 128)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#9d0f27'
  ctx.fillRect(0, 0, 128, 128)
  for (let i = -128; i < 256; i += 6) {
    ctx.strokeStyle = 'rgba(224,50,72,0.55)'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i + 128, 128)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(60,0,10,0.45)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(i + 3, 0)
    ctx.lineTo(i + 131, 128)
    ctx.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(3, 3)
  t.anisotropy = 8
  return t
}

/** A closed piping tube along a polyline in the xy plane at depth z. */
function piping(points: THREE.Vector2[], z: number, radius: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p.x, p.y, z)), true, 'centripetal')
  return new THREE.TubeGeometry(curve, points.length * 2, radius, 8, true)
}

export default function GamingChair({ env, position, yaw }: { env: THREE.Texture; position: [number, number, number]; yaw: number }) {
  const stuff = useMemo(() => {
    const grain = leatherGrain()
    const carbon = carbonTwill()
    const back = new THREE.ExtrudeGeometry(backOutline(1, 0), { depth: 0.8, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.25, bevelSegments: 5, curveSegments: 24 })
    back.translate(0, 0, -0.4)
    // the red seam piping: along the front edge of the backrest, and round the seat
    const backPipe = piping(backOutline(0.93, 0.2).getPoints(14), 0.67, 0.045)
    const seatPts: THREE.Vector2[] = []
    {
      const w = 2.45
      const d = 2.35
      const r = 0.9
      const corner = (cx: number, cz: number, a0: number) => {
        for (let i = 0; i <= 6; i++) {
          const a = a0 + (i / 6) * (Math.PI / 2)
          seatPts.push(new THREE.Vector2(cx + Math.cos(a) * r, cz + Math.sin(a) * r))
        }
      }
      corner(w - r, d - r, 0)
      corner(-(w - r), d - r, Math.PI / 2)
      corner(-(w - r), -(d - r), Math.PI)
      corner(w - r, -(d - r), Math.PI * 1.5)
    }
    const seatCurve = new THREE.CatmullRomCurve3(seatPts.map((p) => new THREE.Vector3(p.x, 0, p.y)), true, 'centripetal')
    return {
      back: toCreasedNormals(back, 0.8),
      backPipe,
      seatPipe: new THREE.TubeGeometry(seatCurve, 80, 0.045, 8, true),
      seat: slab({ w: 5.4, d: 5.2, h: 0.95, radius: 1.1, bevel: 0.3 }),
      bolster: slab({ w: 0.95, d: 3.8, h: 0.5, radius: 0.4, bevel: 0.16 }),
      seam: new THREE.BoxGeometry(0.04, 0.03, 4.4),
      mech: new RoundedBoxGeometry(2.9, 0.5, 3.1, 3, 0.14),
      lift: new THREE.CylinderGeometry(0.26, 0.32, 2.6, 24),
      cover: new THREE.CylinderGeometry(0.34, 0.4, 1.2, 24),
      leg: new RoundedBoxGeometry(0.42, 0.26, 3.5, 3, 0.1),
      tip: new RoundedBoxGeometry(0.44, 0.28, 0.7, 2, 0.08),
      yoke: new THREE.CylinderGeometry(0.09, 0.09, 0.32, 12),
      tire: new THREE.CylinderGeometry(0.26, 0.26, 0.26, 20),
      rim: new THREE.CylinderGeometry(0.19, 0.19, 0.285, 20),
      knob: new THREE.CylinderGeometry(0.07, 0.07, 0.4, 12),
      // headrest and back inserts: red panels set into black pads
      headPad: new RoundedBoxGeometry(3.1, 1.7, 0.8, 4, 0.36),
      headRed: panel([[-0.95, -0.5], [0.95, -0.5], [0.8, 0.5], [-0.8, 0.5]], 0.06, 0.1),
      lumbarPad: new RoundedBoxGeometry(3.3, 2.5, 0.7, 4, 0.3),
      lumbarRed: panel([[-1.15, 0.8], [1.15, 0.8], [0.8, -0.8], [-0.8, -0.8]], 0.06, 0.1),
      lowerRed: panel([[-1.0, -1.7], [1.0, -1.7], [1.0, 1.7], [-1.0, 1.7]], 0.05, 0.12),
      slot: panel([[-1.1, -0.28], [1.1, -0.28], [1.1, 0.28], [-1.1, 0.28]], 0.02, 0.08),
      // flat 2D armrests: a post and a wide black pad
      armPost: new RoundedBoxGeometry(0.34, 1.9, 0.5, 3, 0.09),
      armPad: new RoundedBoxGeometry(0.9, 0.3, 2.9, 3, 0.13),
      grain,
      carbon,
      leather: new THREE.MeshPhysicalMaterial({ color: '#131315', roughness: 0.5, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.45, bumpMap: grain, bumpScale: 0.7, envMap: env, envMapIntensity: 0.55 }),
      red: new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: carbon, bumpMap: carbon, bumpScale: 0.5, roughness: 0.4, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.3, envMap: env, envMapIntensity: 0.5 }),
      pipe: new THREE.MeshStandardMaterial({ color: RED, roughness: 0.45, metalness: 0 }),
      redPlastic: new THREE.MeshStandardMaterial({ color: RED, roughness: 0.4, metalness: 0.1, envMap: env, envMapIntensity: 0.6 }),
      dark: new THREE.MeshStandardMaterial({ color: '#0f0f11', roughness: 0.45, metalness: 0.4, envMap: env, envMapIntensity: 0.7 }),
      seamMat: new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.8 }),
      rubber: new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 0.85 }),
    }
  }, [env])
  useEffect(() => () => {
    stuff.grain.dispose()
    stuff.carbon.dispose()
    Object.values(stuff).forEach((x) => {
      if (x instanceof THREE.BufferGeometry || x instanceof THREE.Material) x.dispose()
    })
  }, [stuff])

  const SEAT_Y = 3.75 // underside of the seat cushion
  const SEAT_TOP = SEAT_Y + 0.95
  return (
    <group name="GamingChair" position={position} rotation={[0, yaw, 0]}>
      {/* five-star base: black legs with red tips, black casters with red rims */}
      {[0, 1, 2, 3, 4].map((k) => {
        const a = (k * 2 * Math.PI) / 5 + 0.3
        const c = Math.cos(a)
        const s = Math.sin(a)
        return (
          <group key={k}>
            <mesh geometry={stuff.leg} material={stuff.dark} position={[c * 1.7, 0.62, s * 1.7]} rotation={[0, Math.PI / 2 - a, 0]} castShadow />
            <mesh geometry={stuff.tip} material={stuff.redPlastic} position={[c * 3.1, 0.64, s * 3.1]} rotation={[0, Math.PI / 2 - a, 0]} />
            <mesh geometry={stuff.yoke} material={stuff.dark} position={[c * 3.35, 0.47, s * 3.35]} />
            <group position={[c * 3.35, 0.26, s * 3.35]} rotation={[0, -a, 0]}>
              <mesh geometry={stuff.tire} material={stuff.rubber} rotation={[Math.PI / 2, 0, 0]} castShadow />
              <mesh geometry={stuff.rim} material={stuff.redPlastic} rotation={[Math.PI / 2, 0, 0]} />
            </group>
          </group>
        )
      })}
      <mesh geometry={stuff.lift} material={stuff.dark} position={[0, 1.9, 0]} castShadow />
      <mesh geometry={stuff.cover} material={stuff.dark} position={[0, 3.0, 0]} castShadow />
      <mesh geometry={stuff.mech} material={stuff.dark} position={[0, 3.5, 0]} castShadow />
      <mesh geometry={stuff.knob} material={stuff.redPlastic} position={[1.55, 3.45, 0.6]} rotation={[0, 0, Math.PI / 2]} />

      {/* the upholstery is slimmer than the base: a narrower seat and back, flatter cushions */}
      <group scale={[0.8, 1, 0.9]}>
      {/* seat: black leather with side bolsters, a centre seam and red piping round the top edge */}
      <mesh name="Seat" geometry={stuff.seat} material={stuff.leather} position={[0, SEAT_Y, 0.1]} castShadow receiveShadow />
      {[-2.2, 2.2].map((x) => (
        <mesh key={x} geometry={stuff.bolster} material={stuff.leather} position={[x, SEAT_TOP - 0.08, 0.35]} castShadow />
      ))}
      <mesh geometry={stuff.seam} material={stuff.seamMat} position={[0, SEAT_TOP + 0.005, 0.1]} />
      <mesh geometry={stuff.seatPipe} material={stuff.pipe} position={[0, SEAT_TOP - 0.12, 0.1]} />

      {/* backrest: black leather wings, red piping, a slot above the shoulders, a headrest and two red carbon panels */}
      <group position={[0, SEAT_Y + 0.55, -2.35]} rotation={[-0.2, 0, 0]}>
        <mesh name="Backrest" geometry={stuff.back} material={stuff.leather} castShadow receiveShadow />
        <mesh geometry={stuff.backPipe} material={stuff.pipe} />
        <mesh geometry={stuff.lowerRed} material={stuff.red} position={[0, 1.9, 0.62]} />
        <mesh geometry={stuff.lumbarPad} material={stuff.leather} position={[0, 4.35, 0.78]} castShadow />
        <mesh geometry={stuff.lumbarRed} material={stuff.red} position={[0, 4.55, 1.12]} />
        <mesh geometry={stuff.slot} material={stuff.seamMat} position={[0, 6.0, 0.66]} />
        <mesh geometry={stuff.headPad} material={stuff.leather} position={[0, 7.25, 0.62]} castShadow />
        <mesh geometry={stuff.headRed} material={stuff.red} position={[0, 7.3, 1.0]} />
      </group>

      {/* flat armrests */}
      {[-3.15, 3.15].map((x) => (
        <group key={x}>
          <mesh geometry={stuff.armPost} material={stuff.dark} position={[x, SEAT_TOP + 0.5, -0.2]} castShadow />
          <mesh geometry={stuff.armPad} material={stuff.leather} position={[x, SEAT_TOP + 1.55, 0.15]} castShadow />
        </group>
      ))}
      </group>
    </group>
  )
}
