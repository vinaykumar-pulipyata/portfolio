// The sky seen through the window: a shader, not a picture. Every pixel is a direction in the sky, taken
// from the camera through that point of the window, so the sun and the moon sit in the sky and shift as
// the visitor walks (parallax), the way a real window shows them.
//
//  - the sky's colour follows the sun's real altitude (night, twilight, golden hour, day)
//  - the sun is a hot disc with a glow; the moon is a lit sphere, so its phase and the tilt of its
//    bright side are right for the date (the terminator comes from the lighting, not from a drawing)
//  - stars and a faint Milky Way at night, clouds that are lit from the sun's side, layered hills with
//    haze, and a few lights in the valleys after dark
import * as THREE from 'three'
import { composeInWindow, heavens, toRoom } from './astro'

const vertex = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

const fragment = /* glsl */ `
precision highp float;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uMoonRight;
uniform vec3 uMoonUp;
uniform vec3 uMoonLight; // the light on the moon in its own frame: x right, y up, z toward us
uniform float uSunAlt;   // the sun's real altitude, degrees
uniform float uTime;
uniform float uCloud;
varying vec3 vWorld;

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return s;
}
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }

// the sky's colours by the sun's altitude (degrees): at the zenith and at the horizon
const float KA[7] = float[7](-20.0, -12.0, -6.0, 0.0, 6.0, 20.0, 50.0);
const vec3 KZ[7] = vec3[7](vec3(0.008, 0.012, 0.03), vec3(0.02, 0.035, 0.09), vec3(0.06, 0.11, 0.26), vec3(0.15, 0.30, 0.55), vec3(0.22, 0.43, 0.78), vec3(0.25, 0.50, 0.88), vec3(0.18, 0.45, 0.90));
const vec3 KH[7] = vec3[7](vec3(0.02, 0.03, 0.07), vec3(0.07, 0.08, 0.17), vec3(0.50, 0.33, 0.45), vec3(1.0, 0.55, 0.30), vec3(0.98, 0.74, 0.52), vec3(0.72, 0.83, 0.95), vec3(0.65, 0.80, 0.96));
void palette(float a, out vec3 z, out vec3 h) {
  a = clamp(a, -20.0, 50.0);
  z = KZ[0];
  h = KH[0];
  for (int i = 0; i < 6; i++) {
    float t = smoothstep(KA[i], KA[i + 1], a);
    z = mix(z, KZ[i + 1], t);
    h = mix(h, KH[i + 1], t);
  }
}

void main() {
  vec3 rd = normalize(vWorld - cameraPosition);
  // From eye height most of a window would show the ground; lift the horizon so the sky has room.
  rd = normalize(rd + vec3(0.0, 0.40, 0.0));

  vec3 zen;
  vec3 hor;
  palette(uSunAlt, zen, hor);
  zen = lin(zen);
  hor = lin(hor);
  float day = smoothstep(-6.0, 8.0, uSunAlt);
  float night = 1.0 - smoothstep(-16.0, -4.0, uSunAlt);
  float sunUp = smoothstep(-8.0, 2.0, uSunAlt);
  vec3 sunCol = mix(vec3(1.0, 0.42, 0.16), vec3(1.0, 0.93, 0.80), smoothstep(0.0, 25.0, uSunAlt));

  // the dome: horizon to zenith
  float el = max(rd.y, 0.0);
  vec3 sky = mix(hor, zen, smoothstep(0.0, 0.9, pow(el, 0.45)));

  // the sun: a wide glow, a tight glow, and the disc itself
  float cs = clamp(dot(rd, uSunDir), -1.0, 1.0);
  float sd = max(cs, 0.0);
  sky += sunCol * (pow(sd, 6.0) * 0.14 + pow(sd, 48.0) * 0.40 + pow(sd, 400.0) * 1.4) * sunUp;
  float disc = smoothstep(0.034, 0.030, acos(cs));
  sky = mix(sky, sunCol * 14.0, disc * sunUp);

  // stars, and a faint Milky Way
  float moonVis = smoothstep(-0.02, 0.05, uMoonDir.y);
  float fr = (1.0 + uMoonLight.z) * 0.5; // how much of the moon is lit
  if (night > 0.01 && rd.y > 0.0) {
    vec3 p = rd * 130.0;
    vec3 c = floor(p);
    vec3 f = fract(p) - 0.5;
    float h = hash31(c);
    vec3 off = vec3(hash31(c + 7.1), hash31(c + 13.7), hash31(c + 3.3)) - 0.5;
    float d = length(f - off * 0.5);
    float tw = 0.75 + 0.25 * sin(uTime * 2.5 + h * 60.0);
    float b = step(0.990, h) * smoothstep(0.26, 0.0, d) * (0.4 + 1.6 * hash31(c + 1.9)) * tw;
    vec3 sc = mix(vec3(0.8, 0.9, 1.0), vec3(1.0, 0.9, 0.75), hash31(c + 5.5));
    float dimMoon = 1.0 - 0.8 * moonVis * fr * exp(-pow(acos(clamp(dot(rd, uMoonDir), -1.0, 1.0)) / 0.6, 2.0));
    sky += sc * b * night * smoothstep(0.0, 0.25, rd.y) * dimMoon;
    vec3 mwn = normalize(vec3(0.3, 0.6, 0.7));
    float band = exp(-pow(dot(rd, mwn) * 5.0, 2.0));
    sky += vec3(0.08, 0.09, 0.14) * band * (0.4 + 0.6 * fbm(rd.xz * 6.0 + rd.y * 3.0)) * night * 0.5 * smoothstep(0.0, 0.2, rd.y);
  }

  // the moon: a sphere lit from the side the real sun is on
  const float MR = 0.034;
  float ma = acos(clamp(dot(rd, uMoonDir), -1.0, 1.0));
  sky += vec3(0.55, 0.62, 0.80) * exp(-ma * ma / (0.16 * 0.16)) * 0.06 * fr * night * moonVis;
  if (ma < MR * 1.2) {
    vec3 v = rd - uMoonDir * dot(rd, uMoonDir);
    vec2 q = vec2(dot(v, uMoonRight), dot(v, uMoonUp)) / MR;
    float r2 = dot(q, q);
    if (r2 < 1.2) {
      float r = sqrt(r2);
      float nz = sqrt(max(1.0 - r2, 0.0));
      vec3 n = vec3(q, nz);
      float lit = smoothstep(-0.04, 0.12, dot(n, uMoonLight));
      float seas = fbm(q * 1.6 + vec2(3.1, 1.7));
      float alb = 0.82 - 0.38 * smoothstep(0.50, 0.68, seas); // the dark seas
      alb -= 0.10 * smoothstep(0.70, 0.95, vnoise(q * 16.0)); // craters
      alb += 0.06 * (vnoise(q * 38.0) - 0.5);
      vec3 tint = mix(vec3(1.0, 0.78, 0.55), vec3(0.95, 0.97, 1.0), smoothstep(0.0, 0.35, uMoonDir.y)); // a low moon is yellow
      vec3 moon = tint * alb * (0.7 + 0.3 * nz) * (lit * 1.5 + 0.075); // 0.035: earthshine on the dark side
      // by day only the lit part shows (a new moon is invisible); at night the dark side shows faintly, by earthshine
      float seen = lit * mix(1.0, 0.7, day) + (1.0 - lit) * night * 0.9;
      sky = mix(sky, moon, smoothstep(1.0, 0.965, r) * moonVis * seen);
    }
  }

  // clouds, lit from the sun's side
  if (rd.y > 0.0) {
    vec2 uv = rd.xz / (rd.y + 0.18) * 1.3 + vec2(uTime * 0.006, uTime * 0.002);
    float n = fbm(uv * 1.4);
    float n2 = fbm(uv * 3.1 + 5.2);
    float cov = smoothstep(1.0 - uCloud, 1.0 - uCloud + 0.22, n * 0.75 + n2 * 0.35 - 0.1) * smoothstep(0.0, 0.22, rd.y);
    float toward = fbm(uv * 1.4 + normalize(uSunDir.xz + 1e-4) * 0.18);
    float lighter = clamp((n - toward) * 3.0 + 0.5, 0.0, 1.0);
    vec3 litCol = mix(sunCol * 1.15, vec3(1.0), smoothstep(0.0, 30.0, uSunAlt));
    vec3 shade = mix(hor * 0.6, sky * 0.8, 0.5);
    float sunlit = smoothstep(-10.0, -1.0, uSunAlt); // clouds stay lit a while after the sun has set, high up
    vec3 cc = mix(shade, litCol, lighter) * (0.06 + 0.94 * sunlit) + vec3(0.03, 0.04, 0.08) * night * (0.6 + 0.8 * moonVis * fr);
    sky = mix(sky, cc, cov * 0.9);
  }

  // layered hills with haze, then the near ground; lit windows in the valleys after dark
  float az = atan(rd.z, rd.x);
  float h1 = 0.035 + 0.05 * fbm(vec2(az * 2.2, 1.0)) + 0.02 * fbm(vec2(az * 7.0, 4.0));
  float h2 = 0.05 * fbm(vec2(az * 3.4 + 9.0, 2.0)) - 0.01;
  vec3 haze = hor * (0.35 + 0.65 * day);
  vec3 farHills = mix(lin(vec3(0.20, 0.27, 0.30)) * (0.08 + 0.92 * day), haze, 0.62);
  vec3 nearHills = lin(vec3(0.2, 0.32, 0.19)) * (0.06 + 0.94 * day) * mix(vec3(1.0), vec3(1.5, 0.95, 0.75), smoothstep(14.0, 0.0, uSunAlt) * day);
  float lights = step(0.99, hash21(floor(vec2(az * 260.0, rd.y * 260.0)))) * night;
  farHills += vec3(1.0, 0.7, 0.35) * lights * 0.35 * step(h2, rd.y);
  float onFar = smoothstep(0.0015, -0.0015, rd.y - h1);
  sky = mix(sky, farHills, onFar);
  float onNear = smoothstep(0.0015, -0.0015, rd.y - h2);
  vec3 ground = nearHills * (0.75 + 0.5 * fbm(vec2(az * 40.0, rd.y * 70.0)));
  sky = mix(sky, ground, onNear);

  vec3 col = vec3(1.0) - exp(-sky * 1.2); // a soft shoulder, so the sun and the glow roll off to white instead of clipping
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`

