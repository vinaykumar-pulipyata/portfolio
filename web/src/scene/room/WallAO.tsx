import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { WALL_Z } from './wallConst'

// Where a wall meets a desk, the wall is darker (the desk and what stands on it block the light that bounces about the room). A shadow map
// cannot show that, so this is a soft dark gradient on the wall just above the desk-top: darkest at the desk, gone a little way up, and fading
// out toward the ends. One plane, one small texture, no light.
const X0 = -6.2
const X1 = 5.0
const HEIGHT = 5.5

function gradientTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')!
  // vertical falloff from the desk (bottom of the picture) up the wall
  const v = ctx.createLinearGradient(0, 128, 0, 0)
  v.addColorStop(0, 'rgba(0,0,0,1)')
  v.addColorStop(0.35, 'rgba(0,0,0,0.38)')
  v.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = v
  ctx.fillRect(0, 0, 128, 128)
  // and fade out toward both ends, so the strip has no hard edge
  ctx.globalCompositeOperation = 'destination-in'
  const h = ctx.createLinearGradient(0, 0, 128, 0)
  h.addColorStop(0, 'rgba(0,0,0,0)')
  h.addColorStop(0.12, 'rgba(0,0,0,1)')
  h.addColorStop(0.88, 'rgba(0,0,0,1)')
  h.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = h
  ctx.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.minFilter = THREE.LinearFilter
  t.generateMipmaps = false
  return t
}

export default function WallAO() {
  const stuff = useMemo(
    () => ({
      tex: gradientTexture(),
      geo: new THREE.PlaneGeometry(X1 - X0, HEIGHT),
    }),
    [],
  )
  useEffect(
    () => () => {
      stuff.tex.dispose()
      stuff.geo.dispose()
    },
    [stuff],
  )
  return (
    <mesh name="WallAO" geometry={stuff.geo} position={[(X0 + X1) / 2, HEIGHT / 2, WALL_Z + 0.015]} renderOrder={0}>
      <meshBasicMaterial map={stuff.tex} color="#1a140e" transparent opacity={0.34} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}
