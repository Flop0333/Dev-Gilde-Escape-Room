import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { PaneelNr, Status } from "../spel/panelen";
import { KAMER } from "./laad";

/** Maat van een bedieningsvlak in webpixels; moet passen bij `.plaat` in stijl.css en PLAAT in tools/scene/hal.py. */
export const PLAAT_PX = [1400, 660];
export const [PB, PZ0, PZ1, PY] = KAMER.plaat;
export const PMID = (PZ0 + PZ1) / 2;
const M = PB / PLAAT_PX[0];   // meter per webpixel

const std = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const chroom = std(0xd8dad6, .22, 1), koper = std(0xd98a4a, .28, 1), zwart = std(0x17191a, .38), lei = std(0x24282a, .7), rood = std(0xb5180e, .25);
const messing = std(0xd9a441, .25, 1), hout = std(0x5a2f16, .5), wit = std(0xe9eeee, .35), geel = std(0xf2b20c, .4), blauw = std(0x1f4f7a, .4), staalmat = std(0x8d989c, .4, .9), glas = std(0xffffff, .05, 0, { transparent: true, opacity: .16, depthWrite: false });
/** Uiterlijk per console: kapkleur van de drukknoppen, randen om schermen, hoekstraal en kleur van het rolluik. */
const STIJL: Record<PaneelNr, { kap: number; rand: THREE.Material; huis: THREE.Material; r: number; luik: [number, number] }> = {
  1: { kap: 0xd9cfae, rand: zwart, huis: zwart, r: .012, luik: [0x5d6847, 0x5d6847] }, 2: { kap: 0x1c1714, rand: messing, huis: messing, r: .035, luik: [0x5b371f, 0x4d2d18] }, 3: { kap: 0xc9d3d8, rand: chroom, huis: staalmat, r: .008, luik: [0x36556a, 0x36556a] },
  4: { kap: 0xf3f7f8, rand: blauw, huis: blauw, r: .002, luik: [0xb9c1c1, 0xb9c1c1] }, 5: { kap: 0xefe0b4, rand: messing, huis: messing, r: .022, luik: [0x145054, 0x0f4346] }, 6: { kap: 0x1b1c1e, rand: rood, huis: geel, r: .004, luik: [0xd9a010, 0x17181a] },
};
const doos = new Map<string, THREE.BufferGeometry>();
const blok = (b: number, h: number, d: number, r = .008) => { const k = [b, h, d, r].map((v) => v.toFixed(3)).join(); if (!doos.has(k)) doos.set(k, new RoundedBoxGeometry(b, h, d, 3, Math.min(r, b / 2.1, h / 2.1, d / 2.1))); return doos.get(k)!; };
const net = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const rol = (r: number, h: number, mat: THREE.Material, n = 24, r2 = r) => { const m = net(new THREE.CylinderGeometry(r, r2, h, n), mat); return m; };
const staand = (m: THREE.Mesh) => { m.rotation.x = Math.PI / 2; return m; };

interface Stand { aan: boolean; uit: boolean; boven: boolean; druk: boolean; gier?: boolean }
interface Ding { g: THREE.Group; diepte: number; zet: (s: Stand, dt: number) => boolean }
/** Beweegt `van` naar `naar`; geeft de nieuwe waarde. */
const naar = (van: number, doel: number, stap: number) => (Math.abs(doel - van) <= stap ? doel : van + Math.sign(doel - van) * stap);

