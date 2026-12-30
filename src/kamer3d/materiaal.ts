import * as THREE from "three";

/** Lineaire kleuren per materiaal, gelijk aan KLEUR in tools/scene/hal.py. glans: 0 mat, 1 spiegelend. */
const VERF: Record<string, { k: [number, number, number]; glans?: number; metaal?: boolean; soort?: string }> = {
  olijf: { k: [.17, .205, .125], glans: .35 }, groen: { k: [.27, .32, .25], glans: .35 }, beige: { k: [.46, .40, .27], glans: .3 }, donker: { k: [.035, .037, .033], glans: .2 },
  staal: { k: [.42, .42, .40], glans: .5, metaal: true }, chroom: { k: [.62, .62, .6], glans: .9, metaal: true }, bakeliet: { k: [.02, .018, .016], glans: .5 }, glas: { k: [.008, .012, .009], glans: .8 },
  muur: { k: [.36, .35, .26], soort: "MUUR" }, vloer: { k: [.15, .16, .12], glans: .55, soort: "VLOER" }, plafond: { k: [.30, .30, .24] }, rood: { k: [.42, .03, .02], glans: .5 }, plaat: { k: [.62, .58, .44], glans: .2 },
  hout: { k: [.14, .075, .035], glans: .3 }, leer: { k: [.05, .028, .018], glans: .2 }, beton: { k: [.30, .29, .25] }, buisblauw: { k: [.05, .15, .21], glans: .4 }, buisrood: { k: [.33, .07, .04], glans: .4 },
};
/** Lampjes en buizen: kleur tijdens de crisis en kleur in een rustige zone. */
const LAMP: Record<string, [number[], number[], number]> = {
  lampA: [[2.6, .10, .04], [.16, 1.5, .35], 1], lampB: [[2.4, .8, .08], [.05, .035, .015], 1], lampC: [[.05, .02, .012], [.16, 1.5, .35], 0], lampD: [[1.8, 1.3, .7], [1.8, 1.4, .8], 0],
  tl: [[.16, .18, .15], [3.2, 3.6, 3.0], 0], zwaai: [[5, .16, .06], [.10, .012, .008], 2],
};

const VERT = `
attribute vec3 licht; attribute vec2 uv1;
varying vec3 vP; varying vec3 vN; varying vec2 vU; varying vec2 vL; varying vec3 vLicht;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; vU = uv; vL = uv1; vLicht = licht;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = `
varying vec3 vP; varying vec3 vN; varying vec2 vU; varying vec2 vL; varying vec3 vLicht;
uniform vec3 kleur; uniform float glans;
uniform sampler2D ruis, lichtkaart, kaart, kaart2; uniform vec3 schaal;
uniform float kalm[6]; uniform vec2 plek[6]; uniform float puls, flakker, algemeen;
uniform vec3 lampCrisis, lampKalm; uniform float lampPuls;
uniform vec3 mist; uniform float dicht;
float korrel(vec3 p, vec3 n){ vec3 a = abs(n); return a.y > .6 ? texture2D(ruis, p.xz).r : a.x > a.z ? texture2D(ruis, p.zy).r : texture2D(ruis, p.xy).r; }
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
  float som = 0., rust = 0., som2 = 0., blus = 0.;
  for (int i = 0; i < 6; i++) { vec2 d = vP.xz - plek[i]; float q = dot(d, d) + .6, w = 1. / (q * q), w2 = w * w; som += w; rust += w * kalm[i]; som2 += w2; blus += w2 * kalm[i]; }
  rust /= som; blus /= som2;
  vec3 kleurUit;
#ifdef LAMP
  float p = lampPuls > 1.5 ? puls : lampPuls > .5 ? .55 + .45 * puls : 1.;
  kleurUit = mix(lampCrisis * p, lampKalm, smoothstep(.3, .8, lampPuls > 1.5 ? algemeen : rust));
