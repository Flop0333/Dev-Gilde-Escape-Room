import * as THREE from "three";
import { METER } from "../puzzels/meter";
import { PANELEN, STATUS_TEKST, statusVanPaneel, type PaneelNr } from "../spel/panelen";
import { KAMER, laadKamer } from "./laad";
import { gedeeld, maakMateriaal } from "./materiaal";
import { Pixelbeeld } from "./pixel";
import { maakNevel, maakVuur } from "./vuur";

const OOG = 1.68, rad = Math.PI / 180, [STRAAL] = KAMER.ruimte;
/** Kijkrichting naar een paneel, vanuit het midden van de kamer. */
const richting = (nr: PaneelNr) => { const p = KAMER.panelen[nr]; return Math.atan2(-p.x, p.y); };
const hoek = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const START = { x: 0, z: 0, yaw: richting(1), pitch: 0 };
export type Kant = "links" | "rechts" | null;

/** Eén beeldscherm of bord, getekend op een klein canvas zodat ook de letters hoekig zijn. */
class Bord {
  private c = document.createElement("canvas"); private vorige = ""; readonly mesh: THREE.Mesh; private t: THREE.CanvasTexture;
  constructor(b: number, h: number, private px = 130) {
    this.c.width = Math.round(b * px); this.c.height = Math.round(h * px); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.magFilter = THREE.NearestFilter; this.t.generateMipmaps = false; this.t.minFilter = THREE.LinearFilter;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ map: this.t }));
  }
  teken(sleutel: string, f: (g: CanvasRenderingContext2D, b: number, h: number) => void) { if (sleutel === this.vorige) return; this.vorige = sleutel; f(this.c.getContext("2d")!, this.c.width, this.c.height); this.t.needsUpdate = true; }
  tekst(regels: string[], kleur: string, maat: number, links = false) {
    this.teken(regels.join("|") + kleur, (g, b, h) => {
      g.fillStyle = "#0b0a06"; g.fillRect(0, 0, b, h); g.fillStyle = kleur; g.font = `${Math.round(maat * this.px)}px VT323, monospace`; g.textBaseline = "middle"; g.textAlign = links ? "left" : "center";
      regels.forEach((r, i) => g.fillText(r, links ? 5 : b / 2, links ? (.09 + i * maat) * this.px : h / 2 + 1 + (i - (regels.length - 1) / 2) * maat * this.px, b - 4));
    });
  }
}

export interface ZaalOpties { opDoel: (nr: PaneelNr | null) => void; opKies: (nr: PaneelNr) => void; opKant: (k: Kant) => void; opLoop: () => void }

/** De kleine ronde controlekamer. React stuurt `opgelost`, `actief`, `pauze` en `zoom`. */
export class Zaal {
  opgelost = 0; actief = false; pauze = false; zoom: PaneelNr | null = null;
  readonly plek = { ...START };
  private r: THREE.WebGLRenderer; private beeld: Pixelbeeld; private s = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(68, 1, .05, 20);
  private u!: ReturnType<typeof gedeeld>; private vuren: ReturnType<typeof maakVuur>[] = []; private nevel = maakNevel();
  private kasten: { nr: PaneelNr; box: THREE.Box3; g: THREE.Group; pijlen: THREE.Mesh[]; vloer: THREE.Mesh[] }[] = [];
  private toetsen = new Set<string>(); readonly stick = { x: 0, y: 0 }; private doel: PaneelNr | null = null; private kant: Kant = null; private draai: number | null = null;
  private id = 0; private vorige = 0; private t = 0; private loop = 0; private klaar = false; private weg = false; private dicht = 0; private zoomNr: PaneelNr = 1;
  private rust = matchMedia("(prefers-reduced-motion: reduce)"); private af = new AbortController(); private ro: ResizeObserver;
  private stelSchermen: (() => void)[] = []; private naald!: THREE.Mesh; private luik!: THREE.Group; private spoelen: THREE.Mesh[] = []; private ray = new THREE.Raycaster();