const KAP: Record<string, [number, number, number]> = {   // kleur, gloed uit, gloed aan; toets en klein krijgen de kleur van hun console
  toets: [0xd9cfae, 0, .6], verder: [0x0f7a3e, .12, 1], hint: [0xe8920c, .3, .8], klein: [0xd9cfae, 0, .3],
};
/** Verlichte drukknop: de tekst op de kap komt uit de webpagina. */
function drukknop(b: number, h: number, soort: string, nr: PaneelNr): Ding {
  const g = new THREE.Group(), [k0, laag, hoog] = KAP[soort] ?? KAP.toets, kl = soort === "toets" || soort === "klein" ? STIJL[nr].kap : k0, kap = std(kl, .32, 0, { emissive: soort === "toets" || soort === "klein" ? 0xff9a1a : kl }); let z = 0, licht = 0;
  g.add(net(blok(b, h, .03, .006), STIJL[nr].huis, 0, 0, .008)); const k = net(blok(b - .018, h - .018, .055, .011), kap); g.add(k);
  return { g, diepte: .07, zet(s, dt) {
    const dz = s.druk && !s.uit ? .026 : s.aan ? .017 : 0, dl = s.aan ? hoog : s.uit ? 0 : laag + (s.boven ? .18 : 0), oz = z, ol = licht;
    z = naar(z, dz, dt * .35); licht = naar(licht, dl, dt * 6); k.position.z = .044 - z; kap.emissiveIntensity = licht; kap.color.setHex(s.aan && laag === 0 && soort === "toets" ? 0xff8200 : kl).multiplyScalar(s.uit && !s.aan ? .6 : 1); return oz !== z || ol !== licht;
  } };
}
/** Tuimelschakelaar met lampje: omhoog is aan. */
function tuimel(b: number, h: number): Ding {
  const g = new THREE.Group(), s0 = Math.min(b, h * .8) / .11; let a = .5;
  const lamp = std(0x5a2608, .25, 0, { emissive: 0xff8a10, emissiveIntensity: 0 }), arm = new THREE.Group(); g.scale.setScalar(s0);
  g.add(net(blok(.105, .125, .014, .006), lei, 0, -.006, .007), staand(rol(.034, .016, chroom, 6)), staand(rol(.024, .034, chroom)));
  g.children[1].position.set(0, -.012, .02); g.children[2].position.set(0, -.012, .026);
  const staaf = rol(.016, .085, chroom, 16, .008); staaf.position.y = .045; const kop = net(new THREE.SphereGeometry(.0165, 16, 12), chroom, 0, .088, 0); arm.add(staaf, kop); arm.position.set(0, -.012, .036); g.add(arm);
  const l = net(new THREE.SphereGeometry(.011, 14, 10), lamp, .038, .042, .014); g.add(l);
  return { g, diepte: .05, zet(s, dt) { const d = s.aan ? 1 : 0, o = a; a = naar(a, d, dt * 9); arm.rotation.x = Math.PI / 2 + (a - .5) * -1.25 + (s.boven && !s.uit ? (s.aan ? .08 : -.08) : 0); lamp.emissiveIntensity = a * 2.6; return o !== a || s.boven; } };
}
/** Rand om een scherm of meter; de inhoud komt uit de webpagina. */
function kader(b: number, h: number, nr: PaneelNr): Ding {
  const g = new THREE.Group(), r = .016, q0 = Math.min(STIJL[nr].r, h / 3);
  const lijst = (s: THREE.Shape | THREE.Path, x: number, y: number, q: number) => { s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y); s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y); return s; };
  const v = lijst(new THREE.Shape(), b / 2 + .007, h / 2 + .007, q0 + .006) as THREE.Shape; v.holes.push(lijst(new THREE.Path(), b / 2 - .001, h / 2 - .001, q0 + .002));
  g.add(net(new THREE.ExtrudeGeometry(v, { depth: r, bevelEnabled: true, bevelSize: .004, bevelThickness: .008, bevelSegments: 3, curveSegments: 10 }), STIJL[nr].rand));
  return { g, diepte: 0, zet: () => false };
}
function lampje(b: number): Ding {
  const g = new THREE.Group(), r = b / 2, m = std(0x3a0a05, .2, 0, { emissive: 0xff2a10 }); let t = 0;
  g.add(staand(rol(r * 1.25, .02, chroom, 28)), net(new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 0, .01)); g.children[1].rotation.x = Math.PI / 2;
  return { g, diepte: 0, zet(s, dt) { t += dt; m.color.setHex(s.aan ? 0x06331a : 0x3a0a05); m.emissive.setHex(s.aan ? 0x18e070 : 0xff2a10); m.emissiveIntensity = s.aan ? .8 : 1.1; return false; } };
}
/** Grote messchakelaar: koperen messen die in de bovenste klemmen slaan, met een vonk. */
function hefboom(h: number): Ding {
  const g = new THREE.Group(), arm = new THREE.Group(), DICHT = .06, OPEN = 2.95; let a = OPEN, flits = 0, was = false; g.scale.setScalar(h / .80);
  g.add(net(blok(.30, .68, .03, .012), lei, 0, 0, .012), net(blok(.26, .64, .012, .008), std(0x3a3f41, .55), 0, 0, .03));
  for (const x of [-.12, .12]) for (const y of [-.31, .31]) { const s = staand(rol(.013, .014, chroom, 6)); s.position.set(x, y, .038); g.add(s); }
  for (const x of [-.062, .062]) {
    for (const y of [.215, -.215]) { g.add(net(blok(.05, .07, .018, .004), koper, x, y, .044)); for (const q of [-1, 1]) g.add(net(blok(.007, .055, .055, .002), koper, x + q * .012, y, .07)); }
    g.add(net(blok(.05, .06, .018, .004), koper, x, 0, .044)); for (const q of [-1, 1]) g.add(net(blok(.009, .045, .06, .003), koper, x + q * .014, 0, .07));
    arm.add(net(blok(.012, .25, .032, .003), koper, x, .115, 0)); const as = rol(.012, .05, chroom, 12); as.rotation.z = Math.PI / 2; as.position.x = x; arm.add(as);
  }
  arm.add(net(blok(.175, .036, .04, .008), zwart, 0, .232, 0)); const greep = rol(.021, .085, zwart, 20, .015); greep.position.y = .285; arm.add(greep, net(new THREE.SphereGeometry(.034, 24, 18), rood, 0, .338, 0)); arm.position.z = .078; g.add(arm);
  const vonk = new THREE.PointLight(0x9fd0ff, 0, 2.4, 1.6); vonk.position.set(0, .22, .2); g.add(vonk);
  const ster = [-.062, .062].map((x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.26, .26), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, z: { value: x } }, vertexShader: "varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec2 v; uniform float k, z; void main(){ float r = length(v) * 2., a = atan(v.y, v.x); float s = pow(abs(sin(a * 5. + z * 40. + k * 9.)), 14.) + pow(abs(sin(a * 3. - k * 13.)), 20.); float f = k * (exp(-r * 9.) * 3. + s * exp(-r * 3.6)) * smoothstep(1., .5, r); gl_FragColor = vec4(vec3(.7, .88, 1.) * f, 1.); }" })); m.position.set(x, .215, .13); m.visible = false; g.add(m); return m; });
  return { g, diepte: .1, zet(s, dt) {
    const o = a; a = naar(a, s.aan ? DICHT : OPEN - (s.boven && !s.uit ? .16 : 0), dt * (s.aan ? 11 : 6)); arm.rotation.x = a;
    if (a === DICHT && !was && o !== a && dt < 1) flits = 1; was = a === DICHT; flits = Math.max(0, flits - dt * 3.2);
    vonk.intensity = flits * 6; for (const m of ster) { m.visible = flits > 0; m.material.uniforms.k.value = flits; } return o !== a || flits > 0;
  } };
}

