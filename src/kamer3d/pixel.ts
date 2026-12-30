import * as THREE from "three";

/** Beperkt, gedempt palet in de sfeer van oude kantoorspellen. Elke pixel van de kamer krijgt een van deze kleuren. */
const PALET = ["0d0c0a", "1a1814", "2a2620", "3c362b", "544b3a", "6f644c", "8d8063", "ada07c", "cdc29b", "e8e0c0", "1a241b", "2b3a2a", "3f543c", "5a7352", "7c976d", "a5bd92", "240d0b", "4a1610", "7d2416", "b8361d", "e8693a", "3f2612", "6b3f12", "a8661a", "e09a2b", "ffd06a", "1c2c3a", "35526a", "6b8ea3", "fff6d8"];

/** Tekent de scène klein, zet elke pixel om naar het palet met een vast rasterpatroon en laat de browser hem hoekig vergroten. */
export class Pixelbeeld {
  private rt = new THREE.WebGLRenderTarget(1, 1, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, type: THREE.HalfFloatType });
  private s = new THREE.Scene(); private c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private m: THREE.ShaderMaterial;
  constructor(private r: THREE.WebGLRenderer) {
    const p = PALET.map((h) => new THREE.Vector3(...[0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)));
    this.m = new THREE.ShaderMaterial({
      uniforms: { beeld: { value: this.rt.texture }, palet: { value: p } }, depthTest: false, depthWrite: false,
      vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: `varying vec2 v; uniform sampler2D beeld; uniform vec3 palet[${p.length}];
        float b2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
        vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
        void main(){ vec3 k = pow(aces(texture2D(beeld, v).rgb * 1.1), vec3(1. / 2.2));
          float d = b2(gl_FragCoord.xy * .5) * .25 + b2(gl_FragCoord.xy) - .375; k += d * .075; float l = dot(k, vec3(.3, .59, .11)); k = mix(vec3(l) * vec3(.97, 1.01, .93), k, .62 + .5 * smoothstep(.45, .8, max(k.r, max(k.g, k.b)) - min(k.r, min(k.g, k.b))));
          vec3 beste = palet[0]; float af = 9.;
          for (int i = 0; i < ${p.length}; i++) { vec3 e = (k - palet[i]) * vec3(.9, 1.2, .8); float q = dot(e, e); if (q < af) { af = q; beste = palet[i]; } }
          gl_FragColor = vec4(beste, 1.); }`,
    });
    this.s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m));
  }
  maat(b: number, h: number) { this.rt.setSize(b, h); }
  teken(s: THREE.Scene, c: THREE.Camera) { this.r.setRenderTarget(this.rt); this.r.render(s, c); this.r.setRenderTarget(null); this.r.render(this.s, this.c); }
  weg() { this.rt.dispose(); this.m.dispose(); }
}