#else
  #ifdef KLEIN
  vec3 l = vLicht;
  #else
  vec3 l = texture2D(lichtkaart, vL).rgb;
  #endif
  l = l * l * schaal;
  float tlAan = mix(.10, 1., rust);
  vec3 tl = l.r * tlAan * vec3(1.9, 2.05, 1.7), alarm = l.g * (1. - algemeen * .85) * (1. - rust) * puls * vec3(1.5, .06, .03), vuur = l.b * (1. - blus) * flakker * vec3(2.6, .92, .22);
  vec3 L = tl + alarm + vuur + vec3(.012, .013, .011);
  vec3 a = kleur;
  #ifdef KAART
    a = texture2D(kaart, vU).rgb;
    #ifdef KAART2
      a = mix(a, texture2D(kaart2, vU).rgb, smoothstep(.35, .65, rust));
    #endif
  #else
    float g1 = korrel(vP * .23, N), g2 = korrel(vP * 1.7 + .37, N), g3 = korrel(vec3(vP.x * 3.1, vP.y * .22, vP.z * 3.1), N);
    #ifdef VLOER
      vec2 t = vP.xz * 2.; vec2 c = floor(t); vec2 f = abs(fract(t) - .5); a *= mod(c.x + c.y, 2.) < .5 ? 1. : .62;
      a *= .88 + .24 * fract(sin(dot(c, vec2(12.98, 78.23))) * 43758.5); a *= 1. - .5 * smoothstep(.485, .497, max(f.x, f.y)); a *= .62 + .7 * g1; a = mix(a, a * .45, smoothstep(.62, .8, g2) * .6);
    #elif defined(MUUR)
      a = vP.y < 1.45 ? vec3(.15, .19, .125) : vP.y < 1.5 ? vec3(.03) : a; a *= .65 + .65 * g1; a = mix(a, vec3(.09, .07, .045), smoothstep(.56, .82, g3) * .55); a = mix(a, vec3(.25, .23, .19), smoothstep(.80, .86, g2) * smoothstep(.45, .7, g1) * .7);
    #else
      a *= .74 + .5 * g1; if (abs(N.y) < .6) a = mix(a, a * vec3(.42, .36, .28), smoothstep(.55, .85, g3) * .7); a = mix(a, vec3(.13, .09, .055), smoothstep(.80, .86, g2) * smoothstep(.45, .7, g1) * .7);
    #endif
  #endif
  // weerspiegeling van de tl-buizen, uitgerekend op het plafondvlak
  vec3 R = reflect(-V, N); float buis = 0.;
  if (R.y > .02) { float s = (3.84 - vP.y) / R.y; vec2 h = vP.xz + R.xz * s; float b = .06 + s * mix(.34, .03, glans);
    float dx = abs(mod(h.x + 8., 4.) - 2.), dz = abs(h.y - clamp(floor(h.y / 4.4 + .5), -1., 1.) * 4.4);
    buis = (1. - smoothstep(.05, .10 + b, dx)) * (1. - smoothstep(.72, .75 + b, dz)) * step(0., s) * step(abs(h.x), 8.) / (1. + 6. * b); }
  float fr = glans * (.05 + .95 * pow(1. - max(dot(N, V), 0.), 5.)); float open = clamp(sqrt(l.r) * 1.6, 0., 1.);
  #ifdef METAAL
    kleurUit = a * L * .75 + a * (buis * 3.2 * tlAan * open + L * (.35 + .5 * R.y));
  #else
    kleurUit = a * L + fr * (buis * 5. * tlAan * open * vec3(.93, 1., .85) + L * .35);
  #endif
#endif
  float af = length(cameraPosition - vP); kleurUit = mix(kleurUit, mist, 1. - exp(-af * dicht));
  gl_FragColor = vec4(kleurUit, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function ruisTextuur(): THREE.Texture {
  // herhaalbare waarderuis in vier octaven
  const N = 256, uit = new Uint8Array(N * N * 4); let zaad = 1977; const rnd = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647;
  const v = new Float32Array(N * N); let amp = .5;
  for (const c of [6, 14, 32, 80]) {
    const r = Float32Array.from({ length: c * c }, rnd);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x / N * c, fy = y / N * c, ix = Math.floor(fx), iy = Math.floor(fy); let u = fx - ix, w = fy - iy; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
      const g = (a: number, b: number) => r[(b % c) * c + a % c];
      v[y * N + x] += amp * ((g(ix, iy) * (1 - u) + g(ix + 1, iy) * u) * (1 - w) + (g(ix, iy + 1) * (1 - u) + g(ix + 1, iy + 1) * u) * w);
    } amp *= .6;
  }
  let lo = 9, hi = 0; for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); }
  v.forEach((q, i) => { const b = 255 * (q - lo) / (hi - lo); uit.set([b, b, b, 255], i * 4); });
  const t = new THREE.DataTexture(uit, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export type Gedeeld = ReturnType<typeof gedeeld>;
export function gedeeld(lichtkaart: THREE.Texture, schaal: number[], plek: THREE.Vector2[]) {
  return {
    ruis: { value: ruisTextuur() }, lichtkaart: { value: lichtkaart }, schaal: { value: new THREE.Vector3(...schaal) }, plek: { value: plek }, kalm: { value: [0, 0, 0, 0, 0, 0] },
    algemeen: { value: 0 }, puls: { value: 1 }, flakker: { value: 1 }, mist: { value: new THREE.Color() }, dicht: { value: .04 },
  };
}

export function maakMateriaal(naam: string, klein: boolean, g: Gedeeld, kaarten: Record<string, THREE.Texture>): THREE.ShaderMaterial {
  const defines: Record<string, string> = {}; if (klein) defines.KLEIN = "";
  const u: Record<string, THREE.IUniform> = { ...g, kleur: { value: new THREE.Vector3(.4, .4, .4) }, glans: { value: 0 }, kaart: { value: null }, kaart2: { value: null }, lampCrisis: { value: new THREE.Vector3() }, lampKalm: { value: new THREE.Vector3() }, lampPuls: { value: 0 } };
  if (naam in LAMP) { const [c, k, p] = LAMP[naam]; defines.LAMP = ""; u.lampCrisis.value.set(...c); u.lampKalm.value.set(...k); u.lampPuls.value = p; }
  else if (naam.startsWith("t_")) {
    const n = naam.slice(2); defines.KAART = ""; u.glans.value = .25;
    if (n === "tegels" || n === "mimic") { defines.KAART2 = ""; const b = n === "tegels" ? "tiles" : n; u.kaart.value = kaarten[`${b}_crisis`]; u.kaart2.value = kaarten[`${b}_calm`]; } else u.kaart.value = kaarten[n];
  } else { const v = VERF[naam] ?? VERF.staal; u.kleur.value.set(...v.k); u.glans.value = v.glans ?? 0; if (v.metaal) defines.METAAL = ""; if (v.soort) defines[v.soort] = ""; }
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, defines, side: THREE.DoubleSide });
}
