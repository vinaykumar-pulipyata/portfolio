// The watch's materials. Every part is given its OWN copy, never shared with another part.
import * as THREE from 'three'

export type MaterialKey = 'brushed' | 'polished' | 'black' | 'lume' | 'orange' | 'glass' | 'nickel' | 'brass' | 'ruby' | 'blued' | 'rotor' | 'rubber' | 'dark'

export function makeMaterialLibrary(env: THREE.Texture) {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ envMap: env, side: THREE.DoubleSide, ...o })
  const lib: Record<MaterialKey, () => THREE.Material> = {
    // stainless steel, as on the case sides and bracelet: brushed on the broad faces
    brushed: () => std({ color: '#c3c8cd', metalness: 1, roughness: 0.34, envMapIntensity: 1.25 }),
    // and polished on the bevels, the crown guard and the bezel's edge
    polished: () => std({ color: '#d6dade', metalness: 1, roughness: 0.1, envMapIntensity: 1.4 }),
    black: () => std({ color: '#0d0e10', metalness: 0.5, roughness: 0.32, envMapIntensity: 0.9 }),
    lume: () => std({ color: '#dff3e4', metalness: 0, roughness: 0.55, emissive: '#7bd89a', emissiveIntensity: 0.12 }),
    orange: () => std({ color: '#ff5b1f', metalness: 0.2, roughness: 0.4, emissive: '#ff3a00', emissiveIntensity: 0.15 }),
    glass: () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.16, envMap: env, envMapIntensity: 1.6, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    nickel: () => std({ color: '#b5b9be', metalness: 0.9, roughness: 0.38, envMapIntensity: 1.0 }),
    brass: () => std({ color: '#c8a458', metalness: 1, roughness: 0.3, envMapIntensity: 1.2 }),
    ruby: () => std({ color: '#c8102e', metalness: 0.1, roughness: 0.12, emissive: '#5a0010', emissiveIntensity: 0.25, envMapIntensity: 1.3 }),
    blued: () => std({ color: '#243f7a', metalness: 0.9, roughness: 0.25, envMapIntensity: 1.1 }),
    rotor: () => std({ color: '#d9c27a', metalness: 1, roughness: 0.22, envMapIntensity: 1.3 }),
    rubber: () => std({ color: '#1a1a1c', metalness: 0, roughness: 0.85 }),
    dark: () => std({ color: '#2a2d31', metalness: 0.7, roughness: 0.5, envMapIntensity: 0.8 }),
  }
  return lib
}
