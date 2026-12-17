import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { markDone } from '../../boot/loading'
import { setCoverVisible, setScreenHole, screenQuad } from '../screenQuad'
import { MM } from '../shared/units'
import { slab } from '../shared/slab'
import { BASE, BEZEL_DROP, FOOT, GAP, HINGE_Y, HINGE_Z, LID, SCREEN_Y, SCREEN_Z, SCREEN } from './dims'
import { KB, KEY_H, TRACKPAD, grilleDots, keyboardLayout } from './keyboard'
import { legendAtlas, legendGeometry } from './legends'
import { brushedTexture, screenTexture } from './materials'

/** What the opening animation drives. All are refs, so animating them never re-renders React. */
export interface LaptopHandles {
  lid: RefObject<THREE.Group | null>
  screen: RefObject<THREE.MeshBasicMaterial | null>
  glass: RefObject<THREE.MeshPhysicalMaterial | null>
  well: RefObject<THREE.MeshStandardMaterial | null>
  led: RefObject<THREE.MeshBasicMaterial | null>
}

const setHover = (hover: RefObject<boolean>, on: boolean) => {
  hover.current = on
}

const DECK_Y = HINGE_Y // top surface of the base
const SIDE_Y = FOOT + BASE.h / 2 // middle of the side wall, where the ports are

/**
 * The laptop: a generic 14-inch aluminium notebook (see dims.ts for the spec and assumptions).
 * Parts are separate meshes with names, edges are filleted, and nothing is a bare box.
 * The lid hangs on `handles.lid`, which rotates about the hinge axis.
 */
