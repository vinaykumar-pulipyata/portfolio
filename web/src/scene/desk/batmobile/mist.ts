// The exhaust: a cloud of soft particles that leave the turbine nozzle and spread, rise and fade. All motion is computed
// on the GPU from the clock, so there is nothing to update per particle on the CPU.
import * as THREE from 'three'
import { seeded } from '../../shared/canvas'

export interface Mist {
  points: THREE.Points
  /** `on` 0..1 scales the whole plume; `px` converts a size in model units to screen pixels at distance 1. */
  update: (t: number, on: number, px: number) => void
  dispose: () => void
}

const COUNT = 420

export function makeMist(origin: THREE.Vector3): Mist {
  const rnd = seeded(404)
  const geo = new THREE.BufferGeometry()
  const pos = new Float32Array(COUNT * 3)
  const seed = new Float32Array(COUNT * 4)
  for (let i = 0; i < COUNT; i++) {
    pos.set([origin.x, origin.y, origin.z], i * 3)
    seed.set([rnd(), rnd(), rnd(), rnd()], i * 4)
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uPx: { value: 400 } },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      uniform float uTime;
      uniform float uOn;
      uniform float uPx;
      varying float vA;
      varying float vLife;
      void main() {
        float life = fract(uTime * 0.38 + aSeed.x);
        float speed = 6.0 + aSeed.y * 6.0;
        vec3 dir = normalize(vec3((aSeed.z - 0.5) * 0.7, (aSeed.w - 0.5) * 0.4, 1.0));
        float travel = speed * (1.0 - exp(-life * 2.0));
        vec3 p = position + dir * travel;
        p.x += sin(aSeed.z * 31.0 + life * 4.0) * 0.9 * life;
        p.y += life * life * 3.2 + sin(aSeed.w * 23.0 + life * 3.0) * 0.6 * life;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float size = (0.6 + 4.6 * life) * (0.7 + aSeed.y * 0.7);
        gl_PointSize = size * uPx / -mv.z;
        vA = smoothstep(0.0, 0.06, life) * pow(1.0 - life, 1.7) * 0.42 * uOn;
        vLife = life;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d);
        a *= a;
        vec3 col = mix(vec3(0.55, 0.78, 1.0), vec3(0.66, 0.7, 0.74), smoothstep(0.0, 0.35, vLife));
        gl_FragColor = vec4(col, a * vA);
      }`,
  })
  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  points.name = 'ExhaustMist'
  points.renderOrder = 5
  return {
    points,
    update(t, on, px) {
      mat.uniforms.uTime.value = t
      mat.uniforms.uOn.value = on
      mat.uniforms.uPx.value = px
      points.visible = on > 0.002
    },
    dispose() {
      geo.dispose()
      mat.dispose()
    },
  }
}
