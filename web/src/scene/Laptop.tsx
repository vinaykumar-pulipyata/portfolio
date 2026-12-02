import type { RefObject } from 'react'
import type { Group } from 'three'
import { BASE, LID, SCREEN, HINGE_Y, HINGE_Z } from './dims'

/**
 * Procedural placeholder laptop (boxes only).
 * Swap this component for a GLB (useGLTF) later. Keep the same contract:
 * a `lidRef` group that rotates about X from 0 (closed) to -OPEN_ANGLE (open).
 */
export default function Laptop({ lidRef }: { lidRef: RefObject<Group | null> }) {
  return (
    <group>
      {/* base */}
      <mesh position={[0, BASE.h / 2, 0]}>
        <boxGeometry args={[BASE.w, BASE.h, BASE.d]} />
        <meshStandardMaterial color="#9a9ea6" metalness={0.8} roughness={0.35} />
      </mesh>
      {/* keyboard well */}
      <mesh position={[0, BASE.h + 0.002, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.7, 1.1]} />
        <meshStandardMaterial color="#1a1c20" roughness={0.9} />
      </mesh>
      {/* trackpad */}
      <mesh position={[0, BASE.h + 0.002, 0.8]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.0, 0.6]} />
        <meshStandardMaterial color="#8a8e96" metalness={0.6} roughness={0.4} />
      </mesh>

      {/* lid: pivot at the hinge, lying flat (closed) extends toward +z */}
      <group ref={lidRef} position={[0, HINGE_Y, HINGE_Z]}>
        <mesh position={[0, LID.h / 2, LID.d / 2]}>
          <boxGeometry args={[LID.w, LID.h, LID.d]} />
          <meshStandardMaterial color="#9a9ea6" metalness={0.8} roughness={0.35} />
        </mesh>
        {/* screen on the inner (underside) face */}
        <mesh position={[0, -0.001, LID.d / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[SCREEN.w, SCREEN.h]} />
          <meshStandardMaterial
            color="#050805"
            emissive="#0a1a0e"
            emissiveIntensity={1}
            roughness={0.2}
          />
        </mesh>
      </group>
    </group>
  )
}