export default function Laptop({
  handles,
  env,
  startable,
  hover,
  onStart,
}: {
  handles: LaptopHandles
  env: THREE.Texture
  /** True while the laptop is closed and waiting to be clicked. */
  startable: boolean
  /** Set while the pointer rests on the closed laptop; the scene cracks the lid open a little. */
  hover: RefObject<boolean>
  onStart: () => void
}) {
  const keysRef = useRef<THREE.InstancedMesh>(null)
  const dotsRef = useRef<THREE.InstancedMesh>(null)

  const keys = useMemo(() => keyboardLayout(), [])
  const dots = useMemo(() => grilleDots(), [])
  // the letters on the keys: one mesh with one atlas texture
  const legends = useMemo(() => {
    const atlas = legendAtlas()
    return {
      atlas: atlas.texture,
      geometry: legendGeometry(keys, atlas.cell, atlas.rows),
      material: new THREE.MeshBasicMaterial({ map: atlas.texture, color: '#c4c8d0', transparent: true, depthWrite: false, toneMapped: false }),
    }
  }, [keys])
  useEffect(() => () => {
    legends.atlas.dispose()
    legends.geometry.dispose()
    legends.material.dispose()
  }, [legends])

  // ---- geometry: built once, shared where parts repeat ----
  const geo = useMemo(() => {
    const pocket = { w: KB.pocketW, d: KB.pocketD, r: 4 * MM, x: 0, z: KB.centerZ }
    const dot = new THREE.CircleGeometry(0.55 * MM, 8)
    dot.rotateX(-Math.PI / 2)
    const usb = new RoundedBoxGeometry(0.6 * MM, 3.2 * MM, 9 * MM, 2, 0.3 * MM)
    const jack = new THREE.CylinderGeometry(1.8 * MM, 1.8 * MM, 0.6 * MM, 20)
    jack.rotateZ(Math.PI / 2)
    const foot = new THREE.CylinderGeometry(6 * MM, 6.4 * MM, FOOT, 28)
    const barrel = new THREE.CylinderGeometry(3.4 * MM, 3.4 * MM, 70 * MM, 28)
    barrel.rotateZ(Math.PI / 2)
    return {
      base: slab({ w: BASE.w, d: BASE.d, h: BASE.h, radius: 11 * MM, bevel: 1.6 * MM, hole: pocket }),
      lid: slab({ w: LID.w, d: LID.d, h: LID.h, radius: 11 * MM, bevel: 1.4 * MM }),
      bezel: slab({ w: 307 * MM, d: 216 * MM, h: 0.6 * MM, radius: 7 * MM, bevel: 0.15 * MM }),
      groove: slab({ w: TRACKPAD.w + 2.2 * MM, d: TRACKPAD.d + 2.2 * MM, h: 0.3 * MM, radius: 6 * MM, bevel: 0.08 * MM }),
      pad: slab({ w: TRACKPAD.w, d: TRACKPAD.d, h: 0.4 * MM, radius: 5 * MM, bevel: 0.1 * MM }),
      key: new RoundedBoxGeometry(1, 1, 1, 2, 0.1), // 300 triangles a key, not 588
      dot,
      usb,
      jack,
      foot,
      barrel,
      screen: new THREE.PlaneGeometry(SCREEN.w, SCREEN.h),
      cover: new THREE.PlaneGeometry(307 * MM, 216 * MM),
      lens: new THREE.CircleGeometry(1.4 * MM, 24),
      led: new THREE.CircleGeometry(0.45 * MM, 16),
      well: new THREE.PlaneGeometry(KB.pocketW, KB.pocketD),
    }
  }, [])

  // ---- materials: designed per physical surface, with the studio reflections attached ----
  const mat = useMemo(() => {
    const rough = brushedTexture()
    const screenMap = screenTexture()
    const m = {
      // brushed aluminium: fully metallic, roughness around 0.34 after the map, with a brushed (stretched) highlight
      alu: new THREE.MeshPhysicalMaterial({ color: '#c6c8cb', metalness: 1, roughness: 0.58, roughnessMap: rough, envMap: env, envMapIntensity: 1.1, anisotropy: 0.45 }), // anisotropy: the brushing stretches a reflection across the grain, as on real brushed aluminium
      keys: new THREE.MeshStandardMaterial({ color: '#16171a', metalness: 0, roughness: 0.5, envMap: env, envMapIntensity: 0.45 }),
      groove: new THREE.MeshStandardMaterial({ color: '#17181a', metalness: 0, roughness: 0.7, envMap: env, envMapIntensity: 0.3 }),
      pad: new THREE.MeshPhysicalMaterial({ color: '#cfd1d4', metalness: 0.15, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2, envMap: env, envMapIntensity: 0.9 }),
      bezel: new THREE.MeshPhysicalMaterial({ color: '#040405', metalness: 0, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.8 }),
      rubber: new THREE.MeshStandardMaterial({ color: '#0d0d0e', metalness: 0, roughness: 0.9 }),
      hinge: new THREE.MeshStandardMaterial({ color: '#34373b', metalness: 0.9, roughness: 0.42, envMap: env, envMapIntensity: 0.9 }),
      port: new THREE.MeshStandardMaterial({ color: '#050506', metalness: 0, roughness: 0.85 }),
      grille: new THREE.MeshStandardMaterial({ color: '#09090a', metalness: 0, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }),
      lens: new THREE.MeshStandardMaterial({ color: '#050607', metalness: 0.3, roughness: 0.15, envMap: env, envMapIntensity: 1 }),
    }
    return { ...m, rough, screenMap }
  }, [env])

  // free GPU memory when the scene goes away
  useEffect(() => {
    return () => {
      Object.values(geo).forEach((g) => g.dispose())
      Object.values(mat).forEach((x) => x.dispose())
    }
  }, [geo, mat])

  // the boot screen is waiting for these
  useEffect(() => {
    markDone('textures')
    markDone('laptop')
  }, [geo, mat])

  // the portfolio sits behind the picture while the camera is at the desk; the display is then a clear window onto it
  useFrame(() => {
    if (handles.screen.current) setScreenHole(handles.screen.current, screenQuad.hole)
    // the glass cover only catches the studio's softbox reflections; over a live page they show as bright static streaks, so it goes
    if (handles.glass.current) setCoverVisible(handles.glass.current, !screenQuad.hole)
  })

  // ---- instanced details: keycaps and speaker dots ----
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const p = new THREE.Vector3()
    const s = new THREE.Vector3()
    const keyMesh = keysRef.current
    if (keyMesh) {
      keys.forEach((k, i) => {
        p.set(k.x, KB.floorY + KEY_H / 2, k.z)
        s.set(k.w, KEY_H, k.d)
        keyMesh.setMatrixAt(i, m.compose(p, q, s))
      })
      keyMesh.instanceMatrix.needsUpdate = true
    }
    const dotMesh = dotsRef.current
    if (dotMesh) {
      s.set(1, 1, 1)
      dots.forEach((d, i) => {
        p.set(d.x, DECK_Y + 0.03 * MM, d.z)
        dotMesh.setMatrixAt(i, m.compose(p, q, s))
      })
      dotMesh.instanceMatrix.needsUpdate = true
    }
    markDone('keyboard')
  }, [keys, dots])

  const lidZ = LID.d / 2
  const footX = BASE.w / 2 - 24 * MM
  const footZ = BASE.d / 2 - 19 * MM

  return (
    <group
      name="Laptop"
      onClick={(e) => {
        if (!startable) return
        e.stopPropagation()
        onStart()
      }}
      onPointerOver={(e) => {
        if (!startable) return
        e.stopPropagation()
        setHover(hover, true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHover(hover, false)
        document.body.style.cursor = ''
      }}
    >
      {/* ---------------- base (lower housing) ---------------- */}
      <mesh name="BaseHousing" geometry={geo.base} material={mat.alu} position={[0, FOOT, 0]} castShadow receiveShadow />

      {/* keyboard pocket floor; its emissive is the keyboard backlight leaking between the caps */}
      <mesh name="KeyboardWell" geometry={geo.well} rotation={[-Math.PI / 2, 0, 0]} position={[0, KB.floorY, KB.centerZ]} receiveShadow>
        <meshStandardMaterial ref={handles.well} color="#0b0c0d" roughness={0.8} emissive="#ffe3b8" emissiveIntensity={0} />
      </mesh>
      <instancedMesh ref={keysRef} name="Keycaps" args={[geo.key, mat.keys, keys.length]} frustumCulled={false} castShadow />
      <mesh name="KeyLegends" geometry={legends.geometry} material={legends.material} renderOrder={2} />

      {/* trackpad: a glass pad in a thin groove */}
      <mesh name="TrackpadGroove" geometry={geo.groove} material={mat.groove} position={[0, DECK_Y - 0.1 * MM, TRACKPAD.z]} />
      <mesh name="Trackpad" geometry={geo.pad} material={mat.pad} position={[0, DECK_Y - 0.1 * MM, TRACKPAD.z]} />

      <instancedMesh ref={dotsRef} name="SpeakerGrilles" args={[geo.dot, mat.grille, dots.length]} frustumCulled={false} />

      {/* ports on the side walls */}
      <mesh name="PortUSBC1" geometry={geo.usb} material={mat.port} position={[-BASE.w / 2 + 0.1 * MM, SIDE_Y, -40 * MM]} />
      <mesh name="PortUSBC2" geometry={geo.usb} material={mat.port} position={[-BASE.w / 2 + 0.1 * MM, SIDE_Y, -18 * MM]} />
      <mesh name="PortHeadphone" geometry={geo.jack} material={mat.port} position={[-BASE.w / 2 + 0.1 * MM, SIDE_Y, 8 * MM]} />
      <mesh name="PortUSBC3" geometry={geo.usb} material={mat.port} position={[BASE.w / 2 - 0.1 * MM, SIDE_Y, -30 * MM]} />
      <mesh name="PortUSBC4" geometry={geo.usb} material={mat.port} position={[BASE.w / 2 - 0.1 * MM, SIDE_Y, -8 * MM]} />

      {/* rubber feet */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} name="RubberFoot" geometry={geo.foot} material={mat.rubber} position={[sx * footX, FOOT / 2, sz * footZ]} castShadow />
        )),
      )}

      {/* hinge barrels (fixed to the base; the lid turns about their axis) */}
      {[-1, 1].map((sx) => (
        <mesh key={sx} name="HingeBarrel" geometry={geo.barrel} material={mat.hinge} position={[sx * 96 * MM, HINGE_Y - 0.3 * MM, HINGE_Z + 1.5 * MM]} castShadow />
      ))}

      {/* ---------------- lid assembly, turning about the hinge axis ---------------- */}
      <group ref={handles.lid} name="LidAssembly" position={[0, HINGE_Y, HINGE_Z]}>
        {/* aluminium shell, plain back (no logo on this generic product) */}
        <mesh name="LidShell" geometry={geo.lid} material={mat.alu} position={[0, GAP, lidZ]} castShadow receiveShadow />
        {/* black glass front with the display and the camera */}
        <mesh name="DisplayBezel" geometry={geo.bezel} material={mat.bezel} position={[0, GAP - BEZEL_DROP, lidZ]} />
        <mesh name="DisplayPanel" geometry={geo.screen} rotation={[Math.PI / 2, 0, 0]} position={[0, SCREEN_Y, SCREEN_Z]}>
          <meshBasicMaterial ref={handles.screen} map={mat.screenMap} color="#000000" toneMapped={false} polygonOffset polygonOffsetFactor={-1} />
        </mesh>
        {/* a faint glass cover that catches the studio reflections; it fades out as the camera arrives */}
        <mesh name="DisplayGlass" geometry={geo.cover} rotation={[Math.PI / 2, 0, 0]} position={[0, GAP - BEZEL_DROP - 0.06 * MM, lidZ]} renderOrder={2}>
          <meshPhysicalMaterial ref={handles.glass} color="#000000" roughness={0.06} metalness={0} transparent opacity={0.12} depthWrite={false} envMap={env} envMapIntensity={1.2} clearcoat={1} clearcoatRoughness={0.04} />
        </mesh>
        <mesh name="CameraLens" geometry={geo.lens} material={mat.lens} rotation={[Math.PI / 2, 0, 0]} position={[0, GAP - BEZEL_DROP - 0.03 * MM, LID.d - 10 * MM]} />
        <mesh name="CameraIndicator" geometry={geo.led} rotation={[Math.PI / 2, 0, 0]} position={[8 * MM, GAP - BEZEL_DROP - 0.03 * MM, LID.d - 10 * MM]}>
          <meshBasicMaterial ref={handles.led} color="#000000" toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}