type Vezel = (g: CanvasRenderingContext2D, w: () => number) => void;
function doek(b: number, h: number, f: Vezel) { const c = document.createElement("canvas"); c.width = b; c.height = h; let z = 77; f(c.getContext("2d")!, () => (z = (z * 16807) % 2147483647) / 2147483647); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
/** Wijzerplaat zonder cijfers of met een schaal van 30 tot 60. */
const schaal = (rood0: number, cijfers: boolean, vlak = "#f3ead0") => doek(512, 512, (g) => {
  g.fillStyle = vlak; g.fillRect(0, 0, 512, 512); g.translate(256, 256); g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 46px 'Barlow Condensed'";
  g.strokeStyle = "#c93a28"; g.lineWidth = 16; const h = (f: number) => (-225 + f * 270) * Math.PI / 180; g.beginPath(); g.arc(0, 0, 218, h(rood0), h(1)); g.stroke(); g.strokeStyle = g.fillStyle = "#14201c";
  for (let i = 0; i <= 30; i++) { const a = h(i / 30), v = i % 5 === 0; g.lineWidth = v ? 8 : 4; g.beginPath(); g.moveTo(Math.cos(a) * 212, Math.sin(a) * 212); g.lineTo(Math.cos(a) * (v ? 176 : 194), Math.sin(a) * (v ? 176 : 194)); g.stroke(); if (v && cijfers) g.fillText(String(30 + i), Math.cos(a) * 140, Math.sin(a) * 140); }
});
/** Ronde meter met losse wijzer; w loopt van 0 tot 1. */
function klokmeter(r: number, t: THREE.Texture, rand: THREE.Material, w = 0) {
  const g = new THREE.Group(); g.add(staand(rol(r * 1.08, .03, zwart, 56))); const p = net(new THREE.CircleGeometry(r, 56), std(0xffffff, .6, 0, { map: t }), 0, 0, .0155); p.castShadow = false; g.add(p, net(new THREE.TorusGeometry(r * 1.03, r * .07, 14, 64), rand, 0, 0, .018));
  const n = new THREE.Group(); n.add(net(blok(r * .045, r * .92, .006, .002), std(0xb5180e, .3), 0, r * .30, 0)); const as = staand(rol(r * .10, .014, rand, 20)); n.add(as); n.position.z = .03; g.add(n); const zet = (f: number) => { n.rotation.z = (135 - f * 270) * Math.PI / 180; }; zet(w);
  const ruit = net(new THREE.SphereGeometry(r * 1.9, 40, 10, 0, Math.PI * 2, 0, Math.asin(1 / 1.9)), glas, 0, 0, .036 - r * 1.9 * Math.cos(Math.asin(1 / 1.9))); ruit.rotation.order = "XYZ"; ruit.geometry.rotateX(Math.PI / 2); ruit.castShadow = false; g.add(ruit); return { g, zet };
}
function manometer(b: number, el: HTMLElement): Ding { const r = b / 2 / 1.1, m = klokmeter(r, schaal(.667, true), messing); let w = (+el.dataset.w! - 30) / 30, v = 0; m.zet(w); return { g: m.g, diepte: .03, zet(_, dt) { const d = (+el.dataset.w! - 30) / 30; if (dt > 1) { w = d; v = 0; } else for (let i = 0; i < 4; i++) { v += ((d - w) * 90 - v * 9) * dt / 4; w += v * dt / 4; } m.zet(w); return Math.abs(v) + Math.abs(d - w) > .002; } }; }
/** Nixiebuizen: gloeiende cijfers achter glas. */
function nixie(b: number, h: number, el: HTMLElement): Ding {
  const g = new THREE.Group(); g.add(net(blok(b, h * .24, .09, .01), zwart, 0, -h * .38, .045)); let nu = "";
  const buis = [-1, 1].map((q) => { const c = document.createElement("canvas"); c.width = 128; c.height = 200; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const x = q * b * .23, r = b * .19, l = h * .62; const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.9, l * .95), new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.position.set(x, h * .03, .06); m.renderOrder = 2;
    const achter = net(blok(r * 1.7, l * .9, .004, .002), std(0x1a0d08, .9), x, h * .03, .035), ruit = rol(r, l, glas, 28); ruit.position.set(x, h * .03, .05); ruit.castShadow = false; const top = net(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), glas, x, h * .03 + l / 2, .05); top.scale.y = .55; top.castShadow = false; const ringetje = rol(r * 1.08, .016, messing, 28); ringetje.position.set(x, -h * .27, .05); g.add(achter, m, ruit, top, ringetje); return { c, t }; });
  return { g, diepte: .06, zet() { const w = (el.dataset.w ?? "0").padStart(2, "0"); if (w === nu) return false; nu = w; buis.forEach(({ c, t }, i) => { const k = c.getContext("2d")!; k.clearRect(0, 0, 128, 200); k.textAlign = "center"; k.textBaseline = "middle"; k.font = "500 176px 'Barlow Condensed'"; k.strokeStyle = "#ff7a1c"; k.shadowColor = "#ff5a00"; k.shadowBlur = 26; k.lineWidth = 7; k.strokeText(w[i], 64, 106); k.shadowBlur = 8; k.strokeStyle = "#ffd9a0"; k.lineWidth = 3; k.strokeText(w[i], 64, 106); t.needsUpdate = true; }); return true; } };
}
const RUST = matchMedia("(prefers-reduced-motion: reduce)");
/** Bandspoel die draait; sneller zodra het paneel is hersteld. */
function spoel(b: number): Ding {
  const g = new THREE.Group(), r = b / 2, d = new THREE.Group(); const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2, false); for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3, p = new THREE.Path(); p.absellipse(Math.cos(a) * r * .56, Math.sin(a) * r * .56, r * .30, r * .24, 0, Math.PI * 2, true, a); s.holes.push(p); }
  g.add(staand(rol(r * .80, .02, std(0x2a1409, .55), 40))); d.add(net(new THREE.ExtrudeGeometry(s, { depth: .005, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 2, curveSegments: 40 }), chroom, 0, 0, .014), staand(rol(r * .2, .03, messing, 6))); d.children[1].position.z = .024; g.add(d);
  return { g, diepte: .02, zet(st, dt) { const loopt = dt < 1 && !RUST.matches; if (loopt) d.rotation.z -= dt * (st.gier ? 19 : st.aan ? 2.6 : .5); return loopt; } };
}
function stoplicht(b: number, h: number): Ding {
  const g = new THREE.Group(), r = Math.min(b * .34, h * .19), m = [std(0x3a0804, .2, 0, { emissive: 0xff2008 }), std(0x04200e, .2, 0, { emissive: 0x10e060 })]; g.add(net(blok(b, h, .05, .02), blauw, 0, 0, .025)); let v = 0;
  m.forEach((q, i) => { const y = h * (i ? -.235 : .235), l = net(new THREE.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), q, 0, y, .05); l.geometry.rotateX(Math.PI / 2); l.scale.z = .5; const kap = net(new THREE.CylinderGeometry(r * 1.16, r * 1.16, .07, 28, 1, true, Math.PI * .5, Math.PI), std(0x122c44, .5, 0, { side: THREE.DoubleSide }), 0, y, .08); kap.rotation.x = Math.PI / 2; g.add(l, kap, net(new THREE.TorusGeometry(r * 1.06, .008, 10, 40), chroom, 0, y, .05)); });
  return { g, diepte: .05, zet(s, dt) { const o = v; v = naar(v, s.aan ? 1 : 0, dt * 3); m[0].emissiveIntensity = 1.5 * (1 - v); m[1].emissiveIntensity = 1.3 * v; return o !== v; } };
}
function jack(b: number): Ding {
  const g = new THREE.Group(), r = b / 2, m = std(0x07202c, .3, 0, { emissive: 0x37c8ff }); g.add(staand(rol(r * .95, .02, chroom, 6)), staand(rol(r * .72, .034, messing, 28)), staand(rol(r * .44, .036, m, 24)));
  return { g, diepte: .02, zet(s) { m.emissiveIntensity = s.aan ? 1.6 : s.boven ? .5 : .06; return false; } };
}
/** Patchkabel tussen de gekozen bron en bestemming. */
class Kabel {
  readonly g = new THREE.Group(); private sleutel = ""; private lijn: THREE.Curve<THREE.Vector3> | null = null; private licht = new THREE.Mesh(new THREE.SphereGeometry(.024, 16, 12), new THREE.MeshBasicMaterial({ color: 0xbff4ff, toneMapped: false }));
  /** Lichtpuls door de kabel, f van 0 tot 1; negatief is uit. */
  puls(f: number) { this.licht.visible = f >= 0 && !!this.lijn; if (this.licht.visible) this.licht.position.copy(this.lijn!.getPoint(f)); if (this.licht.parent !== this.g) this.g.add(this.licht); }
  zet(a: THREE.Vector3 | null, b: THREE.Vector3 | null) {
    const k = [a, b].map((v) => (v ? `${v.x.toFixed(3)},${v.y.toFixed(3)}` : "-")).join(); if (k === this.sleutel) return false; this.sleutel = k; this.g.traverse((o) => { if (o instanceof THREE.Mesh && o !== this.licht) o.geometry.dispose(); }); this.g.clear(); this.lijn = null; if (!a && !b) return true;
    const van = a ?? new THREE.Vector3(b!.x - .30, b!.y - .02, .05), tot = b ?? new THREE.Vector3(a!.x + .24, a!.y - .10, .05), p = (v: THREE.Vector3, z: number) => new THREE.Vector3(v.x, v.y, z), mid = van.clone().add(tot).multiplyScalar(.5); mid.y -= .035; mid.z = .12;
    this.lijn = new THREE.CatmullRomCurve3([p(van, .05), p(van, .09), p(van.clone().lerp(tot, .12), .125), mid, p(tot.clone().lerp(van, .12), .125), p(tot, .09), p(tot, .05)], false, "centripetal"); this.g.add(net(new THREE.TubeGeometry(this.lijn, 48, .011, 10), std(0xf07a12, .45)));
    for (const [v, vast] of [[van, a], [tot, b]] as const) if (vast) { const q = staand(rol(.02, .07, zwart, 16)); q.position.set(v.x, v.y, .06); this.g.add(q, staand(rol(.0225, .012, chroom, 16))); this.g.children.at(-1)!.position.set(v.x, v.y, .036); } return true;
  }
}

