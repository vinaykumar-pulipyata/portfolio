import { blend, skyAt } from '../room/sky'
import {
  BackSide,
  BufferAttribute,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three'

/**
 * A small photo studio, used only for reflections and soft ambient light on the product: a dark
 * dome and a few large softboxes. The reflections it puts on the bevels and the glass are what
 * make the metal read as metal. Built in code and filtered once (PMREM), so nothing is downloaded.
 */
export function studioEnvironment(gl: WebGLRenderer): WebGLRenderTarget {
  const scene = new Scene()

  // dome: lighter overhead, dark at the horizon, near-black below, painted with vertex colours
  const domeGeo = new SphereGeometry(30, 48, 24)
  const pos = domeGeo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const top = new Color('#3a3d40')
  const mid = new Color('#1b1d1f')
  const bottom = new Color('#0b0c0d')
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 30 // -1 (down) .. 1 (up)
    const c = t >= 0 ? mid.clone().lerp(top, t) : mid.clone().lerp(bottom, -t)
    colors.set([c.r, c.g, c.b], i * 3)
  }
  domeGeo.setAttribute('color', new BufferAttribute(colors, 3))
  const domeMat = new MeshBasicMaterial({ vertexColors: true, side: BackSide })
  scene.add(new Mesh(domeGeo, domeMat))

  // softboxes: emissive planes brighter than 1.0, which is why the target below is half-float
  const boxes: Mesh[] = []
  const softbox = (w: number, h: number, intensity: number, tint: string, at: [number, number, number]) => {
    const mat = new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(intensity), side: DoubleSide, toneMapped: false })
    const m = new Mesh(new PlaneGeometry(w, h), mat)
    m.position.set(...at)
    m.lookAt(0, 0.5, 0)
    scene.add(m)
    boxes.push(m)
  }
  softbox(11, 5, 5.5, '#fff4e6', [0, 12, 1]) // large overhead, warm white
  softbox(4, 9, 4.2, '#fff1e0', [-12, 4, 7]) // tall key softbox, front left
  // the window: a big soft source on the far-wall side, in the colour of the sky outside right now
  const sky = skyAt(new Date())
  const [r, g, b] = blend(sky, '#dcecff', '#ffb98a', '#6f86c8')
  softbox(9, 11, 1.4 + 6 * sky.day + 3.5 * sky.dusk + 0.9 * sky.night, `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`, [15, 3, 0])
  softbox(1.2, 9, 4.5, '#eef3fa', [12, 4, -7]) // narrow cool strip, back right: the rim highlight
  softbox(9, 2.6, 1.4, '#fff7ee', [0, 1.2, 13]) // low front card that lifts the palm rest

  const pmrem = new PMREMGenerator(gl)
  const target = pmrem.fromScene(scene, 0.03)
  pmrem.dispose()

  // the studio itself is no longer needed once it has been filtered
  domeGeo.dispose()
  domeMat.dispose()
  for (const m of boxes) {
    m.geometry.dispose()
    ;(m.material as MeshBasicMaterial).dispose()
  }
  return target
}
