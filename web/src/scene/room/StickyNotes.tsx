import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { playPeel, playStick } from '../shared/sound'
import { canvas, seeded } from '../shared/canvas'
import { WALL_Z } from './wallConst'

// Sticky notes on the wall above the desk, in neat rows: a different colour each, all level, a slightly curled bottom edge,
// and a short handwritten line each. Which lines are used changes from day to day (seeded by the date).
const LINES = [
  'Ship it.',
  'Call mom',
  'Buy coffee',
  'Refactor later',
  'Stay curious',
  'Drink water',
  'Idea: dark mode',
  'TODO: sleep',
  'Review PR #42',
  'Back up!!',
  'Walk 10 min',
  'Read more',
  'Fix flaky test',
  'Learn Rust?',
  'Thank you :)',
  'Be kind',
  'Deploy Fri? no.',
  'Water the plants',
]
const COLORS = ['#ffe66d', '#ff9ecd', '#9ef0c8', '#8fd3ff', '#ffb067', '#cdb4ff', '#d9f77d', '#ff8f8f', '#fff2a8']
const HAND = '"Bradley Hand", "Segoe Script", "Comic Sans MS", "Marker Felt", cursive'

// where each note goes: a neat grid of two rows of five, all the same size, in line, above the laptop and the plants
const SPOTS: { x: number; y: number; size: number }[] = [3.95, 2.95].flatMap((y) => [-2.4, -1.2, 0, 1.2, 2.4].map((x) => ({ x, y, size: 0.84 })))

