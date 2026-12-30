import * as THREE from "three";
import { KAMER } from "./laad";
import { vlak, WALM } from "./vuur";

type RGB = [number, number, number];
/** Alles wat de sfeer van de kamer bepaalt. Tussen twee sferen wordt elke waarde vloeiend gemengd. */
export interface Sfeer {
  tl: RGB; amb: RGB; alarm: number; vuur: number; stroom: number; ziek: number; mist: RGB; dicht: number; kern: RGB; onrust: number; bundel: number;
  bliksem: number; water: number; code: number; nevel: number; nevelKleur: RGB; hemel: RGB; hemelKracht: number; weerschijn: number;
  /** Zichtbaarheid van de panelen die niet aan de beurt zijn. */ schim: number; werk: number; werkKleur: RGB;
}
const NORMAAL: Sfeer = {
  tl: [1.9, 2.05, 1.7], amb: [.05, .055, .05], alarm: 0, vuur: 0, stroom: 1, ziek: 0, mist: [.03, .036, .026], dicht: .01, kern: [.05, .42, 1.1], onrust: 0, bundel: 0,
  bliksem: 0, water: 0, code: 0, nevel: 0, nevelKleur: [.1, .07, .055], hemel: [.92, 1, .95], hemelKracht: .8, weerschijn: .38, schim: 1, werk: 14, werkKleur: [1, .95, .86],
};
/** Index is het aantal herstelde panelen. Aan het begin en aan het einde is de kamer normaal. */
export const SFEREN: Sfeer[] = [
  NORMAAL,
  // na 01: de stroom valt uit, alleen het volgende paneel brandt nog; af en toe slaat er een vonkenboog over
  { ...NORMAAL, tl: [0, 0, 0], amb: [.007, .010, .018], stroom: .03, ziek: 1, mist: [.002, .003, .007], dicht: .05, kern: [.008, .03, .10], bliksem: 1, hemel: [.35, .5, .9], hemelKracht: .05, weerschijn: .05, schim: .06, werk: 20 },
  // na 02: groot alarm, de hele kamer is rood
  { ...NORMAAL, tl: [.10, .008, .005], amb: [.17, .007, .005], alarm: 2.6, ziek: 1, mist: [.075, .003, .002], dicht: .09, kern: [1.1, .04, .02], onrust: 1, bundel: 1, hemel: [1, .12, .08], hemelKracht: .5, weerschijn: .2, schim: .75, werk: 11, werkKleur: [1, .6, .5] },
  // na 03: de koelleidingen barsten en het water stijgt
  { ...NORMAAL, tl: [.22, .50, .50], amb: [.018, .065, .075], stroom: .7, ziek: 1, mist: [.010, .055, .062], dicht: .06, kern: [.03, .55, .62], onrust: .5, water: 1, nevel: .8, nevelKleur: [.05, .13, .14], hemel: [.45, 1, 1], hemelKracht: .45, weerschijn: .3, werk: 13 },
  // na 04: de kamer staat in brand
  { ...NORMAAL, tl: [.06, .045, .03], amb: [.055, .02, .008], vuur: 1.9, ziek: 1, mist: [.065, .024, .007], dicht: .09, kern: [1.1, .32, .03], onrust: 1, nevel: 1, hemel: [1, .6, .35], hemelKracht: .5, weerschijn: .25, schim: .85, werk: 12, werkKleur: [1, .85, .65] },
  // na 05: Rode Ruis neemt de kamer over, codetekens stromen over de muren
  { ...NORMAAL, tl: [.03, .11, .05], amb: [.007, .028, .013], stroom: .6, ziek: 1, mist: [.002, .015, .006], dicht: .05, kern: [.08, 1, .3], onrust: .8, code: 1, hemel: [.4, 1, .55], hemelKracht: .25, weerschijn: .15, schim: .5, werk: 13 },
  NORMAAL,
];

export function meng(w: number[]): Sfeer {
  const uit = {} as Record<string, number | number[]>;
  for (const k of Object.keys(NORMAAL) as (keyof Sfeer)[]) uit[k] = Array.isArray(NORMAAL[k]) ? [0, 1, 2].map((i) => w.reduce((s, x, n) => s + x * (SFEREN[n][k] as number[])[i], 0)) : w.reduce((s, x, n) => s + x * (SFEREN[n][k] as number), 0);
  return uit as unknown as Sfeer;
}