  constructor(private el: HTMLCanvasElement, private o: ZaalOpties) {
    this.r = new THREE.WebGLRenderer({ canvas: el, antialias: false }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.beeld = new Pixelbeeld(this.r);
    this.s.background = new THREE.Color(0x050403); this.cam.rotation.order = "YXZ";
    this.ro = new ResizeObserver(() => this.maat()); this.ro.observe(el); this.maat(); this.invoer();
  }

  async laad() {
    const [{ delen, kaarten, lichtkaart }] = await Promise.all([laadKamer(), document.fonts.load("20px VT323"), document.fonts.load("20px 'Jersey 10'")]);
    if (this.weg) return;
    const P = PANELEN.map((p) => KAMER.panelen[p.nr]), l = Math.hypot(P[0].x, P[0].y), voor = P.map((p) => new THREE.Vector2(p.x, -p.y).multiplyScalar((l - .8) / l));
    this.u = gedeeld(lichtkaart, KAMER.licht, voor);
    for (const d of delen) { const m = new THREE.Mesh(d.g, maakMateriaal(d.mat, d.klein, this.u, kaarten)); m.matrixAutoUpdate = false; this.s.add(m); }
    PANELEN.forEach(({ nr }, i) => {
      const [x, y, z] = KAMER.vuur[nr], v = maakVuur(new THREE.Vector3(x, z, -y), i); this.vuren.push(v); this.s.add(v.g);
      const g = new THREE.Group(); g.position.set(P[i].x, 0, -P[i].y); g.rotation.y = P[i].rot * rad; this.s.add(g); g.updateMatrixWorld();
      // wegwijzers: twee wenkende pijlen naast het bord en drie pijlen op de vloer
      const punt = (b: number, h: number) => new THREE.Shape([[0, -h / 2], [b / 2, h / 6], [b / 5, h / 6], [b / 5, h / 2], [-b / 5, h / 2], [-b / 5, h / 6], [-b / 2, h / 6]].map(([a, c]) => new THREE.Vector2(a, c)));
      const amber = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, .4, .02), side: THREE.DoubleSide, transparent: true });
      const pijlen = [-1, 1].map((k) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(punt(.3, .32)), amber()); m.rotation.z = k < 0 ? Math.PI / 2 : -Math.PI / 2; m.position.set(k * .84, 2.71, .5); g.add(m); return m; });
      const vloer = [0, 1, 2].map((k) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(punt(.42, .3)), amber()); m.rotation.x = Math.PI / 2; m.rotation.z = 0; m.scale.y = 1; m.position.set(0, .012, 2.55 - k * .36); g.add(m); return m; });
      this.kasten.push({ nr, g, pijlen, vloer, box: new THREE.Box3(new THREE.Vector3(-.78, 0, 0), new THREE.Vector3(.78, 3.0, 1.34)) });
      this.inrichten(nr, g, kaarten);
    });
    this.s.add(this.nevel.g); this.klaar = true; this.u.kalm.value = PANELEN.map((p) => (p.nr <= this.opgelost ? 1 : 0)); this.ververs();
    this.id = requestAnimationFrame(this.lus);
  }

  private los(geo: THREE.BufferGeometry, naam: string, kaarten: Record<string, THREE.Texture>) {
    const n = geo.attributes.position.count, l = new Float32Array(n * 3); for (let i = 0; i < n; i++) l.set([.62, .3, .3], i * 3); geo.setAttribute("licht", new THREE.BufferAttribute(l, 3)); return new THREE.Mesh(geo, maakMateriaal(naam, true, this.u, kaarten));
  }

  /** Beeldschermen, borden en bewegende onderdelen. Maten sluiten aan op paneel() in tools/scene/hal.py. */
  private inrichten(nr: PaneelNr, g: THREE.Group, k: Record<string, THREE.Texture>) {
    const scherm = (x: number, y0: number, y1: number, z: number) => { const b = new Bord(x * 2, y1 - y0); b.mesh.position.set(0, (y0 + y1) / 2, z); g.add(b.mesh); return b; };
    const A = "#ffb640", R = "#ff5a3a", G = "#8fe08a", af = () => this.opgelost >= nr;
    if (nr === 1) { const b = scherm(.26, 1.25, 1.41, .635); this.stelSchermen.push(() => b.tekst([af() ? "02" : "05"], af() ? A : R, .19)); }
    if (nr === 2) { const b = scherm(.47, 1.49, 2.04, .76); this.stelSchermen.push(() => b.tekst(af() ? ["C-02", "A-17", "OPEN"] : this.opgelost === 1 ? ["C-02", "1 BERICHT", "_"] : ["C-02", "_"], af() ? G : A, .17, true)); }
    if (nr === 3) { const b = scherm(.17, 1.28, 1.44, .625); this.stelSchermen.push(() => b.tekst([af() ? "OK" : "UIT"], af() ? G : R, .15)); }
    if (nr === 4) { const b = scherm(.36, 1.24, 1.42, .635); this.stelSchermen.push(() => b.tekst([af() ? "VRIJ" : "GATE ROOD"], af() ? G : R, .17));
      for (const s of [-1, 1]) { const m = this.los(new THREE.CircleGeometry(.255, 16), "t_reel", k); m.position.set(s * .31, 1.86, .675); g.add(m); this.spoelen.push(m); } }
    if (nr === 5) { const v = new THREE.Shape([[-.02, -.09], [.02, -.09], [.008, .33], [-.008, .33]].map(([x, y]) => new THREE.Vector2(x, y))); this.naald = this.los(new THREE.ShapeGeometry(v), "rood", k); this.naald.position.set(0, 1.74, .667); const d = this.los(new THREE.CircleGeometry(.045, 10), "bakeliet", k); d.position.set(0, 1.74, .671); g.add(this.naald, d); }
    if (nr === 6) { const b = scherm(.56, 1.52, 2.1, .645); this.stelSchermen.push(() => b.tekst(af() ? ["NOOD-06", "ACTIEF", "DRUK 46"] : [""], A, .18, true));
      this.luik = new THREE.Group(); for (let i = 0; i < 6; i++) { const m = this.los(new THREE.BoxGeometry(1.12, .09, .014), i % 2 ? "groen" : "staal", k); m.position.set(0, -.048 - i * .097, .656); this.luik.add(m); } this.luik.position.y = 2.1; g.add(this.luik); }
    const b = new Bord(1.12, .38, 120), p = PANELEN[nr - 1]; b.mesh.position.set(0, 2.71, .464); g.add(b.mesh);
    this.stelSchermen.push(() => { const s = statusVanPaneel(nr, this.opgelost); b.teken(s, (c, w, h) => {
      const [vlak, inkt] = { geblokkeerd: ["#3c362b", "#8d8063"], beschikbaar: ["#f59a10", "#1a1814"], opgelost: ["#3f543c", "#e8e0c0"] }[s];
      c.fillStyle = inkt; c.fillRect(0, 0, w, h); c.fillStyle = vlak; c.fillRect(2, 2, w - 4, h - 4); c.fillStyle = inkt; c.textBaseline = "alphabetic"; c.textAlign = "left";
      c.font = "44px 'Jersey 10'"; c.fillText(p.code, 6, 36); c.font = "22px 'Jersey 10'"; c.fillText(p.onderwerp, 48, 20, w - 53); c.font = "18px 'Jersey 10'"; c.fillText(STATUS_TEKST[s], 48, 38, w - 53);
    }); });
  }

  ververs() { if (this.klaar) this.stelSchermen.forEach((f) => f()); }
  naarStart() { Object.assign(this.plek, START); }
  /** Draait de speler rustig naar een paneel. */
  draaiNaar(nr: PaneelNr) { const p = this.plek, q = KAMER.panelen[nr]; this.draai = Math.atan2(-(q.x - p.x), -(-q.y - p.z)); this.o.opLoop(); }

  // ---------- invoer ----------
  private invoer() {
    const { signal } = this.af, el = this.el, vrij = () => this.actief && !this.pauze && !this.zoom;
    const TOETS: Record<string, string> = { KeyW: "voor", ArrowUp: "voor", KeyS: "achter", ArrowDown: "achter", KeyA: "links", KeyD: "rechts", ArrowLeft: "draaiL", ArrowRight: "draaiR" };
    addEventListener("keydown", (e) => {
      if (!vrij() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "KeyE" && !e.repeat && this.doel) { e.preventDefault(); this.kies(this.doel); }
      const k = TOETS[e.code]; if (!k) return; this.toetsen.add(k); if (k.startsWith("draai")) this.draai = null; if (e.code.startsWith("Arrow")) e.preventDefault(); this.o.opLoop();
    }, { signal });
    addEventListener("keyup", (e) => { const k = TOETS[e.code]; if (k) this.toetsen.delete(k); }, { signal }); addEventListener("blur", () => this.toetsen.clear(), { signal });
    const kijk = (dx: number, dy: number, f: number) => { this.draai = null; this.plek.yaw -= dx * f; this.plek.pitch = Math.max(-.8, Math.min(.8, this.plek.pitch - dy * f)); };
    let sleep: { id: number; x: number; y: number; ver: number } | null = null;
    el.addEventListener("pointerdown", (e) => { if (!vrij() || sleep) return; sleep = { id: e.pointerId, x: e.clientX, y: e.clientY, ver: 0 }; try { el.setPointerCapture(e.pointerId); } catch { /* geen probleem */ } }, { signal });
    el.addEventListener("pointermove", (e) => {
      if (!vrij()) return;
      if (sleep?.id === e.pointerId) { const dx = e.clientX - sleep.x, dy = e.clientY - sleep.y; sleep.ver += Math.abs(dx) + Math.abs(dy); sleep.x = e.clientX; sleep.y = e.clientY; if (sleep.ver > 6) this.o.opLoop(); kijk(-dx, -dy, e.pointerType === "touch" ? .0062 : .0046); }
      else if (e.pointerType === "mouse") { const r = this.onder(e); el.style.cursor = r && statusVanPaneel(r, this.opgelost) !== "geblokkeerd" ? "pointer" : ""; }
    }, { signal });
    const los = (e: PointerEvent) => { if (sleep?.id !== e.pointerId) return; const klik = sleep.ver < 7 && e.type === "pointerup"; sleep = null; if (!klik || !vrij()) return; const nr = this.onder(e); if (nr) this.kies(nr); };
    el.addEventListener("pointerup", los, { signal }); el.addEventListener("pointercancel", los, { signal });
  }
  private kies(nr: PaneelNr) { this.toetsen.clear(); this.o.opKies(nr); }
  private onder(e: PointerEvent) { const r = this.el.getBoundingClientRect(); return this.klaar ? this.raak(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2)) : null; }
  private raak(p: THREE.Vector2): PaneelNr | null {
    this.ray.setFromCamera(p, this.cam); let best: PaneelNr | null = null, d = 99; const q = new THREE.Vector3(), straal = new THREE.Ray();
    for (const k of this.kasten) { straal.copy(this.ray.ray).applyMatrix4(k.g.matrixWorld.clone().invert()); if (straal.intersectBox(k.box, q)) { const a = q.distanceTo(straal.origin); if (a < d) { d = a; best = k.nr; } } }
    return best;
  }

  private stap(dt: number) {
    const h = (k: string) => (this.toetsen.has(k) ? 1 : 0), p = this.plek; p.yaw += (h("draaiL") - h("draaiR")) * 2.1 * dt;
    if (this.draai !== null) { const d = hoek(this.draai - p.yaw), s = this.rust.matches ? Math.abs(d) : Math.min(Math.abs(d), (1 + Math.abs(d) * 4) * dt); p.yaw += Math.sign(d) * s; p.pitch *= 1 - Math.min(1, dt * 5); if (Math.abs(d) < .01) this.draai = null; }
    let v = h("voor") - h("achter") - this.stick.y, z = h("rechts") - h("links") + this.stick.x; const l = Math.hypot(v, z); if (l < .05) return; if (l > 1) { v /= l; z /= l; }
    const f = 2.1 * dt, s = Math.sin(p.yaw), c = Math.cos(p.yaw); p.x += (-s * v + c * z) * f; p.z += (-c * v - s * z) * f; this.loop += f;
    const r = Math.hypot(p.x, p.z); if (r > STRAAL) { p.x *= STRAAL / r; p.z *= STRAAL / r; }   // langs de lessenaars glijden
  }

  private lus = (ms: number) => {
    this.id = requestAnimationFrame(this.lus); const dt = Math.min(.1, (ms - this.vorige) / 1000), traag = this.pauze || (this.zoom && this.dicht >= 1); if (dt < (traag ? .09 : .015)) return; this.vorige = ms;
    const stil = this.rust.matches; if (!stil) this.t += dt;
    if (this.actief && !this.pauze && !this.zoom) this.stap(dt);
    this.teken(dt, stil);
  };

  private teken(dt: number, stil: boolean) {
    const u = this.u, k = u.kalm.value as number[], t = this.t, p = this.plek; let som = 0;
    k.forEach((v, i) => { const d = i < this.opgelost ? 1 : 0; k[i] = stil ? d : v + Math.sign(d - v) * Math.min(Math.abs(d - v), dt / 1.6); som += k[i]; });
    const alg = u.algemeen.value = som / 6; u.puls.value = stil ? .8 : .62 + .38 * Math.sin(t * 1.5); u.flakker.value = stil ? 1 : .9 + .07 * Math.sin(t * 5.1) + .05 * Math.sin(t * 8.3 + 1);
    u.mist.value.setRGB(.035, .016, .008).lerp(new THREE.Color().setRGB(.03, .036, .026), alg); u.dicht.value = .05 - .04 * alg;
    const ft = Math.floor(t * 10) / 10;   // vuur in tien beelden per seconde, als een ouderwetse animatie
    this.vuren.forEach((v, i) => v.zet(stil ? 4.2 + i : ft, 1 - k[i])); this.nevel.zet(stil ? 3 : ft, 1 - alg);
    this.luik.scale.y = Math.max(.02, 1 - k[5]); this.spoelen.forEach((m) => { if (k[3] > .9 && !stil) m.rotation.z -= dt * 1.4; });
    const w = this.opgelost >= 5 ? 46 : stil ? 42 : 44 + 2.2 * Math.max(-1, Math.min(1, 2.4 * Math.sin(t * 1.1))); this.naald.rotation.z = -METER.hoek(w) * rad;

    // wegwijzers bij het paneel dat aan de beurt is
    const nu = this.actief && this.opgelost < 6 ? this.opgelost + 1 : 0;
    for (const q of this.kasten) { const aan = q.nr === nu; q.pijlen.forEach((m, i) => { m.visible = aan && !this.zoom; m.position.x = (i ? 1 : -1) * (.84 + (stil ? 0 : Math.round(Math.sin(t * 4) * 3) * .02)); });
      q.vloer.forEach((m, i) => { m.visible = aan; (m.material as THREE.MeshBasicMaterial).opacity = stil ? .8 : .25 + .75 * Math.max(0, Math.sin(t * 3.2 - i * .9)); });
      if (aan) { const a = q.g.localToWorld(new THREE.Vector3(0, 0, 1)); u.spot.value.copy(a); } }
    u.spotAan.value = nu && !this.zoom ? (stil ? .8 : .72 + .22 * Math.sin(t * 2)) : 0;

    // camera: rondkijken of ingezoomd op een console
    if (this.zoom) { this.zoomNr = this.zoom; } this.dicht = Math.max(0, Math.min(1, stil ? (this.zoom ? 1 : 0) : this.dicht + (this.zoom ? dt : -dt) / .7));
    if (this.actief) this.cam.position.set(p.x, OOG + (stil ? 0 : Math.sin(this.loop * 5) * .015), p.z), this.cam.rotation.set(p.pitch, p.yaw, 0);
    else { this.cam.position.set(.3, 1.66, 1.0); this.cam.rotation.set(0, (stil ? 0 : Math.sin(t * .12) * .4) - .12, 0); }
    if (this.dicht > 0) { const e = this.dicht * this.dicht * (3 - 2 * this.dicht), g = this.kasten[this.zoomNr - 1].g, doel = g.localToWorld(new THREE.Vector3(0, 1.7, 1.2)); this.cam.position.lerp(doel, e); this.cam.rotation.set(p.pitch * (1 - e), p.yaw + hoek(g.rotation.y - p.yaw) * e, 0); }
    this.cam.updateMatrixWorld();
    let d: PaneelNr | null = null, kant: Kant = null;
    if (this.actief && !this.zoom) { d = this.raak(new THREE.Vector2(0, 0)); if (nu) { const q = KAMER.panelen[nu], h = hoek(Math.atan2(-(q.x - p.x), q.y + p.z) - p.yaw), rand = Math.atan(Math.tan(this.cam.fov * rad / 2) * this.cam.aspect) - .12; if (Math.abs(h) > rand) kant = h > 0 ? "links" : "rechts"; } }
    if (d !== this.doel) { this.doel = d; this.o.opDoel(d); } if (kant !== this.kant) { this.kant = kant; this.o.opKant(kant); }
    this.beeld.teken(this.s, this.cam);
  }
  /** Eén kamerpixel is ongeveer drie schermpixels. */
  private maat() { const b = this.el.clientWidth || 1, h = this.el.clientHeight || 1, px = Math.max(2, Math.round(h / 230)), w = Math.max(1, Math.round(b / px)), v = Math.max(1, Math.round(h / px)); this.r.setPixelRatio(1); this.r.setSize(w, v, false); this.beeld.maat(w, v); this.cam.aspect = b / h; this.cam.fov = b / h < 1.1 ? 82 : 70; this.cam.updateProjectionMatrix(); }

  stop() { this.weg = true; cancelAnimationFrame(this.id); this.af.abort(); this.ro.disconnect(); this.beeld.weg(); this.s.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); this.r.dispose(); }
}
