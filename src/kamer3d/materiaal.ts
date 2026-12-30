import * as THREE from "three";
import { tekens } from "./sfeer";

/** Lineaire kleuren per materiaal, gelijk aan KLEUR in tools/scene/hal.py. glans: 0 mat, 1 spiegelend. */
const VERF: Record<string, { k: [number, number, number]; glans?: number; metaal?: boolean; soort?: string }> = {
  olijf: { k: [.20, .30, .27], glans: .3 }, groen: { k: [.40, .47, .41], glans: .3 }, beige: { k: [.58, .54, .43], glans: .3 }, donker: { k: [.035, .037, .033], glans: .2 },
  staal: { k: [.42, .42, .40], glans: .5, metaal: true }, chroom: { k: [.62, .62, .6], glans: .9, metaal: true }, bakeliet: { k: [.02, .018, .016], glans: .5 }, glas: { k: [.008, .012, .009], glans: .8 },
  muur: { k: [.50, .52, .45], soort: "MUUR" }, vloer: { k: [.20, .22, .20], glans: .55, soort: "VLOER" }, plafond: { k: [.36, .37, .33] }, rood: { k: [.42, .03, .02], glans: .5 }, plaat: { k: [.62, .58, .44], glans: .2 },
  messing: { k: [.62, .40, .13], glans: .8, metaal: true }, koper: { k: [.62, .27, .12], glans: .8, metaal: true }, noten: { k: [.20, .095, .04], glans: .35, soort: "HOUT" }, staalblauw: { k: [.13, .21, .29], glans: .4 }, wit: { k: [.66, .68, .66], glans: .35 }, petrol: { k: [.04, .17, .18], glans: .5 }, antraciet: { k: [.07, .075, .08], glans: .4 }, geel: { k: [.70, .42, .02], glans: .4 },
  hout: { k: [.14, .075, .035], glans: .3 }, leer: { k: [.05, .028, .018], glans: .2 }, beton: { k: [.30, .29, .25] }, buisblauw: { k: [.05, .15, .21], glans: .4 }, buisrood: { k: [.33, .07, .04], glans: .4 },
};
/** Lampjes en buizen: kleur tijdens de crisis en kleur in een rustige zone. */
const LAMP: Record<string, [number[], number[], number]> = {
  lampA: [[2.6, .10, .04], [.16, 1.5, .35], 1], lampB: [[2.4, .8, .08], [.05, .035, .015], 1], lampC: [[.05, .02, .012], [.16, 1.5, .35], 0], lampD: [[1.8, 1.3, .7], [1.8, 1.4, .8], 0],
  tl: [[.16, .18, .15], [1.7, 1.75, 1.75], 3], zwaai: [[5, .16, .06], [.10, .012, .008], 2],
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
uniform float kalm[6]; uniform vec2 plek[6]; uniform float puls, flakker, alarmK, vuurK, stroom, ziek, bundel, water, code, flits; uniform vec3 tlK, amb, flitsPlek, flitsKleur; uniform sampler2D tekens;
uniform vec3 lampCrisis, lampKalm; uniform float lampPuls, tijd;
uniform vec3 mist, reactor; uniform float dicht; uniform vec3 spot; uniform float spotAan;
float korrel(vec3 p, vec3 n){ vec3 a = abs(n); return a.y > .6 ? texture2D(ruis, p.xz).r : a.x > a.z ? texture2D(ruis, p.zy).r : texture2D(ruis, p.xy).r; }
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
  float som = 0., rust = 0., klaar;
  for (int i = 0; i < 6; i++) { vec2 d = vP.xz - plek[i]; float q = dot(d, d) + .3, w = 1. / (q * q); som += w; rust += w * kalm[i]; }
  rust /= som; klaar = max(rust, 1. - ziek);
  vec3 kleurUit;
#ifdef LAMP
  float p = lampPuls > 1.5 ? puls : lampPuls > .5 ? .25 + .75 * step(.42, fract(sin(dot(floor(vP * 8.), vec3(12.98, 78.23, 37.7))) * 437.5 + tijd * .45)) : 1.;
  kleurUit = lampPuls > 2.5 ? lampKalm * tlK + .01 : mix(lampCrisis * p, lampKalm, lampPuls > 1.5 ? 1. - bundel : smoothstep(.3, .8, klaar)) * stroom;
#else
  #ifdef KLEIN
  vec3 l = vLicht;
  #else
  vec3 l = texture2D(lichtkaart, vL).rgb;
  #endif
  l = l * l * schaal;
  vec3 tl = l.r * tlK, alarm = l.g * alarmK * puls * vec3(1.5, .06, .03), vuur = l.b * vuurK * flakker * vec3(2.6, .92, .22);
  // schijnwerper op het paneel dat aan de beurt is
  float sp = spotAan * smoothstep(2., .6, length(vP.xz - spot.xz)) * smoothstep(3.2, 1.6, vP.y);
  vec3 ven = vec3(.45, 1.7, 4.4) - vP; float vl = dot(ven, ven); vec3 gloed = reactor * max(0., dot(normalize(ven), N) * .5 + .5) * smoothstep(0., .5, normalize(ven).z) * 1.5 / (vl + 2.);
  vec3 L = gloed + tl + alarm + vuur + amb + sp * vec3(1.1, .92, .6) * (.35 + .65 * max(N.y, 0.) + .35 * abs(dot(N, V)));
  if (flits > .001) { vec3 d = flitsPlek - vP; float q = dot(d, d); L += flitsKleur * flits * .55 * (max(dot(normalize(d), N), 0.) * 2.4 + .3) / (q * .7 + .35); }
  if (water > .001) { vec2 w = (abs(N.y) > .6 ? vP.xz : vec2(atan(vP.z, vP.x) * 3.6, vP.y)) * 1.15; float s1 = texture2D(ruis, w * .42 + vec2(tijd * .035, tijd * .02)).r, s2 = texture2D(ruis, w * .42 * 1.2 - vec2(tijd * .03, -tijd * .025)).r; float c = smoothstep(.055, .0, abs(s1 - s2)); L += water * c * vec3(.12, .62, .60) * smoothstep(3.9, .2, vP.y); }
  vec3 a = kleur;
  #ifdef KAART
    a = texture2D(kaart, vU).rgb;
    #ifdef KAART2
      a = mix(a, texture2D(kaart2, vU).rgb, smoothstep(.35, .65, klaar));
    #endif
  #else
    float g1 = korrel(vP * .23, N), g2 = korrel(vP * 1.7 + .37, N), g3 = korrel(vec3(vP.x * 3.1, vP.y * .22, vP.z * 3.1), N);
    #ifdef VLOER
      vec2 t = vP.xz * 1.6; vec2 c = floor(t); vec2 f = abs(fract(t) - .5); a *= mod(c.x + c.y, 2.) < .5 ? 1. : .62;
      a *= .88 + .24 * fract(sin(dot(c, vec2(12.98, 78.23))) * 43758.5); a *= 1. - .5 * smoothstep(.485, .497, max(f.x, f.y)); a *= .86 + .26 * g1;
      // geschilderd stralingsteken met ring in het midden van de vloer
      float r = length(vP.xz), h = atan(vP.z, vP.x), slijt = smoothstep(.30, .5, g2 * .6 + g1 * .5);
      float blad = step(.24, r) * step(r, .98) * step(cos(h * 3. + 1.5708), -.0) + step(r, .16), merk = blad + step(1.12, r) * step(r, 1.22) + step(2.35, r) * step(r, 2.42);
      a = mix(a, vec3(.62, .38, .03), min(1., merk) * slijt * .92);
    #elif defined(HOUT)
      float nerf = texture2D(ruis, vec2(vP.y * 2.6 + g1 * .18, (vP.x + vP.z) * .16)).r; a *= .55 + .95 * nerf; a *= .85 + .3 * smoothstep(.45, .55, fract(nerf * 7.));
    #elif defined(MUUR)
      a = vP.y < 1.1 ? vec3(.16, .25, .22) : vP.y < 1.14 ? vec3(.75, .35, .05) : a; a *= .88 + .22 * g1; a = mix(a, a * .7, smoothstep(.6, .85, g3) * .35);
    #else
      a *= .92 + .14 * g1 + .04 * g2; if (abs(N.y) < .6) a = mix(a, a * .72, smoothstep(.6, .9, g3) * .3);
    #endif
  #endif
  // zachte glans van het plafondlicht
  float glim = glans * pow(max(dot(reflect(-V, N), vec3(0., 1., 0.)), 0.), 6.);
  #ifdef METAAL
    kleurUit = a * L * (.8 + .5 * N.y) + L * glim * .5;
  #else
    kleurUit = a * L + L * glim * .22;
  #endif
  if (code > .001) {   // tekens die over muren, plafond en vloer stromen
    float R = length(vP.xz); vec2 q = vec2(atan(vP.z, vP.x) * 23., (abs(N.y) > .6 ? (N.y > 0. && vP.y < .2 ? 4. - R : R - 4.) : vP.y) * 5.6), c = floor(q); float z1 = fract(sin(c.x * 91.7) * 4375.5), z2 = fract(sin(dot(c, vec2(12.98, 78.23)) + floor(tijd * (.6 + z1))) * 43758.5);
    float kop = fract(c.y * .043 * (1. + z1) + tijd * (.10 + .16 * z1) + z1 * 7.); float sterk = pow(kop, 5.) * step(.25, z1); float i = floor(z2 * 32.); vec2 f = fract(q); f.y = f.y; float g = texture2D(tekens, (vec2(mod(i, 8.), floor(i / 8.)) + f) / vec2(8., 4.)).r;
    kleurUit += code * g * (sterk * vec3(.10, 1.1, .32) + smoothstep(.965, 1., kop) * step(.25, z1) * vec3(.7, 1.1, .8)) * smoothstep(.7, 1.6, R) * .85;
  }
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
    spot: { value: new THREE.Vector3() }, spotAan: { value: 0 }, alarmK: { value: 0 }, vuurK: { value: 0 }, stroom: { value: 1 }, ziek: { value: 0 }, bundel: { value: 0 }, water: { value: 0 }, code: { value: 0 }, flits: { value: 0 }, flitsPlek: { value: new THREE.Vector3() }, flitsKleur: { value: new THREE.Vector3(.40, .75, 1.7) }, tlK: { value: new THREE.Vector3() }, amb: { value: new THREE.Vector3() }, tekens: { value: tekens() }, tijd: { value: 0 }, puls: { value: 1 }, flakker: { value: 1 }, mist: { value: new THREE.Color() }, reactor: { value: new THREE.Color() }, dicht: { value: .04 },
  };
}

