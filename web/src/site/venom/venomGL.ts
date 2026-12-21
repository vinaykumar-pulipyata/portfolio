/**
 * The symbiote's surface. A small WebGL1 renderer: it draws the original portrait, lets the coverage field eat into it (a dark bruise around the front,
 * a contact shadow, then a wet, lit body), and where the field is solid it shows the supplied final image, untouched.
 */

const VERT = `
attribute vec2 p;
varying vec2 vUv;
void main() {
  vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  gl_Position = vec4(p, 0.0, 1.0);
}`

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uOrig;
uniform sampler2D uFinal;
uniform sampler2D uField;
uniform float uTime;
uniform float uFin;     // 0..1: the last of the portrait gives way to the final image
uniform float uCrop;    // how much of the image's height is on screen
uniform vec2 uTexel;    // one grid cell, in image uv
uniform float uAspect;  // image height / width
uniform float uTone;    // 0: a black symbiote, 1: a white one

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.1 + 5.2) + 0.15 * vnoise(p * 4.3 + 1.7); }

float cover(vec2 uv) { return texture2D(uField, uv).r; }
float revealAt(vec2 uv) { return texture2D(uField, uv).a; }
// the body's height: round at its edges like a bead of something heavy
float prof(float c) { return sqrt(clamp((c - 0.28) / 0.5, 0.0, 1.0)); }

