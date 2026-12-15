// The hologram's materials. All are additive and write no depth, so layers add up like light and never fight each other.
import * as THREE from 'three'

/** Uniforms every material reads (one object each, shared by reference, so setting them once updates everything). */
export interface Shared {
  uTime: { value: number }
  /** Pixels per world unit at distance 1: sizes a point from its size in world units. */
  uPx: { value: number }
  /** 0 to 1: how energised the hologram is (a click raises it). */
  uEnergy: { value: number }
  /** 0 to 1: the energy of a pulse running through it just now. */
  uPulse: { value: number }
}
export const newShared = (): Shared => ({ uTime: { value: 0 }, uPx: { value: 600 }, uEnergy: { value: 0 }, uPulse: { value: 0 } })

const base = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const

// ---------------------------------------------------------------- lines (rings, ticks, scales)
const lineVert = /* glsl */ `
  attribute float aAlpha;
  varying float vAlpha;
  varying vec2 vXY;
  void main() {
    vAlpha = aAlpha;
    vXY = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const lineFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uScan;
  uniform float uScanStrength;
  uniform float uTail;
  uniform float uTime;
  uniform float uEnergy;
  uniform float uPulse;
  varying float vAlpha;
  varying vec2 vXY;
  void main() {
    float ang = atan(vXY.y, vXY.x);
    // how far behind the head of the scan this point is, going round the ring: 0 at the head, fading along its tail
    float behind = mod(uScan - ang, 6.2831853);
    float scan = uScanStrength * exp(-behind / uTail) * smoothstep(0.0, 0.03, 6.2831853 - behind);
    float breathe = 0.9 + 0.1 * sin(uTime * 0.8 + ang * 3.0);
    float a = vAlpha * uOpacity * breathe * (1.0 + 2.6 * scan) * (1.0 + 0.3 * uEnergy + 0.5 * uPulse);
    vec3 col = mix(uColor, vec3(0.847, 0.98, 1.0), clamp(scan, 0.0, 1.0) * 0.75);
    gl_FragColor = vec4(col, a);
  }`

export interface LineMaterialOptions {
  color: THREE.Color
  opacity?: number
  /** How bright the scanning highlight is on this ring (0 for none). */
  scan?: number
  /** How long its tail is, in radians. */
  tail?: number
}
export function lineMaterial(shared: Shared, o: LineMaterialOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...base,
    uniforms: {
      uColor: { value: o.color.clone() },
      uOpacity: { value: o.opacity ?? 1 },
      uScan: { value: 0 },
      uScanStrength: { value: o.scan ?? 0 },
      uTail: { value: o.tail ?? 0.7 },
      uTime: shared.uTime,
      uEnergy: shared.uEnergy,
      uPulse: shared.uPulse,
    },
    vertexShader: lineVert,
    fragmentShader: lineFrag,
  })
}

// ---------------------------------------------------------------- the core's wire shells: lines with energy running through them
export function coreLineMaterial(shared: Shared, color: THREE.Color, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...base,
    uniforms: { uColor: { value: color.clone() }, uOpacity: { value: opacity }, uTime: shared.uTime, uEnergy: shared.uEnergy, uPulse: shared.uPulse },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      varying float vAlpha;
      varying vec3 vP;
      void main() {
        vAlpha = aAlpha;
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uEnergy;
      uniform float uPulse;
      varying float vAlpha;
      varying vec3 vP;
      void main() {
        // bands of energy climbing the shell, and a slow swell through the whole of it
        float band = 0.5 + 0.5 * sin(vP.y * 6.5 - uTime * 2.1 + vP.x * 2.0);
        float swell = 0.85 + 0.15 * sin(uTime * 1.3);
        float a = vAlpha * uOpacity * (0.35 + 0.9 * pow(band, 3.0)) * swell * (1.0 + 0.4 * uEnergy + 0.8 * uPulse);
        gl_FragColor = vec4(uColor, a);
      }`,
  })
}

// ---------------------------------------------------------------- the glowing shells: bright at the rim (Fresnel), with fine moving lines
export function fresnelMaterial(shared: Shared, color: THREE.Color, strength: number, power = 2.4, lineScale = 34): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...base,
    side: THREE.FrontSide,
    uniforms: { uColor: { value: color.clone() }, uStrength: { value: strength }, uPower: { value: power }, uLines: { value: lineScale }, uTime: shared.uTime, uEnergy: shared.uEnergy, uPulse: shared.uPulse },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vObj;
      void main() {
        vObj = position;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uStrength;
      uniform float uPower;
      uniform float uLines;
      uniform float uTime;
      uniform float uEnergy;
      uniform float uPulse;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vObj;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPower);
        // fine lines drifting over the surface, and a slow swell of the whole shell
        float lines = smoothstep(0.86, 1.0, sin(vObj.y * uLines + uTime * 1.4 + sin(vObj.x * 5.0 + uTime) * 0.6));
        float swell = 0.85 + 0.15 * sin(uTime * 1.9);
        float a = (f * 0.95 + lines * 0.22 + 0.05) * uStrength * swell * (1.0 + 0.35 * uEnergy + 0.9 * uPulse);
        gl_FragColor = vec4(mix(uColor, vec3(0.847, 0.98, 1.0), f * 0.5), a);
      }`,
  })
}

