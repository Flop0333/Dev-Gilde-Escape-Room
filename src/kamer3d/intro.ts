import * as THREE from "three";
import { PANELEN, type PaneelNr } from "../spel/panelen";
import { PMID, PY } from "./bediening";
import { KAMER } from "./laad";
import { SFEREN, type Sfeer } from "./sfeer";

/**
 * De binnenkomst. Je begint bij de reactor. Rode Ruis schiet er als een rode komeet van codetekens uit, dwars door het raam,
 * en slaat console na console over: op elk rolluik brandt één letter, samen ПРИВЕТ, "hallo". Dan valt alles uit,
 * springen de lampen weer aan en land je voor paneel 01. Alles hangt alleen af van de tijd t in seconden.
 */
export const INTRO = { eind: 9.3, eerste: 1.7, stap: .84, donker: 6.95, licht: 7.4 };
export const GROET = "ПРИВЕТ";
export const inslag = (i: number) => INTRO.eerste + i * INTRO.stap;

const rad = Math.PI / 180, klem = (v: number) => Math.max(0, Math.min(1, v)), glad = (v: number) => { const q = klem(v); return q * q * (3 - 2 * q); }, uitloop = (v: number) => 1 - (1 - klem(v)) ** 3;
const yaw = (i: number) => (128.571 - i * 51.4286) * rad;   // 180 graden is het raam; de hele ronde draait één kant op
const HOOGTE = [1.4, 2.05, 1.45, 2.1, 1.4, 1.95];

interface Beeld { x: number; y: number; z: number; yaw: number; pitch: number; rol: number; fov: number }
const bij = (i: number, r: number): Beeld => { const a = yaw(i), y = HOOGTE[i]; return { x: -Math.sin(a) * r, y, z: -Math.cos(a) * r, yaw: a, pitch: Math.atan2(PMID + .22 - y, 3.6 - r), rol: 0, fov: 0 }; };
const tussen = (a: Beeld, b: Beeld, f: number) => Object.fromEntries((Object.keys(a) as (keyof Beeld)[]).map((k) => [k, a[k] + (b[k] - a[k]) * f])) as unknown as Beeld;

/** Stand van de camera; `fov` is een toeslag in graden. */
export function camera(t: number): Beeld {
  const raam = (z: number): Beeld => ({ x: 0, y: 1.68, z, yaw: Math.PI, pitch: 0, rol: 0, fov: 0 });
  const terug: Beeld = { x: 0, y: 2.75, z: -1.5, yaw: -Math.PI, pitch: -.3, rol: 0, fov: 8 }, land: Beeld = { x: 0, y: 1.68, z: 0, yaw: yaw(0) - Math.PI * 2, pitch: 0, rol: 0, fov: 0 };
  if (t > INTRO.donker) return tussen(terug, land, glad((t - INTRO.licht - .35) / 1.45));
  const zweep = .46, i = Math.max(-1, Math.min(5, Math.floor((t - INTRO.eerste + zweep) / INTRO.stap)));   // console waar de camera heen gaat of bij is
  if (i < 0) return raam(2.15 - 1.5 * glad((t - .45) / .8));
  const op = (n: number, tijd: number) => bij(n, .55 + .55 * uitloop((tijd - inslag(n) + zweep) / 1.1));
  const van = i ? op(i - 1, t) : raam(.65), f = glad((t - inslag(i) + zweep) / zweep), b = tussen(van, op(i, t), f), boog = Math.sin(f * Math.PI);
  b.rol = -boog * .2; b.fov = boog * 13;
  const na = t - inslag(i); if (na > 0) { const k = .03 * Math.exp(-na * 9); b.y += Math.sin(na * 70) * k; b.rol += Math.sin(na * 55) * k * .7; }
  const weg = glad((t - inslag(5) - .5) / .62); return weg > 0 ? tussen(b, terug, weg) : b;
}