// ---------- testschakelaars: elke console een eigen exemplaar, ontworpen op 0,30 bij 0,68 m ----------
const schroeven = (g: THREE.Group, m: THREE.Material, x = .125, y = .315, z = .034) => { for (const a of [-x, x]) for (const b of [-y, y]) { const s = staand(rol(.012, .014, m, 6)); s.position.set(a, b, z); g.add(s); } };
const streepjes = (g: THREE.Group, r: number, y: number, mat: THREE.Material, van: number, tot: number, n: number) => { for (let i = 0; i < n; i++) { const a = (van + (tot - van) * i / (n - 1)) * Math.PI / 180, m = net(blok(.008, .026, .006, .001), mat, Math.sin(a) * r, y + Math.cos(a) * r, .038); m.rotation.z = -a; g.add(m); } };
function draaischakelaar(h: number): Ding {
  const g = new THREE.Group(), k = new THREE.Group(), L = std(0x3a2205, .25, 0, { emissive: 0xffa020 }); let a = 0; g.scale.setScalar(h / .74); g.add(net(blok(.30, .68, .03, .03), std(0x2a1a12, .3), 0, 0, .014)); schroeven(g, messing);
  g.add(staand(rol(.128, .02, messing, 64))); g.children.at(-1)!.position.set(0, -.10, .036); streepjes(g, .108, -.10, zwart, -60, 60, 7);
  k.add(staand(rol(.082, .05, zwart, 12, .09)), net(blok(.042, .20, .06, .014), zwart, 0, .012, .04), net(blok(.008, .08, .004, .001), std(0xffffff, .4), 0, .062, .072)); k.position.set(0, -.10, .066); g.add(k);
  const v = klokmeter(.085, schaal(.75, false), messing, .1); v.g.position.set(0, .185, .03); g.add(v.g); for (let i = 0; i < 5; i++) g.add(net(blok(.16, .008, .01, .003), zwart, 0, -.262 - i * .014, .03)); const l = net(new THREE.SphereGeometry(.013, 16, 10), L, 0, .055, .032); g.add(l);
  return { g, diepte: .045, zet(s, dt) { const o = a; a = naar(a, s.aan ? 1 : 0, dt * (s.aan ? 4 : 2.4)); k.rotation.z = (62 - a * 124 - (s.boven && !s.uit && !s.aan ? 7 : 0)) * Math.PI / 180; v.zet(.1 + a * .62); L.emissiveIntensity = a * 2; return o !== a; } };
}
function afsluiter(h: number): Ding {
  const g = new THREE.Group(), k = new THREE.Group(); let a = 0; g.scale.setScalar(h / .74); g.add(net(blok(.30, .68, .03, .006), staalmat, 0, 0, .012)); schroeven(g, chroom);
  const buis = rol(.045, .66, std(0x1d6f9a, .35), 24); buis.position.z = .05; g.add(buis); for (const y of [-.24, .0, .30]) { const f = rol(.066, .026, staalmat, 24); f.position.set(0, y - .02, .05); g.add(f); }
  const v = klokmeter(.075, schaal(.7, false), chroom, .05); v.g.position.set(0, .19, .10); g.add(v.g); k.add(net(new THREE.TorusGeometry(.115, .015, 14, 48), rood), staand(rol(.03, .04, rood, 20)), staand(rol(.012, .10, chroom, 12))); k.children[2].position.z = -.05; for (let i = 0; i < 5; i++) { const m = rol(.009, .11, rood, 10), p = new THREE.Group(); m.position.y = .055; p.add(m); p.rotation.z = i * Math.PI * .4; k.add(p); } k.position.set(0, -.12, .16); g.add(k);
  return { g, diepte: .045, zet(s, dt) { const o = a; a = naar(a, s.aan ? 1 : 0, dt * (s.aan ? 3.4 : 1.7)); k.rotation.z = -a * Math.PI * 1.5 - (s.boven && !s.uit && !s.aan ? .12 : 0); k.position.z = .16 - a * .03; v.zet(.05 + a * .55); return o !== a; } };
}
function schuifhendel(h: number): Ding {
  const g = new THREE.Group(), k = new THREE.Group(); let a = 0; g.scale.setScalar(h / .74); g.add(net(blok(.30, .68, .03, .004), wit, 0, 0, .012), net(blok(.05, .54, .012, .004), zwart, 0, 0, .026)); schroeven(g, chroom);
  for (const x of [-.045, .045]) { const s = rol(.008, .56, chroom, 14); s.position.set(x, 0, .045); g.add(s); } for (let i = 0; i < 11; i++) for (const q of [-1, 1]) g.add(net(blok(i % 5 ? .02 : .036, .006, .004, .001), i > 7 ? rood : blauw, q * .10, -.22 + i * .044, .029));
  k.add(net(blok(.13, .07, .04, .01), staalmat, 0, 0, .05), net(blok(.03, .03, .07, .006), chroom, 0, 0, .09)); const t = rol(.024, .21, blauw, 24); t.rotation.z = Math.PI / 2; t.position.z = .135; k.add(t); for (const x of [-.108, .108]) k.add(net(new THREE.SphereGeometry(.027, 20, 14), chroom, x, 0, .135)); g.add(k);
  return { g, diepte: .045, zet(s, dt) { const o = a; a = naar(a, s.aan ? 1 : 0, dt * (s.aan ? 4 : 2)); k.position.y = -.21 + a * .42 + (s.boven && !s.uit && !s.aan ? .015 : 0); return o !== a; } };
}
function telegraaf(h: number): Ding {
  const g = new THREE.Group(), k = new THREE.Group(); let a = 0; g.scale.setScalar(h / .74); g.add(net(blok(.30, .68, .03, .06), std(0x0d3336, .35), 0, 0, .012)); schroeven(g, messing, .11, .30);
  const p = net(new THREE.CircleGeometry(.125, 56), std(0xffffff, .5, 0, { map: doek(256, 256, (c) => { ["#c93a28", "#efe0b4", "#efe0b4", "#1f7a4a"].forEach((kl, i) => { c.fillStyle = kl; c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 128, (-170 + i * 40) * Math.PI / 180, (-130 + i * 40) * Math.PI / 180); c.fill(); }); c.fillStyle = "#1a2a2b"; c.beginPath(); c.arc(128, 128, 56, 0, 7); c.fill(); c.beginPath(); c.arc(128, 128, 128, 0, Math.PI); c.fill(); c.strokeStyle = "#d9a441"; c.lineWidth = 4; for (let i = 0; i <= 4; i++) { const q = (-170 + i * 40) * Math.PI / 180; c.beginPath(); c.moveTo(128 + 56 * Math.cos(q), 128 + 56 * Math.sin(q)); c.lineTo(128 + 128 * Math.cos(q), 128 + 128 * Math.sin(q)); c.stroke(); } }) }), 0, .04, .036); p.castShadow = false;
  g.add(p, net(new THREE.TorusGeometry(.13, .014, 14, 64), messing, 0, .04, .04)); const zuil = rol(.03, .26, messing, 20, .045); zuil.position.set(0, -.19, .04); g.add(zuil); const m = klokmeter(.05, schaal(.7, false), messing, .4); m.g.position.set(0, .255, .03); g.add(m.g);
  k.add(staand(rol(.036, .04, messing, 24)), net(blok(.022, .17, .016, .004), messing, 0, .085, .01)); const greep = rol(.018, .11, hout, 20, .024); greep.rotation.x = Math.PI / 2; greep.position.set(0, .165, .06); k.add(greep, net(new THREE.SphereGeometry(.026, 20, 14), messing, 0, .165, .115)); k.position.set(0, .04, .07); g.add(k);
  return { g, diepte: .045, zet(s, dt) { const o = a; a = naar(a, s.aan ? 1 : 0, dt * (s.aan ? 3.6 : 2)); k.rotation.z = (60 - a * 120 - (s.boven && !s.uit && !s.aan ? 6 : 0)) * Math.PI / 180; return o !== a; } };
}
function noodknop(h: number): Ding {
  const g = new THREE.Group(), kap = new THREE.Group(), rm = std(0xc4150a, .25, 0, { emissive: 0xff1a08, emissiveIntensity: .1 }); let a = 0, d = 0; g.scale.setScalar(h / .74);
  g.add(net(blok(.32, .68, .03, .01), std(0xffffff, .5, 0, { map: doek(256, 512, (c) => { c.fillStyle = "#f2b20c"; c.fillRect(0, 0, 256, 512); c.fillStyle = "#17181a"; for (let i = -6; i < 16; i++) { c.beginPath(); c.moveTo(0, i * 64); c.lineTo(256, i * 64 - 256); c.lineTo(256, i * 64 - 224); c.lineTo(0, i * 64 + 32); c.fill(); } }) }), 0, 0, .012), net(blok(.27, .40, .05, .02), geel, 0, -.02, .035)); schroeven(g, chroom, .135, .315);
  for (const x of [-.09, 0, .09]) g.add(net(new THREE.SphereGeometry(.018, 16, 10), rm, x, .25, .03)); g.add(staand(rol(.092, .03, zwart, 48))); g.children.at(-1)!.position.set(0, -.02, .07);
  const p = new THREE.Group(); const st = staand(rol(.045, .06, chroom, 28)); st.position.z = .03; const bol = net(new THREE.SphereGeometry(.082, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), rm, 0, 0, .058); bol.geometry.rotateX(Math.PI / 2); bol.scale.z = .5; p.add(st, bol, staand(rol(.082, .014, rm, 40))); p.children[2].position.z = .054; p.position.set(0, -.02, .075); g.add(p);
  const ruit = std(0xff5a3a, .08, 0, { transparent: true, opacity: .28, depthWrite: false }); for (const [b, hh, dd, x, y, z] of [[.25, .27, .006, 0, -.135, .115], [.006, .27, .11, -.125, -.135, .06], [.006, .27, .11, .125, -.135, .06], [.25, .006, .11, 0, -.268, .06]]) { const q = net(blok(b, hh, dd, .002), ruit, x, y, z); q.castShadow = false; kap.add(q); } const as = rol(.012, .27, chroom, 14); as.rotation.z = Math.PI / 2; kap.add(as); kap.position.set(0, .135, .07); g.add(kap);
  return { g, diepte: .045, zet(s, dt) { const oa = a, od = d; a = naar(a, s.aan || (s.boven && !s.uit) ? 1 : 0, dt * 4.5); d = naar(d, s.aan ? 1 : 0, dt * 8); kap.rotation.x = -a * 1.9; p.position.z = .075 - d * .024; rm.emissiveIntensity = .1 + d * 1.1; return oa !== a || od !== d; } };
}
const TEST: Record<PaneelNr, (h: number) => Ding> = { 1: hefboom, 2: draaischakelaar, 3: afsluiter, 4: schuifhendel, 5: telegraaf, 6: noodknop };

