// ─────────────────────────────────────────────────────────────
// Post — HDR scene buffer → bloom → motion blur → filmic tone
// map, vignette. The blur is the one a camera with an open
// shutter gives: worked out from the depth of every point and
// the way the camera went. Switched off entirely on devices
// that cannot render to float targets or hold the frame rate.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';

const VERT = `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT = `
  uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold;
  varying vec2 vUv;
  void main(){
    vec3 c = (texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
            + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb) * 0.25;
    c = max(c, vec3(0.0));                              // one broken pixel must not become a glowing blot
    if (!(c.r + c.g + c.b >= 0.0)) c = vec3(0.0);
    c = min(c, vec3(24.0));
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    gl_FragColor = vec4(c * smoothstep(uThreshold, uThreshold + 0.9, l), 1.0);
  }`;

const BLUR = `
  uniform sampler2D tSrc; uniform vec2 uDir;
  varying vec2 vUv;
  void main(){
    vec3 c = texture2D(tSrc, vUv).rgb * 0.227027;
    c += (texture2D(tSrc, vUv + uDir * 1.384615).rgb + texture2D(tSrc, vUv - uDir * 1.384615).rgb) * 0.316216;
    c += (texture2D(tSrc, vUv + uDir * 3.230769).rgb + texture2D(tSrc, vUv - uDir * 3.230769).rgb) * 0.070270;
    gl_FragColor = vec4(c, 1.0);
  }`;

const COMPOSITE = `
  uniform sampler2D tScene, tBloomA, tBloomB;
  uniform highp sampler2D tDepth;
  uniform highp mat4 uBack;
  uniform float uExposure, uBloom, uVignette, uKick, uShutter;        // shutter: how much of the time between two pictures it is open, 0: no blur
  varying vec2 vUv;
  vec3 fit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
  vec3 aces(vec3 c){
    const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
    const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
    return clamp(O * fit(I * (c * uExposure / 0.6)), 0.0, 1.0);
  }
  void main(){
    vec2 d = vUv - 0.5;
    // boost: the edges of the frame split a little, like a wide lens at speed
    vec2 k = d * dot(d, d) * uKick;
    vec3 c = vec3(texture2D(tScene, vUv - k).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv + k).b);
    if (uShutter > 0.0) {
      // where was this point of the picture when the shutter opened?
      highp vec4 was = uBack * vec4(vUv * 2.0 - 1.0, texture2D(tDepth, vUv).r * 2.0 - 1.0, 1.0);
      vec2 v = (was.xy / was.w * 0.5 + 0.5 - vUv) * uShutter;
      v *= min(1.0, 0.07 / max(length(v), 1e-5));
      // alpha 0 marks what moves along with the camera, the rider: that stays sharp, and does not smear into the rest
      v *= smoothstep(0.3, 0.7, texture2D(tScene, vUv).a);
      if (dot(v, v) > 1.5e-6) {
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), n = 1.0;
        for (int i = 0; i < 6; i++) {
          vec4 s = texture2D(tScene, vUv + v * ((float(i) + j) / 6.0));
          float w = smoothstep(0.3, 0.7, s.a);
          c += max(s.rgb, vec3(0.0)) * w; n += w;
        }
        c /= n;
      }
    }
    c = max(c, vec3(0.0));
    if (!(c.r + c.g + c.b >= 0.0)) c = vec3(0.0);
    c += (texture2D(tBloomA, vUv).rgb * 0.55 + texture2D(tBloomB, vUv).rgb * 0.75) * uBloom;
    c = aces(c);
    c *= 1.0 - uVignette * smoothstep(0.25, 0.95, length(d) * 1.25);
    c = mix(pow(c, vec3(1.0 / 2.4)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
    gl_FragColor = vec4(c, 1.0);
  }`;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    const gl = renderer.getContext();
    this.supported = renderer.capabilities.isWebGL2 &&
      !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    if (!this.supported) return;

    const rt = (samples = 0, depth = false) => new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: depth, samples,
    });
    this.mkScene = samples => { const t = rt(samples, true); t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); return t; };
    this.scene = this.mkScene(4);
    this.back = new THREE.Matrix4(); this.was = new THREE.Matrix4(); this.now = new THREE.Matrix4(); this.fresh = true;
    this.a4 = rt(); this.b4 = rt(); this.a8 = rt(); this.b8 = rt();

    const mat = (frag, uniforms) => new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: frag, uniforms,
      depthTest: false, depthWrite: false, toneMapped: false,
    });
    this.bright = mat(BRIGHT, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1.2 } });
    this.blur = mat(BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.comp = mat(COMPOSITE, {
      tScene: { value: null }, tBloomA: { value: null }, tBloomB: { value: null },
      uExposure: { value: 1.2 }, uBloom: { value: 0.6 }, uVignette: { value: 0.22 }, uKick: { value: 0 },
      tDepth: { value: null }, uBack: { value: this.back }, uShutter: { value: 0 },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bright);
    this.quad.frustumCulled = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.samples = 4;
    this.most = 4;                      // multisampling the device can be trusted with
  }

  // Draws one picture and reads a few points of it back. False: the driver threw an error, or it is black.
  works(scene, camera) {
    const gl = this.r.getContext(), px = new Uint16Array(4), { w, h } = this.size;
    for (let i = 0; i < 9 && gl.getError(); i++);
    try {
      this.render(scene, camera);
      let light = 0;
      for (const [x, y] of [[0.5, 0.95], [0.1, 0.8], [0.9, 0.8], [0.1, 0.1], [0.9, 0.1]]) {
        this.r.readRenderTargetPixels(this.scene, Math.floor(w * x), Math.floor(h * y), 1, 1, px);
        if (px[0] || px[1] || px[2]) light++;
      }
      return light > 0 && !gl.getError();
    } catch { return false; }
  }

  // w, h in device pixels
  setSize(w, h, samples = 4) {
    if (!this.supported) return;
    samples = Math.min(samples, this.most);
    if (samples !== this.samples) {
      this.scene.depthTexture.dispose(); this.scene.dispose();
      this.scene = this.mkScene(samples);
      this.samples = samples;
    }
    this.scene.setSize(w, h);
    const w4 = Math.max(2, w >> 2), h4 = Math.max(2, h >> 2);
    const w8 = Math.max(2, w >> 3), h8 = Math.max(2, h >> 3);
    this.a4.setSize(w4, h4); this.b4.setSize(w4, h4);
    this.a8.setSize(w8, h8); this.b8.setSize(w8, h8);
    this.size = { w, h, w4, h4, w8, h8 };
  }

  _pass(material, target) {
    this.quad.material = material;
    this.r.setRenderTarget(target);
    this.r.render(this.quad, this.cam);
  }

  // shutter: seconds it is open (0: no motion blur), dt: seconds since the last picture
  render(scene, camera, { exposure = 1.2, bloom = 0.6, kick = 0, shutter = 0, dt = 0 } = {}) {
    const r = this.r, s = this.size, c = this.comp.uniforms;
    this.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    c.uShutter.value = dt > 0 && !this.fresh ? Math.min(shutter / dt, 3) : 0;
    if (c.uShutter.value > 0) this.back.copy(this.now).invert().premultiply(this.was);
    if (dt > 0 || this.fresh) { this.was.copy(this.now); this.fresh = dt <= 0; }
    r.setRenderTarget(this.scene);
    r.render(scene, camera);

    // bright parts → quarter res, blurred
    this.bright.uniforms.tSrc.value = this.scene.texture;
    this.bright.uniforms.uTexel.value.set(1 / s.w, 1 / s.h);
    this._pass(this.bright, this.a4);
    const blur = (src, dst, dx, dy) => {
      this.blur.uniforms.tSrc.value = src.texture;
      this.blur.uniforms.uDir.value.set(dx, dy);
      this._pass(this.blur, dst);
    };
    blur(this.a4, this.b4, 1 / s.w4, 0);
    blur(this.b4, this.a4, 0, 1 / s.h4);
    // a second, wider halo at eighth res
    blur(this.a4, this.b8, 1 / s.w8, 0);
    blur(this.b8, this.a8, 0, 1 / s.h8);
    blur(this.a8, this.b8, 1.6 / s.w8, 0);
    blur(this.b8, this.a8, 0, 1.6 / s.h8);

    const u = this.comp.uniforms;
    u.tScene.value = this.scene.texture;
    u.tDepth.value = this.scene.depthTexture;
    u.tBloomA.value = this.a4.texture;
    u.tBloomB.value = this.a8.texture;
    u.uExposure.value = exposure;
    u.uBloom.value = bloom;
    u.uKick.value = kick;
    this._pass(this.comp, null);
  }
}
