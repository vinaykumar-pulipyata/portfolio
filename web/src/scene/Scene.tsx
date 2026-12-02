import { useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Vector3, type Group, type PerspectiveCamera } from 'three'
import Laptop from './Laptop'
import { HINGE_Y, HINGE_Z, LID, OPEN_ANGLE, SCREEN } from './dims'

const LID_START = 0.6 // seconds: short beat on the closed laptop first
const LID_DUR = 1.4
const CAM_START = 1.6
const CAM_DUR = 2.2
const TOTAL = CAM_START + CAM_DUR

const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))


interface RigProps {
  opening: boolean
  onOpened: () => void
}

function Rig({ opening, onOpened }: RigProps) {
  const lid = useRef<Group>(null)
  const t0 = useRef<number | null>(null)
  const finished = useRef(false)
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const { camera, size } = useThree()

  const v = useMemo(() => {
    const startPos = new Vector3(0, 1.7, 5.4)
    const startLook = new Vector3(0, 0.3, 0)

    // Screen centre and normal once the lid is fully open
    const a = OPEN_ANGLE
    const ly = (LID.h / 2) * Math.cos(a) + (LID.d / 2) * Math.sin(a)
    const lz = -(LID.h / 2) * Math.sin(a) + (LID.d / 2) * Math.cos(a)
    const center = new Vector3(0, HINGE_Y + ly, HINGE_Z + lz)
    const normal = new Vector3(0, -Math.cos(a), Math.sin(a)).normalize()
    return { startPos, startLook, center, normal }
  }, [])

  // scratch vectors reused every frame (no per-frame allocation)
  const scratch = useRef({ pos: new Vector3(), look: new Vector3(), end: new Vector3() })

  useFrame((state) => {
    const { pos: tmpPos, look: tmpLook, end: endPos } = scratch.current
    const speed = reduced ? 4 : 1 // reduced motion: compress to ~0.8s, no sway

    // End camera: distance chosen so the screen covers the viewport
    const aspect = size.width / size.height
    const tan = Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360)
    const d = Math.min(SCREEN.h / (2 * tan), SCREEN.w / (2 * tan * aspect))
    endPos.copy(v.center).addScaledVector(v.normal, d)

    let lidP = 0
    let camP = 0
    if (opening) {
      if (t0.current === null) t0.current = state.clock.elapsedTime
      const t = (state.clock.elapsedTime - t0.current) * speed
      lidP = easeInOut(clamp01((t - LID_START) / LID_DUR))
      camP = easeInOut(clamp01((t - CAM_START) / CAM_DUR))
      if (t >= TOTAL && !finished.current) {
        finished.current = true
        onOpened()
      }
    }

    if (lid.current) lid.current.rotation.x = -OPEN_ANGLE * lidP

    // Idle sway before opening
    const sway = opening || reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.5) * 0.12
    tmpPos.lerpVectors(v.startPos, endPos, camP)
    tmpPos.x += sway * (1 - camP)
    tmpLook.lerpVectors(v.startLook, v.center, camP)
    camera.position.copy(tmpPos)
    camera.lookAt(tmpLook)
  })

  return (
    <>
      <Laptop lidRef={lid} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#1b1410" roughness={0.85} />
      </mesh>
    </>
  )
}

export default function Scene({ opening, onOpened }: RigProps) {
  return (
    <Canvas
      className="scene"
      camera={{ fov: 40, near: 0.1, far: 100, position: [0, 1.7, 5.4] }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#050805']} />
      <fog attach="fog" args={['#050805', 8, 22]} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[3, 5, 4]} intensity={1.6} />
      <pointLight position={[0, 1.5, 2.5]} intensity={6} color="#9dffb4" />
      <Rig opening={opening} onOpened={onOpened} />
    </Canvas>
  )
}