// ---------------------------------------------------------------- points: nodes, markers and energy motes
const pointFrag = /* glsl */ `
  uniform vec3 uColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.0, d);
    gl_FragColor = vec4(uColor, a * a * vA);
  }`

/** Static glowing nodes: position, size and alpha from the geometry, and a gentle pulse by phase. */
export function nodeMaterial(shared: Shared, color: THREE.Color, opacity = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...base,
    uniforms: { uColor: { value: color.clone() }, uOpacity: { value: opacity }, uTime: shared.uTime, uPx: shared.uPx, uEnergy: shared.uEnergy, uPulse: shared.uPulse },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPx;
      uniform float uOpacity;
      uniform float uEnergy;
      uniform float uPulse;
      varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float p = 0.8 + 0.2 * sin(uTime * 1.6 + aPhase * 6.2831853);
        gl_PointSize = max(1.5, aSize * p * uPx / -mv.z);
        vA = aAlpha * uOpacity * p * (1.0 + 0.3 * uEnergy + 0.6 * uPulse);
      }`,
    fragmentShader: pointFrag,
  })
}

/** Motes of energy circling the core, each on its own path, computed on the GPU from the clock. */
export function moteMaterial(shared: Shared, color: THREE.Color): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...base,
    uniforms: { uColor: { value: color.clone() }, uTime: shared.uTime, uPx: shared.uPx, uEnergy: shared.uEnergy, uPulse: shared.uPulse },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      uniform float uTime;
      uniform float uPx;
      uniform float uEnergy;
      uniform float uPulse;
      varying float vA;
      void main() {
        float speed = (0.22 + aSeed.z * 0.5) * (1.0 + 0.8 * uEnergy);
        float ang = aSeed.y * 6.2831853 + uTime * speed * (aSeed.w > 0.5 ? 1.0 : -1.0);
        float r = mix(0.9, 1.95, aSeed.x) + 0.05 * sin(uTime * 0.9 + aSeed.y * 20.0);
        float tilt = (aSeed.z - 0.5) * 1.6;
        vec3 p = vec3(cos(ang) * r, sin(ang) * r * cos(tilt) , sin(ang) * r * sin(tilt));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(1.5, (0.045 + 0.03 * aSeed.x) * uPx / -mv.z);
        vA = (0.35 + 0.45 * sin(uTime * 1.3 + aSeed.y * 40.0) * sin(uTime * 1.3 + aSeed.y * 40.0)) * (1.0 + 0.6 * uPulse);
      }`,
    fragmentShader: pointFrag,
  })
}

/** Pulses of light running along the spokes between the rings, outward or inward. */
export function pulseMaterial(shared: Shared, color: THREE.Color, r0: number, r1: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...base,
    uniforms: { uColor: { value: color.clone() }, uTime: shared.uTime, uPx: shared.uPx, uEnergy: shared.uEnergy, uR0: { value: r0 }, uR1: { value: r1 } },
    vertexShader: /* glsl */ `
      attribute float aAngle;
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aDir;
      uniform float uTime;
      uniform float uPx;
      uniform float uEnergy;
      uniform float uR0;
      uniform float uR1;
      varying float vA;
      void main() {
        float u = fract(uTime * aSpeed * (1.0 + 0.7 * uEnergy) + aPhase);
        float w = aDir > 0.0 ? u : 1.0 - u;
        float r = mix(uR0, uR1, w);
        vec3 p = vec3(cos(aAngle) * r, sin(aAngle) * r, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(1.5, 0.07 * uPx / -mv.z);
        vA = pow(sin(u * 3.14159265), 1.6) * 0.9;
      }`,
    fragmentShader: pointFrag,
  })
}

// ---------------------------------------------------------------- the soft scanning beam and the click's shock ring
export function beamMaterial(shared: Shared, color: THREE.Color, r0: number, r1: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...base,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: color.clone() }, uAngle: { value: 0 }, uAlpha: { value: 0 }, uR0: { value: r0 }, uR1: { value: r1 }, uTime: shared.uTime },
    vertexShader: /* glsl */ `
      varying vec2 vXY;
      void main() {
        vXY = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uAngle;
      uniform float uAlpha;
      uniform float uR0;
      uniform float uR1;
      varying vec2 vXY;
      void main() {
        float r = length(vXY);
        float ang = atan(vXY.y, vXY.x);
        float behind = mod(uAngle - ang, 6.2831853); // 0 at the leading edge, growing behind it
        float wedge = exp(-behind / 0.28) * smoothstep(0.0, 0.015, 6.2831853 - behind);
        float radial = smoothstep(uR0, uR0 + 0.5, r) * (1.0 - smoothstep(uR1 - 0.6, uR1, r));
        float a = wedge * radial * uAlpha * 0.16;
        gl_FragColor = vec4(uColor, a);
      }`,
  })
}

export function shockMaterial(color: THREE.Color): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...base,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: color.clone() }, uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vXY;
      void main() {
        vXY = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uAlpha;
      varying vec2 vXY;
      void main() {
        // the ring is a unit annulus scaled up: fade its inner and outer edges
        float r = length(vXY);
        float e = smoothstep(0.93, 0.99, r) * (1.0 - smoothstep(0.99, 1.0, r));
        gl_FragColor = vec4(uColor, e * uAlpha);
      }`,
  })
}