const HARTSLAG = (t: number) => .8 + .2 * Math.sin(t * 9);
/** Hoe fel de lampen branden: eerst uit, dan twee keer haperen en aan. */
export const lampen = (t: number) => (t < INTRO.licht ? 0 : t < INTRO.licht + .1 ? .55 : t < INTRO.licht + .24 ? .08 : t < INTRO.licht + .36 ? .8 : t < INTRO.licht + .44 ? .3 : 1);
/** Gewichten van de sferen: stroomuitval, met elke inslag meer alarm, en tot slot de gewone kamer. */
export function gewichten(t: number) { const w = SFEREN.map(() => 0); if (t >= INTRO.licht) { w[0] = 1; return w; } const n = t < INTRO.donker ? klem((t - INTRO.eerste) / (INTRO.stap * 5)) * .55 : 0; w[1] = 1 - n; w[2] = n; return w; }
export function kleur(m: Sfeer, t: number) {
  m.bliksem = 0; const s = lampen(t);
  if (t >= INTRO.licht) { m.tl = m.tl.map((v) => v * s) as Sfeer["tl"]; m.amb = m.amb.map((v) => v * (.2 + .8 * s)) as Sfeer["amb"]; m.stroom *= s; m.hemelKracht *= s; m.weerschijn *= s; return; }
  if (t >= INTRO.donker) { m.kern = [.004, .02, .05]; m.amb = [.002, .003, .005]; m.hemelKracht = m.weerschijn = 0; return; }
  const r = glad((t - .35) / .4), h = HARTSLAG(t); m.kern = [.05 + .95 * r * h, .42 * (1 - r) + .05 * r, 1.1 * (1 - r) + .03 * r]; m.onrust = r; m.bundel = 0;
}
/** Zichtbaarheid van een bedieningsvlak en van zijn bord. */
export const vlakLicht = (t: number, i: number) => { const na = t - inslag(i); return t >= INTRO.licht ? lampen(t) : t >= INTRO.donker || na < 0 ? .03 : na < .08 ? 1 : na < .14 ? .3 : .85 + .15 * HARTSLAG(t + i); };
export const isRaak = (t: number, i: number) => t >= inslag(i) && t < INTRO.donker;

/** Rode Ruis als komeet: een gloeiende kop met een staart van codetekens. */
export function maakKomeet(s: THREE.Scene, tekens: THREE.Texture) {
  const punten: [number, THREE.Vector3][] = [[.55, new THREE.Vector3(0, 1.5, 7)], [1.0, new THREE.Vector3(0, 1.75, 3.6)]];
  PANELEN.forEach(({ nr }, i) => {
    const p = KAMER.panelen[nr as PaneelNr], l = Math.hypot(p.x, p.y), doel = new THREE.Vector3(p.x * (l - PY - .15) / l, PMID, -p.y * (l - PY - .15) / l), a = yaw(i) + 25.7 * rad;
    punten.push([inslag(i) - INTRO.stap / 2 + .08, new THREE.Vector3(-Math.sin(a) * 2.2, i % 2 ? 2.5 : 1.35, -Math.cos(a) * 2.2)], [inslag(i), doel]);
  });
  punten.push([inslag(5) + .5, new THREE.Vector3(.6, 2.2, 1.6)], [INTRO.donker, new THREE.Vector3(0, 3.5, 2.2)]);
  const lijn = new THREE.CatmullRomCurve3(punten.map((p) => p[1]), false, "catmullrom", .5), T = punten.map((p) => p[0]);
  const plek = (t: number, uit: THREE.Vector3) => { let k = 0; while (k < T.length - 2 && t > T[k + 1]) k++; return lijn.getPoint((k + klem((t - T[k]) / (T[k + 1] - T[k]))) / (T.length - 1), uit); };

  const N = 150, pos = new Float32Array(N * 3), z = new Float32Array(N).map(() => Math.random()), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("z", new THREE.BufferAttribute(z, 1)); g.setAttribute("f", new THREE.BufferAttribute(new Float32Array(N).map((_, i) => i / N), 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 1 }, tekens: { value: tekens } },
    vertexShader: "attribute float z, f; uniform float t; varying float a, v; void main(){ a = f; v = floor(fract(z * 31. + floor(t * 9. + z * 7.) * .137) * 32.); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = min(150., (f < .04 ? 190. : 62. + 60. * z) * (1. - f * .55) / max(.5, -p.z)); }",
    fragmentShader: "uniform sampler2D tekens; uniform float k; varying float a, v; void main(){ vec2 p = gl_PointCoord; float d = length(p - .5) * 2.; vec3 c; if (a < .04) c = vec3(2.4, .75, .45) * pow(max(0., 1. - d), 2.2); else { float q = texture2D(tekens, vec2((mod(v, 8.) + p.x) / 8., 1. - (floor(v / 8.) + p.y) / 4.)).r; c = vec3(2.2, .13 + .22 * (1. - a), .06) * (q + .12 * max(0., 1. - d)) * (1. - a); } gl_FragColor = vec4(c * k, 1.); }" });
  const p = new THREE.Points(g, m), kop = new THREE.Vector3(), hulp = new THREE.Vector3(); p.frustumCulled = false; p.visible = false; p.renderOrder = 7; s.add(p);
  return { kop, zet(t: number) {
    p.visible = t > T[0] && t < INTRO.donker; if (!p.visible) return; plek(t, kop); m.uniforms.t.value = t;
    for (let i = 0; i < N; i++) { const f = i / N, w = i < 6 ? 0 : .05 + f * .3; plek(Math.max(T[0], t - f * .55), hulp); pos.set([hulp.x + Math.sin(i * 12.9 + t * 3) * w, hulp.y + Math.sin(i * 7.7 + t * 4) * w, hulp.z + Math.cos(i * 9.1 + t * 3) * w], i * 3); } g.attributes.position.needsUpdate = true;
  } };
}