void main() {
  vec2 uv = vec2(vUv.x, vUv.y * uCrop);
  vec4 o = texture2D(uOrig, uv);
  vec4 f = texture2D(uFinal, uv);

  // the edge is never a clean curve: it trembles, and bulges where it is hungry
  vec2 q = uv * vec2(1.0, uAspect) * 30.0;
  vec2 warp = (vec2(fbm(q + uTime * 0.35), fbm(q + 9.7 - uTime * 0.3)) - 0.5) * 0.012;
  vec2 w = uv + warp;
  float s = uTexel.x;

  float c = cover(w);
  // loose strands out in the air draw back into the body as the takeover matures: their edge shrinks until they are gone
  float inFig = smoothstep(0.1, 0.6, max(o.a, f.a));
  float th = 0.30 + smoothstep(4.4, 6.4, uTime) * (1.0 - inFig) * 0.75;
  float body = smoothstep(th, th + 0.04, c);

  // lighting off two height fields: the tight rounding of every strand, and the broad dome of a mass
  float hL = prof(cover(w - vec2(s * 1.4, 0.0)));
  float hR = prof(cover(w + vec2(s * 1.4, 0.0)));
  float hU = prof(cover(w - vec2(0.0, s * 1.4)));
  float hD = prof(cover(w + vec2(0.0, s * 1.4)));
  float wL = cover(w - vec2(s * 4.5, 0.0));
  float wR = cover(w + vec2(s * 4.5, 0.0));
  float wU = cover(w - vec2(0.0, s * 4.5));
  float wD = cover(w + vec2(0.0, s * 4.5));
  vec2 g = vec2(hL - hR, hU - hD) * 2.4 + vec2(wL - wR, wU - wD) * 1.5;
  // slow swells across the body, as if it were breathing
  g += (vec2(vnoise(q * 0.7 + uTime * 0.5), vnoise(q * 0.7 + 4.0 - uTime * 0.45)) - 0.5) * 0.28 * body;
  // the skin itself: fine ridged veins and a pitted microtexture, only on solid body
  vec2 vq = uv * vec2(1.0, uAspect) * 150.0;
  float vein = 1.0 - abs(2.0 * fbm(vq * 0.55 + vec2(2.0, uTime * 0.05)) - 1.0);
  vein = smoothstep(0.82, 0.97, vein);
  float pit = vnoise(vq * 2.4) - 0.5;
  float solid = smoothstep(0.45, 0.8, c) * mix(1.0, 0.3, uTone);
  g += vec2(vnoise(vq + 3.0) - vnoise(vq - 3.0), vnoise(vq.yx + 5.0) - vnoise(vq.yx - 5.0)) * 0.22 * solid;
  g += vec2(vein * 0.35, -vein * 0.25) * solid;
  vec3 n = normalize(vec3(g, 1.0));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 L = normalize(vec3(-0.5, -0.65, 0.6));
  vec3 H = normalize(L + V);
  float nl = max(dot(n, L), 0.0);
  float nh = max(dot(n, H), 0.0);
  float spec = pow(nh, 110.0) * 1.5 + pow(nh, 24.0) * 0.4;
  vec3 L2 = normalize(vec3(0.75, 0.4, 0.45));
  float spec2 = pow(max(dot(n, normalize(L2 + V)), 0.0), 70.0) * 0.5;
  vec3 r = reflect(-V, n);
  float tilt = clamp(length(n.xy) * 2.2, 0.0, 1.0);
  float env = (0.04 + 0.45 * smoothstep(-0.2, 0.9, -r.y) + 0.2 * pow(max(dot(r, L), 0.0), 6.0)) * tilt;
  float fres = pow(1.0 - max(n.z, 0.0), 2.2);
  vec3 blackCol = vec3(0.012, 0.013, 0.016) + vec3(0.34, 0.36, 0.4) * (env * 0.55 + fres * 0.5) + vec3(0.03) * nl
               + vec3(0.97, 0.98, 1.0) * spec + vec3(0.55, 0.64, 0.82) * spec2;
  // the white one: pearl, shaded blue-grey in its folds, with the same wet highlights
  vec3 whiteCol = vec3(0.93, 0.94, 0.965) * (0.46 + 0.54 * nl) * (1.0 - 0.3 * fres) + vec3(0.1, 0.11, 0.14) * (1.0 - nl) * tilt
               + vec3(0.2, 0.22, 0.26) * env + vec3(1.0) * spec * 0.85 + vec3(0.7, 0.78, 0.92) * spec2 * 0.5;
  vec3 bodyCol = mix(blackCol, min(whiteCol, vec3(1.0)), uTone);
  bodyCol *= 1.0 - 0.3 * vein * solid + pit * 0.1 * solid;
  // thin rims are a little translucent: the portrait shows through them
  float thick = smoothstep(0.32, 0.6, c);
  float bodyA = body * mix(0.84 + 0.16 * thick, 0.66 + 0.34 * thick, uTone);

  // what the black does to the portrait before it arrives: a bruise, and a soft shadow on the figure (never in the air)
  float wide = 0.2 * (cover(uv + uTexel * vec2(4.0, 0.0)) + cover(uv - uTexel * vec2(4.0, 0.0)) + cover(uv + uTexel * vec2(0.0, 4.0)) + cover(uv - uTexel * vec2(0.0, 4.0)) + cover(uv));
  float bruise = smoothstep(0.05, 0.3, c);
  float shadow = smoothstep(0.03, 0.5, wide) * 0.4;
  vec3 baseRgb = mix(o.rgb * (1.0 - 0.6 * bruise), o.rgb + (vec3(0.82) - o.rgb) * 0.55 * bruise, uTone) * (1.0 - shadow * (1.0 - 0.6 * uTone));
  float baseA = o.a;

  // thin membranes drawn between nearby strands: a translucent, sheeny film that has not yet become body
  float memb = smoothstep(0.07, 0.3, wide) * (1.0 - body) * 0.5;
  vec3 membCol = mix(vec3(0.02, 0.022, 0.028) + vec3(0.35) * spec * 0.6, vec3(0.9, 0.92, 0.96) * (0.55 + 0.45 * nl), uTone);
  baseRgb = mix(baseRgb, membCol, memb * baseA);

  // body over portrait, premultiplied
  float a = bodyA + baseA * (1.0 - bodyA);
  vec3 pm = bodyCol * bodyA + baseRgb * baseA * (1.0 - bodyA);

  // black that has been black for a while gives way to the real final image
  // (read a cell and a half around, so the seam where the head is left out settles with the body beside it)
  float rv = max(max(revealAt(w + vec2(s * 1.5, 0.0)), revealAt(w - vec2(s * 1.5, 0.0))), max(revealAt(w + vec2(0.0, s * 1.5)), revealAt(w - vec2(0.0, s * 1.5))));
  float reveal = smoothstep(0.25, 0.95, max(rv, revealAt(w)));
  reveal = max(reveal, uFin);
  vec3 fpm = f.rgb * f.a;
  fpm += vec3(0.9, 0.93, 1.0) * (spec * 0.4 + spec2 * 0.25) * (1.0 - uFin) * body * f.a * (1.0 - 0.8 * uTone);
  pm = mix(pm, fpm, reveal);
  a = mix(a, f.a, reveal);

  gl_FragColor = vec4(pm, a);
}`

export interface VenomGL {
  /** Upload the field (rows of 0..255) and draw. */
  draw(field: Uint8Array, time: number, fin: number): void
  resize(cssW: number, cssH: number, dpr: number): void
  dispose(): void
}

export function createVenomGL(canvas: HTMLCanvasElement, orig: TexImageSource, fin: TexImageSource, gridW: number, gridH: number, crop: number, aspect: number, tone: number): VenomGL | null {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(s))
      return null
    }
    return s
  }
  const vs = compile(gl.VERTEX_SHADER, VERT)
  const fs = compile(gl.FRAGMENT_SHADER, FRAG)
  if (!vs || !fs) return null
  const prog = gl.createProgram()!
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog)

  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

  const tex = (unit: number, src: TexImageSource | null, linear = true) => {
    const t = gl.createTexture()!
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0)
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  const tOrig = tex(0, orig)
  const tFinal = tex(1, fin)
  const tField = tex(2, null)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, gridW, gridH, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, new Uint8Array(gridW * gridH * 2))

  const u = (n: string) => gl.getUniformLocation(prog, n)
  gl.uniform1i(u('uOrig'), 0)
  gl.uniform1i(u('uFinal'), 1)
  gl.uniform1i(u('uField'), 2)
  gl.uniform1f(u('uCrop'), crop)
  gl.uniform1f(u('uAspect'), aspect)
  gl.uniform1f(u('uTone'), tone)
  gl.uniform2f(u('uTexel'), 1 / gridW, 1 / gridH)
  const uTime = u('uTime')
  const uFin = u('uFin')
  gl.clearColor(0, 0, 0, 0)
  gl.disable(gl.BLEND)

  return {
    resize(cssW, cssH, dpr) {
      const w = Math.max(1, Math.round(cssW * dpr))
      const h = Math.max(1, Math.round(cssH * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, w, h)
    },
    draw(field, time, finV) {
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, tField)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gridW, gridH, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, field)
      gl.uniform1f(uTime, time)
      gl.uniform1f(uFin, finV)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },
    dispose() {
      gl.deleteTexture(tOrig)
      gl.deleteTexture(tFinal)
      gl.deleteTexture(tField)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}