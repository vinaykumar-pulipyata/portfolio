// Materials and procedural surface textures for the Tumbler. Dark, but never one flat black: each family has its own
// finish (matte armour, satin secondary plates, gunmetal, cast gold, rubber) and a fine grain with a few scratches.
import * as THREE from 'three'
import { canvas, seeded } from '../../shared/canvas'
import { COLORS } from './config'

/** Fine grain with a handful of short scratches and edge-wear specks, for roughness and bump. */
function grainTexture(seed: number): THREE.CanvasTexture {
  const rnd = seeded(seed)
  const c = canvas(256, 256)
  const g = c.getContext('2d')!
  g.fillStyle = '#c8c8c8'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 5200; i++) {
    const v = 150 + rnd() * 105
    g.fillStyle = `rgb(${v},${v},${v})`
    g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 1.4, 1 + rnd() * 1.4)
  }
  g.lineCap = 'round'
  for (let i = 0; i < 16; i++) {
    const x = rnd() * 256
    const y = rnd() * 256
    const a = rnd() * Math.PI
    const l = 6 + rnd() * 22
    g.strokeStyle = `rgba(255,255,255,${0.1 + rnd() * 0.2})`
    g.lineWidth = 0.6
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** The small grid moulded into the front tyres: dark grooves between raised squares. */
function gridTexture(): THREE.CanvasTexture {
  const rnd = seeded(77)
  const c = canvas(256, 256)
  const g = c.getContext('2d')!
  g.fillStyle = '#e6e6e6'
  g.fillRect(0, 0, 256, 256)
  g.fillStyle = '#2a2a2a'
  for (let i = 0; i < 4; i++) {
    g.fillRect(i * 64 - 3, 0, 6, 256)
    g.fillRect(0, i * 64 - 3, 256, 6)
  }
  for (let i = 0; i < 2600; i++) {
    const v = 120 + rnd() * 120
    g.fillStyle = `rgba(${v},${v},${v},0.55)`
    g.fillRect(rnd() * 256, rnd() * 256, 1.2, 1.2)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(22, 5)
  t.anisotropy = 4
  return t
}

export function makeMaterials(env: THREE.Texture) {
  const grain = grainTexture(11)
  const grain2 = grainTexture(29)
  const grid = gridTexture()
  const std = (color: string, roughness: number, metalness: number, o: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity: 0.8, ...o })

  const m = {
    // matte primary armour: low metal response, roughness broken up by the grain
    armor: std(COLORS.armor, 0.72, 0.15, { roughnessMap: grain, bumpMap: grain, bumpScale: 0.35, side: THREE.DoubleSide }),
    // satin secondary plates: a touch more sheen, so each plate reads separately
    armor2: std(COLORS.armorSecondary, 0.5, 0.35, { roughnessMap: grain2, bumpMap: grain2, bumpScale: 0.25, envMapIntensity: 1.0 }),
    gunmetal: std(COLORS.gunmetal, 0.42, 0.85, { roughnessMap: grain2, envMapIntensity: 1.1 }),
    steel: std(COLORS.steel, 0.3, 1, { envMapIntensity: 1.4 }),
    gold: std(COLORS.gold, 0.38, 0.9, { envMapIntensity: 1.3 }),
    titanium: std(COLORS.titanium, 0.34, 0.95, { envMapIntensity: 1.2 }),
    copper: std(COLORS.copper, 0.3, 1, { envMapIntensity: 1.3 }),
    rim: std(COLORS.rim, 0.28, 0.5, { envMapIntensity: 1.1 }),
    interior: std('#121315', 0.8, 0.1, { roughnessMap: grain2, side: THREE.DoubleSide }),
    rubber: std(COLORS.rubber, 0.88, 0, { roughnessMap: grain, bumpMap: grain, bumpScale: 0.5, envMapIntensity: 0.55 }),
    rubberGrid: std(COLORS.rubber, 0.86, 0, { bumpMap: grid, bumpScale: 1.1, envMapIntensity: 0.55 }),
    glass: new THREE.MeshStandardMaterial({ color: COLORS.glass, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.3, envMap: env, envMapIntensity: 1.8, depthWrite: false }),
    // lights: emissive, driven each frame
    head: new THREE.MeshStandardMaterial({ color: '#2a2e33', emissive: COLORS.headlight, emissiveIntensity: 0, roughness: 0.2, metalness: 0.2, envMap: env, toneMapped: false }),
    aux: new THREE.MeshStandardMaterial({ color: '#2d2a25', emissive: '#ffd9a0', emissiveIntensity: 0, roughness: 0.25, envMap: env }),
    tail: new THREE.MeshStandardMaterial({ color: '#2a0f0c', emissive: COLORS.tail, emissiveIntensity: 0, roughness: 0.3, envMap: env }),
    turbine: new THREE.MeshStandardMaterial({ color: '#1a2230', emissive: COLORS.turbine, emissiveIntensity: 0, roughness: 0.3, envMap: env, toneMapped: false }),
    dash: new THREE.MeshStandardMaterial({ color: '#10161a', emissive: COLORS.dash, emissiveIntensity: 0, roughness: 0.4 }),
  }
  return {
    ...m,
    dispose() {
      Object.values(m).forEach((x) => x.dispose())
      grain.dispose()
      grain2.dispose()
      grid.dispose()
    },
  }
}
export type Materials = ReturnType<typeof makeMaterials>