// ---------- frontplaten ----------
const slijtage: Vezel = (g, w) => {
  for (let i = 0; i < 90; i++) { g.strokeStyle = w() > .5 ? `rgba(255,255,255,${.03 + w() * .07})` : `rgba(0,0,0,${.05 + w() * .1})`; g.lineWidth = .6 + w(); const x = w() * 1400, y = w() * 660, a = w() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 80 * w(), y + Math.sin(a) * 80 * w()); g.stroke(); }
  const rand = (x0: number, y0: number, x1: number, y1: number) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, "rgba(20,14,6,.42)"); q.addColorStop(1, "rgba(20,14,6,0)"); g.fillStyle = q; g.fillRect(0, 0, 1400, 660); }; rand(0, 0, 40, 0); rand(1400, 0, 1360, 0); rand(0, 0, 0, 34); rand(0, 660, 0, 620);
};
const vul = (g: CanvasRenderingContext2D, k: string) => { g.fillStyle = k; g.fillRect(0, 0, 1400, 660); };
const PLATEN: Record<PaneelNr, Vezel> = {
  1(g, w) { vul(g, "#aab58a"); for (let i = 0; i < 15000; i++) { const x = w() * 1400, y = w() * 660, r = 2 + w() * 4; g.fillStyle = w() > .5 ? "rgba(255,255,230,.07)" : "rgba(40,50,20,.08)"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = "#8f3a22"; g.fillRect(0, 74, 1400, 7); },
  2(g, w) { vul(g, "#4a2612"); for (let y = 0; y < 660; y += 2) { const f = y * .02, t = Math.sin(f * 2.3 + Math.sin(f * .7) * 3) * .5 + Math.sin(f * 7.1) * .25 + w() * .35; g.strokeStyle = t > .2 ? `rgba(150,84,38,${t * .55})` : `rgba(20,8,2,${.15 - t * .3})`; g.lineWidth = 2.2; g.beginPath(); for (let x = 0; x <= 1400; x += 28) g.lineTo(x, y + Math.sin(x * .0042 + f * .35) * 16 + Math.sin(x * .0017 + 2) * 22); g.stroke(); } g.strokeStyle = "#d9a441"; g.lineWidth = 4; g.strokeRect(14, 14, 1372, 632); g.lineWidth = 1.5; g.strokeRect(22, 22, 1356, 616); },
  3(g, w) { vul(g, "#2b4a5e"); for (let i = 0; i < 2600; i++) { g.fillStyle = w() > .5 ? "rgba(190,225,240,.05)" : "rgba(0,10,20,.07)"; g.fillRect(w() * 1400 - 200, w() * 660, 200 + w() * 500, 1); } g.lineWidth = 10; for (const [k, y] of [["#2f9ac4", 330], ["#b5472d", 352]] as const) { g.strokeStyle = k; g.globalAlpha = .5; g.beginPath(); g.moveTo(0, y); g.lineTo(700, y); g.lineTo(740, y + 40); g.lineTo(1400, y + 40); g.stroke(); } g.globalAlpha = 1; },
  4(g) { vul(g, "#e4eaea"); g.strokeStyle = "rgba(31,79,122,.13)"; g.lineWidth = 1; for (let x = 0; x < 1400; x += 28) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 660); g.stroke(); } for (let y = 0; y < 660; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(1400, y); g.stroke(); } g.fillStyle = "#1f4f7a"; g.fillRect(0, 0, 1400, 14); g.fillRect(0, 632, 1400, 28); g.fillStyle = "#e0861a"; g.fillRect(0, 624, 1400, 8); },
  5(g, w) { vul(g, "#0f4a4d"); for (let i = 0; i < 5000; i++) { g.fillStyle = w() > .5 ? "rgba(120,220,210,.04)" : "rgba(0,20,20,.08)"; g.beginPath(); g.arc(w() * 1400, w() * 660, 1 + w() * 5, 0, 7); g.fill(); } g.strokeStyle = "#d9a441"; for (const [m, l] of [[16, 5], [27, 1.5]]) { g.lineWidth = l; g.beginPath(); const q = 46; g.moveTo(m + q, m); for (const [x, y, a, b] of [[1400 - m - q, m, 1400 - m, m + q], [1400 - m, 660 - m - q, 1400 - m - q, 660 - m], [m + q, 660 - m, m, 660 - m - q], [m, m + q, m + q, m]]) { g.lineTo(x, y); g.quadraticCurveTo((x + a) / 2 - (Math.sign(x + a - 1400)) * 8, (y + b) / 2 - Math.sign(y + b - 660) * 8, a, b); } g.stroke(); } },
  6(g, w) { vul(g, "#f2b20c"); g.fillStyle = "#17181a"; for (let i = -14; i < 34; i++) { g.beginPath(); g.moveTo(i * 60, 0); g.lineTo(i * 60 + 30, 0); g.lineTo(i * 60 - 630, 660); g.lineTo(i * 60 - 660, 660); g.fill(); } g.fillStyle = "#26282b"; g.fillRect(24, 24, 1352, 612); for (let i = 0; i < 9000; i++) { g.fillStyle = w() > .5 ? "rgba(255,255,255,.03)" : "rgba(0,0,0,.09)"; g.fillRect(24 + w() * 1350, 24 + w() * 610, 2, 2); } g.strokeStyle = "#c4150a"; g.lineWidth = 3; g.strokeRect(30, 30, 1340, 600); },
};

