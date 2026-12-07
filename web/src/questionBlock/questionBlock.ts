// The classic Super Mario Bros. question block, as a small Three.js module: a perfect cube, six pixel-art faces drawn
// in code (a 16 x 16 grid, one grid cell = one "pixel" of the original), a flat 8-bit colour palette, no metal and no
// gloss. Everything here is plain functions; `main.ts` shows how to put them on a page.
import * as THREE from 'three'

// ---- the palette: warm golden yellow, orange and amber for the shading, burnt brown for the outline ----
export const PALETTE = {
  outline: '#6b2f00', // the dark burnt-orange edge round the face, the rivets, the shadow of the "?"
  shadow: '#b86a00', // the amber on the bottom and right edges
  body: '#f8b800', // the golden-yellow face
  light: '#ffd84a', // the warm highlight on the top and left edges
  mark: '#fff4dc', // the question mark: a warm off-white
} as const

/** The grid is 16 x 16 cells; each cell is drawn as a square of CELL pixels, so the face is crisp at any size. */
const GRID = 16
const CELL = 16
const SIZE = GRID * CELL

/** The question mark, as it is drawn in the game: an 8-wide, 9-tall block-letter. `#` is a lit cell. */
const QUESTION_MARK = [
  '..####..',
  '.##..##.',
  '.##..##.',
  '....##..',
  '...##...',
  '...##...',
  '........',
  '...##...',
  '...##...',
]

/** Fill one cell of the grid. */
function cell(ctx: CanvasRenderingContext2D, x: number, y: number, colour: string, w = 1, h = 1) {
  ctx.fillStyle = colour
  ctx.fillRect(x * CELL, y * CELL, w * CELL, h * CELL)
}

/** Draw the question mark's cells, starting at grid cell (gx, gy). */
export function createQuestionMark(ctx: CanvasRenderingContext2D, gx: number, gy: number, colour: string) {
  QUESTION_MARK.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '#') cell(ctx, gx + x, gy + y, colour)
  })
}

/**
 * One face of the block, pixel by pixel: the body, the one-cell outline, the highlight along the top and left, the
 * amber shade along the bottom and right, the four corner rivets, and the question mark with its dark drop shadow.
 * `turns` rotates the finished face by quarter turns, so that on every side of the cube the "?" stands upright.
 */
export function createQuestionBlockTexture(turns = 0, mipmaps = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false

  cell(ctx, 0, 0, PALETTE.outline, GRID, GRID) // the outline: the whole face first, the rest drawn inside it
  cell(ctx, 1, 1, PALETTE.body, GRID - 2, GRID - 2) // the body
  cell(ctx, 1, 1, PALETTE.light, GRID - 2, 1) // the highlight, top ...
  cell(ctx, 1, 1, PALETTE.light, 1, GRID - 2) // ... and left
  cell(ctx, 1, GRID - 2, PALETTE.shadow, GRID - 2, 1) // the shade, bottom ...
  cell(ctx, GRID - 2, 1, PALETTE.shadow, 1, GRID - 2) // ... and right
  cell(ctx, GRID - 2, 1, PALETTE.body, 1, 1) // the corners where the highlight and the shade meet are plain body
  cell(ctx, 1, GRID - 2, PALETTE.body, 1, 1)
  for (const [x, y] of [[2, 2], [GRID - 3, 2], [2, GRID - 3], [GRID - 3, GRID - 3]]) cell(ctx, x, y, PALETTE.outline) // the rivets
  createQuestionMark(ctx, 5, 4, PALETTE.outline) // the shadow of the "?", one cell down and to the right ...
  createQuestionMark(ctx, 4, 3, PALETTE.mark) // ... and the "?" itself, centred on the face

  let out = canvas
  if (turns % 4 !== 0) {
    // rotate by quarter turns about the centre
    const r = document.createElement('canvas')
    r.width = r.height = SIZE
    const rc = r.getContext('2d')!
    rc.imageSmoothingEnabled = false
    rc.translate(SIZE / 2, SIZE / 2)
    rc.rotate((turns * Math.PI) / 2)
    rc.drawImage(canvas, -SIZE / 2, -SIZE / 2)
    out = r
  }
  const texture = new THREE.CanvasTexture(out)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.magFilter = THREE.NearestFilter // crisp pixels when you get close ...
  if (mipmaps) {
    // (for a block seen from far away in a scene: mipmaps keep the pixels from shimmering as it is minified)
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.generateMipmaps = true
    texture.anisotropy = 8
  } else {
    texture.minFilter = THREE.NearestFilter // ... and when you stand back
    texture.generateMipmaps = false
    texture.anisotropy = 1
  }
  return texture
}

/** A perfect cube, sharp-edged: width, height and depth are all `size`. */
export function createQuestionBlockGeometry(size = 1): THREE.BoxGeometry {
  return new THREE.BoxGeometry(size, size, size)
}

/**
 * One matte material per face, in BoxGeometry's order: +x (right), -x (left), +y (top), -y (bottom), +z (front), -z (back).
 * Each has its own texture, turned so that the "?" stands upright as you look at that face with the block upright
 * (the top and the bottom have their tops toward the back of the block).
 */
export function createMaterials(mipmaps = false): THREE.MeshStandardMaterial[] {
  const faceTurns = [0, 0, 0, 2, 0, 0]
  return faceTurns.map(
    (turns) =>
      new THREE.MeshStandardMaterial(((map) => ({
        map,
        emissive: new THREE.Color('#ffffff'), // off by default; a block used as a light turns this up and the picture glows
        emissiveMap: map,
        emissiveIntensity: 0,
        roughness: 1, // matte: no shine, no reflections
        metalness: 0,
      }))(createQuestionBlockTexture(turns, mipmaps))),
  )
}

/** The block: the geometry with its six materials. */
export function createQuestionBlock(size = 1, mipmaps = false): THREE.Mesh {
  const mesh = new THREE.Mesh(createQuestionBlockGeometry(size), createMaterials(mipmaps))
  mesh.name = 'QuestionBlock'
  return mesh
}

/** Free the textures, materials and geometry of a block made by `createQuestionBlock`. */
export function disposeQuestionBlock(block: THREE.Mesh) {
  block.geometry.dispose()
  for (const m of block.material as THREE.MeshStandardMaterial[]) {
    m.map?.dispose()
    m.dispose()
  }
}

/** Lights that keep the colours true and the cube readable: an even ambient fill, a soft sky and ground, one key light. */
export function createLights(): THREE.Light[] {
  const ambient = new THREE.AmbientLight(0xffffff, 1.1)
  const hemisphere = new THREE.HemisphereLight(0xfff2cc, 0x6b4a1a, 0.7)
  const key = new THREE.DirectionalLight(0xffffff, 1.6)
  key.position.set(3, 5, 4)
  return [ambient, hemisphere, key]
}
