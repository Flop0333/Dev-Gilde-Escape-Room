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
const doos = new Map<string, THREE.BufferGeometry>();
const blok = (b: number, h: number, d: number, r = .008) => { const k = [b, h, d, r].map((v) => v.toFixed(3)).join(); if (!doos.has(k)) doos.set(k, new RoundedBoxGeometry(b, h, d, 3, Math.min(r, b / 2.1, h / 2.1, d / 2.1))); return doos.get(k)!; };
const net = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const rol = (r: number, h: number, mat: THREE.Material, n = 24, r2 = r) => { const m = net(new THREE.CylinderGeometry(r, r2, h, n), mat); return m; };
const staand = (m: THREE.Mesh) => { m.rotation.x = Math.PI / 2; return m; };

interface Stand { aan: boolean; uit: boolean; boven: boolean; druk: boolean }
interface Ding { g: THREE.Group; diepte: number; zet: (s: Stand, dt: number) => boolean }
/** Beweegt `van` naar `naar`; geeft de nieuwe waarde. */
const naar = (van: number, doel: number, stap: number) => (Math.abs(doel - van) <= stap ? doel : van + Math.sign(doel - van) * stap);

const KAP: Record<string, [number, number, number]> = {   // kleur, gloed uit, gloed aan
  toets: [0xd9cfae, 0, .6], verder: [0x0f7a3e, .12, 1], hint: [0xe8920c, .3, .8], klein: [0xd9cfae, 0, .3],
};
/** Verlichte drukknop: de tekst op de kap komt uit de webpagina. */
function drukknop(b: number, h: number, soort: string): Ding {
  const g = new THREE.Group(), [kl, laag, hoog] = KAP[soort] ?? KAP.toets, kap = std(kl, .32, 0, { emissive: soort === "toets" || soort === "klein" ? 0xff9a1a : kl }); let z = 0, licht = 0;
  g.add(net(blok(b, h, .03, .006), zwart, 0, 0, .008)); const k = net(blok(b - .018, h - .018, .055, .011), kap); g.add(k);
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
function kader(b: number, h: number, rond: boolean): Ding {
  const g = new THREE.Group(), r = .016;
  if (rond) { const t = net(new THREE.TorusGeometry(b / 2 + .004, .012, 12, 48), chroom, 0, 0, .012); g.add(t); return { g, diepte: 0, zet: () => false }; }
  const lijst = (s: THREE.Shape | THREE.Path, x: number, y: number, q: number) => { s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y); s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y); return s; };
  const v = lijst(new THREE.Shape(), b / 2 + .007, h / 2 + .007, .016) as THREE.Shape; v.holes.push(lijst(new THREE.Path(), b / 2 - .001, h / 2 - .001, .01));
  g.add(net(new THREE.ExtrudeGeometry(v, { depth: r, bevelEnabled: true, bevelSize: .004, bevelThickness: .008, bevelSegments: 3, curveSegments: 6 }), zwart));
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