/**
 * De fysieke onderdelen van één console. Elk element met `data-k` in het bedieningsvlak krijgt op dezelfde plek een 3D-onderdeel;
 * het webpagina-element blijft zelf aanklikbaar en bedienbaar met het toetsenbord.
 */
export class Bediening {
  private dingen = new Map<HTMLElement, { d: Ding; maat: string }>(); private vuil = true; private g = new THREE.Group(); private kijk = new MutationObserver(() => { this.vuil = true; });
  private kabel = new Kabel(); private luik = new THREE.Group(); private open = -1; private plaat: THREE.MeshStandardMaterial; status: Status = "geblokkeerd";
  constructor(kast: THREE.Group, private houder: HTMLElement, private host: HTMLElement, private nr: PaneelNr) {
    this.g.position.set(0, 0, PY - .006); kast.add(this.g); this.kijk.observe(host, { subtree: true, childList: true, attributes: true, characterData: true });
    this.plaat = std(0xffffff, nr === 2 || nr === 5 ? .38 : .58, nr === 3 ? .35 : .05, { map: doek(1400, 660, (g, w) => { PLATEN[nr](g, w); slijtage(g, w); }) }); const p = net(new THREE.PlaneGeometry(PB, PZ1 - PZ0), this.plaat, 0, PMID, 0); p.castShadow = false; this.g.add(p);
    for (const x of [-1, 1]) for (const y of [-1, 1]) { const s = staand(rol(.012, .012, chroom, 6)); s.position.set(x * (PB / 2 - .022), PMID + y * ((PZ1 - PZ0) / 2 - .022), .004); this.g.add(s); }
    // rolluik voor een paneel dat nog geen spanning heeft
    const n = 13, hh = (PZ1 - PZ0) / n, slat = STIJL[nr].luik.map((k) => std(k, .45, .35)); for (let i = 0; i < n; i++) this.luik.add(net(blok(PB - .01, hh - .004, .026, .010), slat[i % 2], 0, -hh * (i + .5), .03));
    const greep = net(blok(.5, .03, .05, .01), chroom, 0, -hh * n + .07, .06); this.luik.add(greep); this.luik.position.y = PZ1; this.g.add(this.luik, this.kabel.g);
  }
  /** Meet het bedieningsvlak op en zet elk onderdeel op zijn plek. `ver` is de kijkafstand na het inzoomen. */
  private meet(ver: number) {
    const gezien = new Set<HTMLElement>();
    for (const el of this.host.querySelectorAll<HTMLElement>("[data-k]")) {
      const b = el.offsetWidth, h = el.offsetHeight; if (!b || !h) continue; let x = 0, y = 0; for (let e: HTMLElement | null = el; e && e !== this.houder; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
      gezien.add(el); const k = el.dataset.k!, maat = `${k}${el.dataset.kap}${b}x${h}`; let q = this.dingen.get(el);
      if (q?.maat !== maat) { if (q) this.g.remove(q.d.g); const mb = b * M, mh = h * M; const d = k === "druk" ? drukknop(mb, mh, el.dataset.kap ?? "toets", this.nr) : k === "tuimel" ? tuimel(mb, mh) : k === "hefboom" ? TEST[this.nr](this.nr === 1 ? mh : Math.min(mh, mb * 2.2)) : k === "lamp" ? lampje(mb) : k === "manometer" ? manometer(mb, el) : k === "nixie" ? nixie(mb, mh, el) : k === "spoel" ? spoel(mb) : k === "stoplicht" ? stoplicht(mb, mh) : k === "jack" ? jack(mb) : kader(mb, mh, this.nr); q = { d, maat }; this.dingen.set(el, q); this.g.add(d.g); d.zet(this.stand(el, false), 9); }
      // Een knop steekt uit. Iets naar het midden schuiven houdt de voorkant precies onder zijn opschrift.
      const f = (ver - q.d.diepte) / ver, cx = ((x + b / 2) / PLAAT_PX[0] - .5) * PB * f, cy = ((.5 - (y + h / 2) / PLAAT_PX[1]) * (PZ1 - PZ0)) * f; q.d.g.position.set(cx, PMID + cy, 0); if (k === "druk") q.d.g.scale.set(f, f, 1);
    }
    for (const [el, q] of this.dingen) if (!gezien.has(el)) { this.g.remove(q.d.g); this.dingen.delete(el); }
  }
  private stand(el: HTMLElement, live: boolean): Stand { const l = live ? el.closest("label, button") ?? el : el; return { aan: el.dataset.aan === "true", gier: el.dataset.gier === "true", uit: !!el.closest("fieldset:disabled, :disabled, [aria-disabled=true]"), boven: live && l.matches(":hover"), druk: live && l.matches(":active") }; }
  /** Plek van de testschakelaar op de console. */
  hendelPlek() { const p = new THREE.Vector3(0, PMID, PY + .1); for (const [el, { d }] of this.dingen) if (el.dataset.k === "hefboom") p.set(d.g.position.x, d.g.position.y, PY + .12); return p; }
  /** Golf vanuit de testschakelaar: elk onderdeel springt even op. */
  golf(t: number, sinds = 9) {
    this.kabel.puls(this.nr === 3 && sinds > 0 && sinds < 1.8 ? (sinds / .6) % 1 : -1);
    for (const [el, { d }] of this.dingen) if (el.dataset.k === "hefboom") d.g.rotation.z = this.nr === 3 && sinds > 0 && sinds < 1.7 ? Math.sin(sinds * 75) * .013 * (1 - sinds / 1.7) : 0; const h = this.hendelPlek(); for (const [el, { d }] of this.dingen) { if (el.dataset.k === "hefboom") continue; const q = t * 2.2 - Math.hypot(d.g.position.x - h.x, d.g.position.y - h.y); d.g.position.z = q > 0 && q < .9 ? Math.sin(q / .9 * Math.PI) * .045 : 0; } }
  /** Het rolluik rammelt na een klap; t is de tijd sinds de klap. */
  rammel(t: number) { const a = t < 1 ? .03 * Math.exp(-t * 6) : 0; this.luik.position.z = Math.sin(t * 80) * a; this.luik.rotation.z = Math.sin(t * 63) * a * .25; }
  hermeet() { this.vuil = true; }
  /** Geeft terug of er iets beweegt, zodat schaduw en beeld alleen dan opnieuw worden getekend. */
  zet(dt: number, stil: boolean, live: boolean, ver: number): boolean {
    if (this.host.parentElement !== this.houder || !this.houder.offsetWidth) return false;
    let actief = false; if (this.vuil) { this.vuil = false; this.meet(ver); actief = true; }
    const dicht = this.status === "geblokkeerd" ? 0 : 1, o = this.open; this.open = stil || this.open < 0 ? dicht : naar(this.open, dicht, dt / 1.3); this.luik.scale.y = Math.max(.001, 1 - this.open); this.luik.visible = this.open < 1;
    for (const [el, { d }] of this.dingen) { d.g.visible = this.open > .55; if (d.zet(this.stand(el, live), stil ? 9 : dt)) actief = true; }
    if (this.nr === 3) { const p = (naam: string) => { for (const [el, { d }] of this.dingen) if (el.dataset.groep === naam && el.dataset.aan === "true") return d.g.position; return null; }; this.kabel.g.visible = this.open > .55; if (this.kabel.zet(p("bron"), p("bestemming"))) actief = true; }
    return actief || o !== this.open;
  }
  stop() { this.kijk.disconnect(); }
}
