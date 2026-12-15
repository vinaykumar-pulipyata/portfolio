import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { canvas, seeded } from '../scene/shared/canvas'
import { PIVOT_Y, STAND, TILT, WATCH_AT, YAW } from './deskPlacement'

/** Wood grain for the plinth: long fine streaks in a warm brown, used as the colour and as a faint bump. */
function woodTexture() {
  const rnd = seeded(31)
  const c = canvas(256, 256)
  const g = c.getContext('2d')!
  g.fillStyle = '#5b3a22'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 90; i++) {
    const y = rnd() * 256
    g.strokeStyle = `rgba(${rnd() > 0.5 ? '30,16,8' : '120,80,50'},${0.1 + rnd() * 0.18})`
    g.lineWidth = 0.6 + rnd() * 1.8
    g.beginPath()
    g.moveTo(0, y)
    g.bezierCurveTo(80, y + (rnd() - 0.5) * 8, 170, y + (rnd() - 0.5) * 8, 256, y + (rnd() - 0.5) * 6)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

/** A cheek: an upright plate with a rounded top, in the stand's side-on view (z across, y up). */
function cheekShape(halfZ: number, bottom: number, top: number) {
  const s = new THREE.Shape()
  s.moveTo(-halfZ, bottom)
  s.lineTo(halfZ, bottom)
  s.lineTo(halfZ, top - halfZ)
  s.absarc(0, top - halfZ, halfZ, 0, Math.PI, false)
  s.lineTo(-halfZ, bottom)
  return s
}

/**
 * The watch stand: a walnut plinth with a brass edge, and two brushed-steel cheeks, one each side of the bracelet, that hold a cream
 * cushion in the loop. The watch itself is not here (see DeskWatch), so it can leave the stand when you pick it up; the stand and the
 * cushion stay.
 */
export default function WatchStand() {
  const s = useMemo(() => {
    const wood = woodTexture()
    const { plinth, cushion, cheek } = STAND
    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape(cheek.halfZ, plinth.h - 0.01, PIVOT_Y + 0.07), { depth: cheek.t, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 20 })
    cheekGeo.rotateY(Math.PI / 2) // the outline's z runs across the stand, and the plate is thin in x
    cheekGeo.translate(-cheek.t / 2, 0, 0)
    const pillow = new THREE.CylinderGeometry(1, 1, 1, 56)
    pillow.rotateZ(Math.PI / 2) // its length runs across the watch
    const pin = new THREE.CylinderGeometry(0.022, 0.022, 0.05, 16)
    pin.rotateZ(Math.PI / 2)
    return {
      wood,
      plinth: new RoundedBoxGeometry(plinth.w, plinth.h, plinth.d, 3, 0.03),
      edge: new RoundedBoxGeometry(plinth.w - 0.06, 0.012, 0.012, 2, 0.004),
      cheek: cheekGeo,
      pillow,
      pin,
      woodMat: new THREE.MeshStandardMaterial({ map: wood, bumpMap: wood, bumpScale: 0.6, roughness: 0.5, metalness: 0.05 }),
      brass: new THREE.MeshStandardMaterial({ color: '#c9a45b', roughness: 0.3, metalness: 1 }),
      steel: new THREE.MeshStandardMaterial({ color: '#b9bec4', roughness: 0.32, metalness: 1 }),
      cream: new THREE.MeshStandardMaterial({ color: '#efe9db', roughness: 0.95 }),
      cushion,
    }
  }, [])
  useEffect(() => () => {
    s.wood.dispose()
    Object.values(s).forEach((x) => {
      if (x instanceof THREE.BufferGeometry || x instanceof THREE.Material) x.dispose()
    })
  }, [s])
  const { plinth, cushion, cheek } = STAND
  return (
    // the stand's frame: at the watch's spot on the desk and turned with it
    <group name="WatchStand" position={[WATCH_AT[0], 0, WATCH_AT[1]]} rotation={[0, YAW, 0]}>
      <mesh geometry={s.plinth} material={s.woodMat} position={[0, plinth.h / 2, plinth.z]} castShadow receiveShadow />
      <mesh geometry={s.edge} material={s.brass} position={[0, plinth.h - 0.003, plinth.z + plinth.d / 2 - 0.012]} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh geometry={s.cheek} material={s.steel} position={[side * cheek.x, 0, cushion.z]} castShadow />
          <mesh geometry={s.pin} material={s.brass} position={[side * (cheek.x - cheek.t / 2), PIVOT_Y, cushion.z]} />
        </group>
      ))}
      <mesh geometry={s.pillow} material={s.cream} position={[0, PIVOT_Y, cushion.z]} rotation={[-TILT, 0, 0]} scale={[cushion.half * 2, cushion.ry, cushion.rz]} castShadow receiveShadow />
    </group>
  )
}