/** One note's face: a colour with a soft shading toward the bottom, a lighter sticky strip at the top, and the text. */
function noteTexture(color: string, text: string): THREE.CanvasTexture {
  const S = 160
  const c = canvas(S, S)
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, S)
  g.addColorStop(0, color)
  g.addColorStop(1, color)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, S, S)
  const shade = ctx.createLinearGradient(0, S * 0.55, 0, S)
  shade.addColorStop(0, 'rgba(0,0,0,0)')
  shade.addColorStop(1, 'rgba(0,0,0,0.12)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, S, S)
  ctx.fillStyle = 'rgba(255,255,255,0.28)'
  ctx.fillRect(0, 0, S, 22) // the sticky strip
  ctx.fillStyle = '#26262b'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 27px ${HAND}`
  const words = text.split(' ')
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (ctx.measureText(next).width > S - 28 && cur) {
      lines.push(cur)
      cur = w
    } else cur = next
  }
  lines.push(cur)
  const lh = 32
  const y0 = S / 2 + 8 - ((lines.length - 1) * lh) / 2
  ctx.save()
  ctx.translate(S / 2, y0)
  lines.forEach((l, i) => ctx.fillText(l, 0, i * lh))
  ctx.restore()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Build today's notes: geometry, textures and materials (a plain function, so the date it reads is not part of rendering). */
function makeNotes(round: number) {
  const day = Math.floor(Date.now() / 86400000) // a different pick each day
  const rand = seeded(day * 7919 + 13 + round * 104729) // and a different one each time the wall is cleared
  const lines = [...LINES].sort(() => rand() - 0.5)
  const colors = [...COLORS].sort(() => rand() - 0.5)
  return SPOTS.map((s, i) => {
    const geo = new THREE.PlaneGeometry(s.size, s.size, 6, 6)
    const pos = geo.attributes.position
    for (let v = 0; v < pos.count; v++) {
      const t = clamp01((s.size / 2 - pos.getY(v)) / s.size) // 0 at the top (stuck), 1 at the bottom (free)
      pos.setZ(v, 0.04 * t * t) // the bottom edge curls a little away from the wall
    }
    geo.computeVertexNormals()
    const tex = noteTexture(colors[i % colors.length], lines[i % lines.length])
    return {
      geo,
      tex,
      mat: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, transparent: true }),
      size: s.size,
      x: s.x,
      y: s.y,
      rot: 0,
      z: WALL_Z + 0.006 + i * 0.0006,
    }
  })
}

type Notes = ReturnType<typeof makeNotes>
const GAP = 1.2 // seconds the wall stays bare before new notes go up
const POP = 0.35 // seconds for a new note to settle on the wall

const PEEL = 0.28 // seconds for the note to come away from the wall
const FALL = 0.55 // seconds for it to drop and fade

/** One frame of a note's life: stuck, peeling off from the bottom, falling and fading, gone (a plain function: it mutates the scene objects). */
function stepNote(g: THREE.Group, mat: THREE.Material, rest: { x: number; y: number; z: number; rot: number }, size: number, start: number, now: number, born: number) {
  if (start < 0) {
    // stuck to the wall, exactly at its place: a note that was peeled off left its group tipped and dropped, so every frame it is put back
    g.position.set(rest.x, rest.y + size / 2, rest.z)
    g.rotation.set(0, 0, rest.rot)
    // a new note pats down onto it, a little large and see-through at first
    const p = smooth01((now - born) / POP)
    g.scale.setScalar(1.25 - 0.25 * p)
    mat.opacity = p
    g.visible = now >= born
    return
  }
  const t = now - start
  const peel = Math.min(1, t / PEEL)
  const fall = Math.min(1, Math.max(0, (t - PEEL) / FALL))
  g.rotation.x = -1.15 * peel * peel // it comes away from the bottom, hinged on the top edge
  g.position.set(rest.x + 0.3 * fall, rest.y + size / 2 - 1.1 * fall * fall, rest.z + 0.05 + 0.5 * fall)
  g.rotation.z = 0.8 * fall
  mat.opacity = 1 - fall
  g.visible = fall < 1
}

export default function StickyNotes() {
  const [round, setRound] = useState(0) // how many times the wall has been cleared
  const notes: Notes = useMemo(() => makeNotes(round), [round])
  const groups = useRef<(THREE.Group | null)[]>([])
  const starts = useRef<number[]>([]) // -1 stuck, -2 a click is waiting for the next frame, otherwise when it began to peel
  const born = useRef<number[]>([]) // when each note goes up on the wall (new notes appear one after another)
  const clearedAt = useRef(-1) // when the last note came off
  useEffect(() => () => notes.forEach((n) => {
    n.geo.dispose()
    n.tex.dispose()
    n.mat.dispose()
  }), [notes])

  useFrame((state) => {
    const now = state.clock.elapsedTime
    let gone = 0
    notes.forEach((n, i) => {
      const g = groups.current[i]
      if (!g) return
      if (born.current[i] === undefined) {
        born.current[i] = now + (round > 0 ? i * 0.07 : -10) // the first set is simply there; later ones go up in turn
        if (round > 0 && i === 0) playStick()
      }
      if (starts.current[i] === -2) starts.current[i] = now
      const st = starts.current[i] ?? -1
      stepNote(g, n.mat, { x: n.x, y: n.y, z: n.z, rot: n.rot }, n.size, st, now, born.current[i])
      if (st >= 0 && now - st > PEEL + FALL) gone++
    })
    // the wall is bare: after a pause, new notes go up
    if (gone === notes.length) {
      if (clearedAt.current < 0) clearedAt.current = now
      else if (now - clearedAt.current > GAP) {
        clearedAt.current = -1
        starts.current = []
        born.current = []
        setRound((r) => r + 1)
      }
    }
  })

  // a click peels a note off the wall, with the sound of it
  const peelOff = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if ((starts.current[i] ?? -1) !== -1 || !groups.current[i]?.visible) return // not while it is already coming off, nor before it is up
    starts.current[i] = -2
    document.body.style.cursor = '' // the note is leaving, so the pointer is plain again
    playPeel()
  }
  const cursor = (c: string) => () => {
    document.body.style.cursor = c
  }

  return (
    <group name="StickyNotes">
      {notes.map((n, i) => (
        // each note hangs from its top edge, so it can peel away from the bottom
        <group key={`${round}-${i}`} ref={(g) => { groups.current[i] = g }} position={[n.x, n.y + n.size / 2, n.z]} rotation={[0, 0, n.rot]}>
          <mesh name="StickyNote" geometry={n.geo} material={n.mat} position={[0, -n.size / 2, 0]} castShadow receiveShadow onClick={peelOff(i)} onPointerOver={cursor('pointer')} onPointerOut={cursor('')} />
        </group>
      ))}
    </group>
  )
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth01 = (x: number) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}