export function createSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(1, 0.3, 0) },
      uMoonDir: { value: new THREE.Vector3(1, 0.3, 0) },
      uMoonRight: { value: new THREE.Vector3(0, 0, 1) },
      uMoonUp: { value: new THREE.Vector3(0, 1, 0) },
      uMoonLight: { value: new THREE.Vector3(0, 0, 1) },
      uSunAlt: { value: 30 },
      uTime: { value: 0 },
      uCloud: { value: 0.5 },
    },
    toneMapped: false,
    fog: false,
  })
}

/** Aim the sky at a moment: where the sun and the moon are, how the moon is lit, how cloudy the day is (a plain function: it mutates the material). */
export function applySky(mat: THREE.ShaderMaterial, date: Date) {
  const h = heavens(date)
  const [sa, sz] = composeInWindow(h.sun.alt, h.sun.az)
  const [ma, mz] = composeInWindow(h.moon.alt, h.moon.az, true)
  const sun = new THREE.Vector3(...toRoom(sa, sz))
  const moon = new THREE.Vector3(...toRoom(ma, mz))
  const right = new THREE.Vector3().crossVectors(moon, new THREE.Vector3(0, 1, 0)).normalize()
  const up = new THREE.Vector3().crossVectors(right, moon).normalize()
  // the moon's bright side faces the sun: find the sun's direction on the moon's disc, then light it from there at the real phase angle
  const toSun = sun.clone().addScaledVector(moon, -sun.dot(moon))
  const theta = Math.atan2(toSun.dot(up), toSun.dot(right))
  const i = h.moonPhaseAngle
  const u = mat.uniforms
  u.uSunDir.value.copy(sun)
  u.uMoonDir.value.copy(moon)
  u.uMoonRight.value.copy(right)
  u.uMoonUp.value.copy(up)
  u.uMoonLight.value.set(Math.sin(i) * Math.cos(theta), Math.sin(i) * Math.sin(theta), Math.cos(i))
  u.uSunAlt.value = (h.sun.alt * 180) / Math.PI
  const dayIndex = Math.floor(date.getTime() / 86400000) // today's cloudiness: the same all day, different tomorrow
  const r = Math.abs(Math.sin(dayIndex * 12.9898) * 43758.5453) % 1
  u.uCloud.value = 0.35 + 0.3 * r
}

export const tickSky = (mat: THREE.ShaderMaterial, seconds: number) => {
  mat.uniforms.uTime.value = seconds
}