/** Tekens voor de overname: 8 bij 4 vakjes met willekeurige cyrillische letters en cijfers, zonder betekenis. */
export function tekens(): THREE.Texture {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, 512, 256); g.fillStyle = "#fff"; g.font = "500 54px 'IBM Plex Mono', monospace"; g.textAlign = "center"; g.textBaseline = "middle";
  [..."ЖДЯФЩЮБГЛПЦЧШЫЭИ01З7Ц01ЯДЖФ10ЮЩЛ"].forEach((t, i) => g.fillText(t, i % 8 * 64 + 32, (i >> 3) * 64 + 34)); const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}

const HOEKEN = [1, 2, 3, 4, 5].map((i) => { const a = KAMER.panelen[i], b = KAMER.panelen[i + 1], x = a.x + b.x, y = a.y + b.y, l = Math.hypot(x, y); return new THREE.Vector2(x / l, -y / l); });   // tussen twee consoles

const STRAAL_FRAG = `void main(){ float x = abs(v.x - .5) * 2.; float s = fbm(vec2(v.x * 9. + z, v.y * 3. + t * 3.4)); float b = .30 + .5 * (1. - v.y) * (1. - v.y); float a = smoothstep(b, b * .2, x + (s - .5) * .35) * (.35 + .8 * s) * smoothstep(1., .98, v.y) * k; gl_FragColor = vec4(mix(vec3(.10, .32, .36), vec3(.75, 1., 1.), s * s * 1.4), a * .75); }`;
const WATER_V = "varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
const WATER_F = `varying vec3 p; uniform float t, k; uniform vec2 bron[5]; uniform vec3 kern; uniform sampler2D ruis;
void main(){
  vec2 q = p.xz; if (dot(q, q) > 20.) discard; vec2 g = vec2(texture2D(ruis, q * .32 + vec2(t * .03, t * .02)).r - texture2D(ruis, q * .32 + vec2(.02 + t * .03, t * .02)).r, texture2D(ruis, q * .41 - vec2(t * .025, 0.)).r - texture2D(ruis, q * .41 - vec2(t * .025, -.02)).r) * 1.6;
  for (int i = 0; i < 5; i++) { vec2 d = q - bron[i]; float l = length(d); g += d / (l + .05) * sin(l * 17. - t * 7.) * .16 * exp(-l * 1.1); }
  vec3 N = normalize(vec3(g.x, 1., g.y)), V = normalize(cameraPosition - p), R = reflect(-V, N); float f = .06 + .94 * pow(1. - max(dot(N, V), 0.), 4.);
  vec2 h = q + R.xz * (3. / max(R.y, .15)); float lamp = smoothstep(.28, .1, abs(length(h) - 1.6)); float raam = smoothstep(.3, .9, R.z) * smoothstep(.7, .2, R.y);
  vec3 c = vec3(.006, .085, .095) + f * vec3(.08, .30, .32) + lamp * vec3(.35, .8, .75) * (.25 + f) + raam * kern * f * 1.4 + pow(max(0., g.x + g.y), 2.) * vec3(1.5, 2.6, 2.6);
  gl_FragColor = vec4(c, k * clamp(.62 + f, 0., .94));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Extra effecten die maar in één sfeer te zien zijn. */
export function maakEffecten(s: THREE.Scene, ruis: THREE.Texture) {
  // stijgend water met stralen uit gebarsten leidingen
  const bron = HOEKEN.map((h) => h.clone().multiplyScalar(3.35)), wm = new THREE.ShaderMaterial({ vertexShader: WATER_V, fragmentShader: WATER_F, transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 0 }, bron: { value: bron }, kern: { value: new THREE.Color() }, ruis: { value: ruis } } });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9.3, 9.3, 15, 15).rotateX(-Math.PI / 2), wm); water.renderOrder = 1; s.add(water);
  const stralen = bron.map((b, i) => { const g = new THREE.Group(), m = vlak(STRAAL_FRAG, [.34, 3.7], THREE.NormalBlending), n = vlak(WALM, [1.1, .7], THREE.NormalBlending); m.material.uniforms.z.value = n.material.uniforms.z.value = i * 7.1; m.renderOrder = 2; n.renderOrder = 3; g.position.set(b.x, .1, b.y); (n.material.uniforms.kl.value as THREE.Color).setRGB(.32, .6, .62); g.add(m, n); s.add(g); return { g, m, n }; });

  // opstijgende gloeiende deeltjes bij brand
  const N = 260, zaad = new Float32Array(N * 3).map(() => Math.random()), pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(zaad, 3));
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: "uniform float t; varying float h; void main(){ float f = fract(position.z * 7. + t * (.10 + position.x * .16)); h = sin(f * 3.14159) * (.5 + .5 * sin(t * 6. + position.y * 40.)); float a = position.x * 6.2832 + sin(t * .5 + position.y * 9.) * .16, r = 1.1 + position.y * 2.7; vec4 q = viewMatrix * vec4(cos(a) * r, .1 + f * 3.4, sin(a) * r, 1.); gl_Position = projectionMatrix * q; gl_PointSize = (3. + position.y * 9.) * 1.6 / max(.4, -q.z); }", fragmentShader: "uniform float k; varying float h; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1.6, .55, .10) * smoothstep(1., 0., d) * h * k, 1.); }" });
  const sintels = new THREE.Points(pg, sm); sintels.frustumCulled = false; sintels.renderOrder = 4; s.add(sintels);

  // vonkenboog: twee linten langs een grillige lijn, plus vallende vonken
  const S = 40, V = 44, maak = (kl: number) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(S * 6), 3)); g.setIndex(Array.from({ length: S - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat()); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: kl, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 5; s.add(m); return m; };
  const gloed = maak(0x123c9a), kernlijn = maak(0xe4f2ff), lijn = Array.from({ length: S }, () => new THREE.Vector3()), van = new THREE.Vector3(), tot = new THREE.Vector3(), plek = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const vp = new Float32Array(V * 3), vv = Array.from({ length: V }, () => new THREE.Vector3()), vg = new THREE.BufferGeometry(); vg.setAttribute("position", new THREE.BufferAttribute(vp, 3)); const vonk = new THREE.Points(vg, new THREE.PointsMaterial({ color: 0xbfe0ff, size: .028, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); vonk.frustumCulled = false; s.add(vonk);
  let wacht = 1.2, duur = 0, hertek = 0, sinds = 9;
  const teken = () => {
    for (let i = 0; i < S; i++) { const f = i / (S - 1); lijn[i].lerpVectors(van, tot, f); } for (const [n, u] of [[5, .5], [11, .2], [25, .07]]) { const pt = Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(i && i < n ? u : 0)); for (let i = 0; i < S; i++) { const f = i / (S - 1) * n, q = Math.min(n - 1, Math.floor(f)); lijn[i].add(a.lerpVectors(pt[q], pt[q + 1], f - q)); } }
    for (const [m, br] of [[gloed, .034], [kernlijn, .0075]] as const) { const p = m.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < S; i++) { a.subVectors(lijn[Math.min(S - 1, i + 1)], lijn[Math.max(0, i - 1)]); b.set(lijn[i].x, lijn[i].y - 1.6, lijn[i].z); a.cross(b).normalize().multiplyScalar(br * (.6 + .4 * Math.random())); p.setXYZ(i * 2, lijn[i].x + a.x, lijn[i].y + a.y, lijn[i].z + a.z); p.setXYZ(i * 2 + 1, lijn[i].x - a.x, lijn[i].y - a.y, lijn[i].z - a.z); } p.needsUpdate = true; }
  };
  const flits = { plek, kracht: 0 };
  /** Laat een boog overslaan; het kijkpunt bepaalt waar, zodat je hem ook echt ziet. */
  const slaOver = (yaw: number) => {
    const h = yaw + (Math.random() < .5 ? -1 : 1) * (.5 + Math.random() * .3), r = 3.55, h2 = h + (Math.random() - .5) * .7, laag = Math.random() < .5; van.set(-Math.sin(h) * r, 3.35, -Math.cos(h) * r); tot.set(-Math.sin(h2) * r, laag ? .5 + Math.random() : 2.7, -Math.cos(h2) * r);
    plek.copy(tot); duur = .34 + Math.random() * .25; hertek = 0; sinds = 0; for (let i = 0; i < V; i++) { vp.set([tot.x, tot.y, tot.z], i * 3); vv[i].set((Math.random() - .5) * 2.2, Math.random() * 2.2, (Math.random() - .5) * 2.2).addScaledVector(tot, -.18); }
  };
  return {
    flits, slaOver,
    zet(t: number, dt: number, stil: boolean, m: Sfeer, yaw: number) {
      water.visible = m.water > .01; water.position.y = -.02 + .24 * m.water; wm.uniforms.t.value = t; wm.uniforms.k.value = Math.min(1, m.water * 3); (wm.uniforms.kern.value as THREE.Color).setRGB(...m.kern);
      for (const q of stralen) { q.g.visible = m.water > .01; for (const o of [q.m, q.n]) { o.material.uniforms.t.value = o === q.n ? t * 2 : t; o.material.uniforms.k.value = m.water; } }
      const brand = Math.min(1, m.vuur); sintels.visible = brand > .01 && !stil; sm.uniforms.t.value = t; sm.uniforms.k.value = brand;
      // bliksem: hooguit één boog per paar seconden, zonder snelle flitsen achter elkaar
      sinds += dt; if (m.bliksem > .9 && !stil) { wacht -= dt; if (wacht <= 0) { wacht = 2.6 + Math.random() * 3.4; slaOver(yaw); } } const aan = duur > 0 && m.bliksem > .3 && !stil; duur -= dt; hertek -= dt; if (aan && hertek <= 0) { hertek = .07; teken(); }
      gloed.visible = kernlijn.visible = aan; flits.kracht = stil ? 0 : m.bliksem * (aan ? 1 : Math.max(0, 1 + duur * 3.5));
      vonk.visible = sinds < 1.5 && m.bliksem > .3 && !stil; if (vonk.visible) { for (let i = 0; i < V; i++) { vv[i].y -= 6 * dt; vp[i * 3] += vv[i].x * dt; vp[i * 3 + 1] = Math.max(.02, vp[i * 3 + 1] + vv[i].y * dt); vp[i * 3 + 2] += vv[i].z * dt; } vg.attributes.position.needsUpdate = true; (vonk.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - sinds / 1.5); }
    },
  };
}
/** Plekken op de vloer waar bij brand extra vlammen staan. */
export const VLOERVUUR = HOEKEN.map((h) => new THREE.Vector3(h.x * 3.45, 0, h.y * 3.45));

/** Tijdlijn van de succesanimatie in seconden. `rondje` komt er op paneel 06 bij, voor het rondje langs alle consoles. */
export const FEEST = { vonk: 1.08, leeft: 1.3, stempel: 3.2, klap: 3.42, eind: 4.7, rondje: 3.5 };

/** Vonkenregen, licht en stoom bij een geslaagde test. */
export function maakFeest(s: THREE.Scene) {
  const N = 130, v = new Float32Array(N * 3), z = new Float32Array(N); for (let i = 0; i < N; i++) { const h = Math.random() * 6.283, k = .35 + Math.random() * 1.1; v.set([Math.cos(h) * k * 1.3, Math.sin(h) * k + .75, .15 + Math.random() * .7], i * 3); z[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(v, 3)); g.setAttribute("z", new THREE.BufferAttribute(z, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: "attribute float z; uniform float t; varying float k, c; void main(){ float q = max(0., t - z * .25); c = z; k = smoothstep(0., .05, q) * smoothstep(1.1 + z, .3, q); vec4 p = modelViewMatrix * vec4(position * (1. - exp(-q * 2.2)) * .85 + vec3(0., -1.1 * q * q, 0.), 1.); gl_Position = projectionMatrix * p; gl_PointSize = (9. + 12. * z) / max(.3, -p.z); }", fragmentShader: "varying float k, c; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(vec3(2., .42, .10), vec3(1.7, 1.5, 1.1), step(.6, c)) * smoothstep(1., .1, d) * k, 1.); }" });
  const p = new THREE.Points(g, m), licht = new THREE.PointLight(0xffffff, 0, 3.4, 1.4), stoom = [0, 1, 2].map((i) => { const q = vlak(WALM, [.75, 1.15], THREE.NormalBlending); q.material.uniforms.z.value = i * 9.3; (q.material.uniforms.kl.value as THREE.Color).setRGB(.72, .78, .76); q.renderOrder = 6; q.visible = false; s.add(q); return q; }); p.frustumCulled = false; p.visible = false; s.add(p, licht); return { p, licht, stoom, zet(t: number) { p.visible = t > 0 && t < 2.6; m.uniforms.t.value = t; } };
}