export function maakMateriaal(naam: string, klein: boolean, g: Gedeeld, kaarten: Record<string, THREE.Texture>): THREE.ShaderMaterial {
  const defines: Record<string, string> = {}; if (klein) defines.KLEIN = "";
  const u: Record<string, THREE.IUniform> = { ...g, kleur: { value: new THREE.Vector3(.4, .4, .4) }, glans: { value: 0 }, kaart: { value: null }, kaart2: { value: null }, lampCrisis: { value: new THREE.Vector3() }, lampKalm: { value: new THREE.Vector3() }, lampPuls: { value: 0 } };
  if (naam in LAMP) { const [c, k, p] = LAMP[naam]; defines.LAMP = ""; u.lampCrisis.value.set(...c); u.lampKalm.value.set(...k); u.lampPuls.value = p; }
  else if (naam.startsWith("t_")) {
    const n = naam.slice(2); defines.KAART = ""; u.glans.value = .25;
    if (n === "tegels") { defines.KAART2 = ""; const b = "tiles"; u.kaart.value = kaarten[`${b}_crisis`]; u.kaart2.value = kaarten[`${b}_calm`]; } else u.kaart.value = kaarten[n];
  } else { const v = VERF[naam] ?? VERF.staal; u.kleur.value.set(...v.k); u.glans.value = v.glans ?? 0; if (v.metaal) defines.METAAL = ""; if (v.soort) defines[v.soort] = ""; }
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, defines, side: THREE.DoubleSide });
}