/** Geborsteld en licht beschadigd emaille, eenmalig getekend. */
let emaille: THREE.Texture | null = null;
function lak() {
  if (emaille) return emaille; const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d")!; let z = 77; const w = () => (z = (z * 16807) % 2147483647) / 2147483647;
  g.fillStyle = "#f4f4f4"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 9000; i++) { const v = 215 + w() * 40; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(w() * 1024, w() * 512, 1 + w() * 2, 1 + w() * 2); }
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(120,115,100,${.05 + w() * .1})`; g.lineWidth = .6 + w(); const x = w() * 1024, y = w() * 512, a = w() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 60 * w(), y + Math.sin(a) * 60 * w()); g.stroke(); }
  const rand = (x0: number, y0: number, x1: number, y1: number) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, "rgba(90,80,60,.38)"); q.addColorStop(1, "rgba(90,80,60,0)"); g.fillStyle = q; g.fillRect(0, 0, 1024, 512); };
  rand(0, 0, 34, 0); rand(1024, 0, 990, 0); rand(0, 0, 0, 30); rand(0, 512, 0, 474);
  emaille = new THREE.CanvasTexture(c); emaille.colorSpace = THREE.SRGBColorSpace; emaille.anisotropy = 8; return emaille;
}
const VLAK: Record<PaneelNr, number> = { 1: 0xc4cfba, 2: 0xb0cbc8, 3: 0xdccfa6, 4: 0xc4cfba, 5: 0xb0cbc8, 6: 0xdccfa6 };

/**
 * De fysieke onderdelen van één console. Elk element met `data-k` in het bedieningsvlak krijgt op dezelfde plek een 3D-onderdeel;
 * het webpagina-element blijft zelf aanklikbaar en bedienbaar met het toetsenbord.
 */
export class Bediening {
  private dingen = new Map<HTMLElement, { d: Ding; maat: string }>(); private vuil = true; private g = new THREE.Group(); private kijk = new MutationObserver(() => { this.vuil = true; });
  private luik = new THREE.Group(); private open = -1; private plaat: THREE.MeshStandardMaterial; status: Status = "geblokkeerd";
  constructor(kast: THREE.Group, private houder: HTMLElement, private host: HTMLElement, nr: PaneelNr) {
    this.g.position.set(0, 0, PY - .006); kast.add(this.g); this.kijk.observe(host, { subtree: true, childList: true, attributes: true, characterData: true });
    this.plaat = std(VLAK[nr], .62, .05, { map: lak() }); const p = net(new THREE.PlaneGeometry(PB, PZ1 - PZ0), this.plaat, 0, PMID, 0); p.castShadow = false; this.g.add(p);
    for (const x of [-1, 1]) for (const y of [-1, 1]) { const s = staand(rol(.012, .012, chroom, 6)); s.position.set(x * (PB / 2 - .022), PMID + y * ((PZ1 - PZ0) / 2 - .022), .004); this.g.add(s); }
    // rolluik voor een paneel dat nog geen spanning heeft
    const n = 13, hh = (PZ1 - PZ0) / n, staal = std(0x5b6664, .42, .75); for (let i = 0; i < n; i++) this.luik.add(net(blok(PB - .01, hh - .004, .026, .010), staal, 0, -hh * (i + .5), .03));
    const greep = net(blok(.5, .03, .05, .01), chroom, 0, -hh * n + .07, .06); this.luik.add(greep); this.luik.position.y = PZ1; this.g.add(this.luik);
  }
  /** Meet het bedieningsvlak op en zet elk onderdeel op zijn plek. `ver` is de kijkafstand na het inzoomen. */
  private meet(ver: number) {
    const gezien = new Set<HTMLElement>();
    for (const el of this.host.querySelectorAll<HTMLElement>("[data-k]")) {
      const b = el.offsetWidth, h = el.offsetHeight; if (!b || !h) continue; let x = 0, y = 0; for (let e: HTMLElement | null = el; e && e !== this.houder; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
      gezien.add(el); const k = el.dataset.k!, maat = `${k}${el.dataset.kap}${b}x${h}`; let q = this.dingen.get(el);
      if (q?.maat !== maat) { if (q) this.g.remove(q.d.g); const mb = b * M, mh = h * M; const d = k === "druk" ? drukknop(mb, mh, el.dataset.kap ?? "toets") : k === "tuimel" ? tuimel(mb, mh) : k === "hefboom" ? hefboom(mh) : k === "lamp" ? lampje(mb) : kader(mb, mh, k === "ring"); q = { d, maat }; this.dingen.set(el, q); this.g.add(d.g); d.zet(this.stand(el, false), 9); }
      // Een knop steekt uit. Iets naar het midden schuiven houdt de voorkant precies onder zijn opschrift.
      const f = (ver - q.d.diepte) / ver, cx = ((x + b / 2) / PLAAT_PX[0] - .5) * PB * f, cy = ((.5 - (y + h / 2) / PLAAT_PX[1]) * (PZ1 - PZ0)) * f; q.d.g.position.set(cx, PMID + cy, 0); if (k === "druk") q.d.g.scale.set(f, f, 1);
    }
    for (const [el, q] of this.dingen) if (!gezien.has(el)) { this.g.remove(q.d.g); this.dingen.delete(el); }
  }
  private stand(el: HTMLElement, live: boolean): Stand { const l = live ? el.closest("label, button") ?? el : el; return { aan: el.dataset.aan === "true", uit: !!el.closest("fieldset:disabled, :disabled, [aria-disabled=true]"), boven: live && l.matches(":hover"), druk: live && l.matches(":active") }; }
  hermeet() { this.vuil = true; }
  /** Geeft terug of er iets beweegt, zodat schaduw en beeld alleen dan opnieuw worden getekend. */
  zet(dt: number, stil: boolean, live: boolean, ver: number): boolean {
    if (this.host.parentElement !== this.houder || !this.houder.offsetWidth) return false;
    let actief = false; if (this.vuil) { this.vuil = false; this.meet(ver); actief = true; }
    const dicht = this.status === "geblokkeerd" ? 0 : 1, o = this.open; this.open = stil || this.open < 0 ? dicht : naar(this.open, dicht, dt / 1.3); this.luik.scale.y = Math.max(.001, 1 - this.open); this.luik.visible = this.open < 1;
    for (const [el, { d }] of this.dingen) { d.g.visible = this.open > .55; if (d.zet(this.stand(el, live), stil ? 9 : dt)) actief = true; }
    return actief || o !== this.open;
  }
  stop() { this.kijk.disconnect(); }
}
