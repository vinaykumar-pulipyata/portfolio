import * as THREE from 'three'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'

// A shallow depth of field for the camera's move in on the laptop: the screen stays sharp and the room behind it (and the desk in front of
// it) softens a little, then comes back. It reads the scene's depth (kept in the render target's depth texture), turns it into a distance,
// and blurs each pixel by how far its distance is from the focus distance, with twelve taps on a spiral. Only drawn while `amount` > 0.
const FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tDepth;
  uniform float uFocus;
  uniform float uAmount;
  uniform float uMaxPx;
  uniform float uNear;
  uniform float uFar;
  uniform vec2 uTexel;
  varying vec2 vUv;

  float distanceAt(vec2 uv) {
    float d = texture2D(tDepth, uv).x;
    return (uNear * uFar) / (uFar - d * (uFar - uNear)); // distance from the camera for a perspective depth value
  }
  float cocAt(float dist) {
    return clamp(abs(dist - uFocus) / max(uFocus, 0.001), 0.0, 1.0) * uAmount * uMaxPx;
  }

  void main() {
    float coc = cocAt(distanceAt(vUv));
    if (coc < 0.35) {
      gl_FragColor = texture2D(tDiffuse, vUv);
      return;
    }
    vec4 sum = texture2D(tDiffuse, vUv);
    float wsum = 1.0;
    for (int i = 0; i < 12; i++) {
      float fi = float(i) + 0.5;
      float a = fi * 2.399963; // golden angle
      float r = sqrt(fi / 12.0) * coc;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
      // a sharp thing in front of a blurred one must not bleed into it: a sample counts less if it is much sharper than this pixel
      float w = clamp(cocAt(distanceAt(uv)) / max(coc, 0.001), 0.15, 1.0);
      sum += texture2D(tDiffuse, uv) * w;
      wsum += w;
    }
    gl_FragColor = sum / wsum;
  }
`

export class FocusPass extends Pass {
  private readonly quad: FullScreenQuad
  private readonly material: THREE.ShaderMaterial
  private readonly camera: THREE.PerspectiveCamera

  constructor(camera: THREE.PerspectiveCamera) {
    super()
    this.camera = camera
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        uFocus: { value: 10 },
        uAmount: { value: 0 },
        uMaxPx: { value: 6 },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
        uTexel: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
    })
    this.quad = new FullScreenQuad(this.material)
    this.needsSwap = true
  }

  /** The picture's size in drawing-buffer pixels, so the blur is the same size on screen at any pixel density. */
  setSize(width: number, height: number) {
    this.material.uniforms.uTexel.value.set(1 / width, 1 / height)
    this.material.uniforms.uMaxPx.value = Math.max(3, (height / 1080) * 7)
  }

  set(amount: number, distance: number) {
    this.material.uniforms.uAmount.value = amount
    this.material.uniforms.uFocus.value = distance
    this.enabled = amount > 0.01
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const u = this.material.uniforms
    u.tDiffuse.value = readBuffer.texture
    u.tDepth.value = readBuffer.depthTexture
    u.uNear.value = this.camera.near
    u.uFar.value = this.camera.far
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer)
    this.quad.render(renderer)
  }

  dispose() {
    this.material.dispose()
    this.quad.dispose()
  }
}
