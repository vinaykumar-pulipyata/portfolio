import * as THREE from 'three'

/** The hologram's colours (hex as designed; THREE.Color keeps them in linear light and the output pass converts back). */
export const PALETTE = {
  primary: new THREE.Color('#00D9FF'),
  secondary: new THREE.Color('#00AFFF'),
  highlight: new THREE.Color('#8AEFFF'),
  dim: new THREE.Color('#075C80'),
  deep: new THREE.Color('#003C56'),
  core: new THREE.Color('#D8FAFF'),
}
