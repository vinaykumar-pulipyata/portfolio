// The three.js side of the laptop screen's position: it projects the screen's corners through the camera and writes them to the plain
// store in screenQuadStore.ts, which the page reads (see the note there). Everything is re-exported so existing imports keep working.
import * as THREE from 'three'
import { SCREEN } from './laptop/dims'
import { screenQuad } from './screenQuadStore'

export { screenQuad, quadToMatrix3d } from './screenQuadStore'

/** Show or hide the glass cover over the display (a plain function: it mutates the material). */
export const setCoverVisible = (m: THREE.Material, on: boolean) => {
  m.visible = on
}

/** Turn the 3D display into a window through the picture (clear pixels, still writing depth) or back into a normal screen. */
export function setScreenHole(m: THREE.MeshBasicMaterial, on: boolean) {
  if (m.userData.hole === on) return
  m.userData.hole = on
  m.transparent = on
  m.blending = on ? THREE.CustomBlending : THREE.NormalBlending
  m.blendSrc = m.blendDst = m.blendSrcAlpha = m.blendDstAlpha = THREE.ZeroFactor // result: colour 0, alpha 0 = see-through
}

const P = new THREE.Vector3()
const UP = new THREE.Vector3()
const RIGHT = new THREE.Vector3(1, 0, 0)

/** Project the screen's corners through the camera and store them (a plain function: it mutates the shared store). */
export function writeScreenQuad(cam: THREE.PerspectiveCamera, center: THREE.Vector3, normal: THREE.Vector3, width: number, height: number) {
  cam.updateMatrixWorld()
  cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
  UP.set(0, normal.z, -normal.y).normalize() // along the screen, from its bottom edge to its top edge
  const c = screenQuad.corners
  const signs: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]] // top left, top right, bottom right, bottom left
  signs.forEach(([sx, sy], i) => {
    P.copy(center).addScaledVector(RIGHT, (sx * SCREEN.w) / 2).addScaledVector(UP, (sy * SCREEN.h) / 2).project(cam)
    c[i * 2] = ((P.x + 1) / 2) * width
    c[i * 2 + 1] = ((1 - P.y) / 2) * height
  })
  screenQuad.valid = true
}
