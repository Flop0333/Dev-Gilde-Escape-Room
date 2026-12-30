import * as THREE from "three";
import { METER } from "../puzzels/meter";
import { PANELEN, STATUS_TEKST, statusVanPaneel, type PaneelNr } from "../spel/panelen";
import { KAMER, laadKamer } from "./laad";
import { gedeeld, maakMateriaal } from "./materiaal";
import { maakNevel, maakVuur } from "./vuur";

const OOG = 1.68, STRAAL = .34, BEREIK = 3.3, rad = Math.PI / 180;
const START = { x: 0, z: 5.3, yaw: 0, pitch: -.03 };
type Vak = { x0: number; x1: number; z0: number; z1: number };

/** Eén beeldscherm of bord dat met canvas wordt getekend. */
class Bord {
  private c = document.createElement("canvas"); private vorige = ""; readonly mesh: THREE.Mesh; private t: THREE.CanvasTexture;
  constructor(b: number, h: number, private px = 420) {
    this.c.width = Math.round(b * px); this.c.height = Math.round(h * px); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ map: this.t, toneMapped: false }));
  }
  teken(sleutel: string, f: (g: CanvasRenderingContext2D, b: number, h: number) => void) { if (sleutel === this.vorige) return; this.vorige = sleutel; f(this.c.getContext("2d")!, this.c.width, this.c.height); this.t.needsUpdate = true; }
  tekst(regels: string[], kleur: string, maat: number, links = false) {
    this.teken(regels.join("|") + kleur, (g, b, h) => {
      g.fillStyle = "#0b0a06"; g.fillRect(0, 0, b, h); g.fillStyle = kleur; g.shadowColor = kleur; g.shadowBlur = this.px * .02; g.font = `${maat * this.px}px VT323, monospace`; g.textBaseline = "middle"; g.textAlign = links ? "left" : "center";
      regels.forEach((r, i) => g.fillText(r, links ? .05 * this.px : b / 2, links ? (.09 + i * maat) * this.px : h / 2 + (i - (regels.length - 1) / 2) * maat * this.px, b * .94)); g.shadowBlur = 0;
      g.fillStyle = "#0003"; for (let y = 0; y < h; y += 4) g.fillRect(0, y, b, 1);
    });
  }
}

export interface ZaalOpties { opDoel: (nr: PaneelNr | null) => void; opKies: (nr: PaneelNr) => void; opVer: (nr: PaneelNr) => void; opLoop: () => void }

/** De beloopbare controlekamer: tekenen, botsen, kijken en aanwijzen. React stuurt alleen `opgelost`, `actief` en `pauze`. */
export class Zaal {
  opgelost = 0; actief = false; pauze = false;
  readonly plek = { ...START };
  private r: THREE.WebGLRenderer; private s = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(68, 1, .05, 40);
  private u!: ReturnType<typeof gedeeld>; private vuren: ReturnType<typeof maakVuur>[] = []; private nevel = maakNevel();
  private vakken: Vak[] = KAMER.bots.map(([x0, x1, y0, y1]) => ({ x0, x1, z0: -y1, z1: -y0 }));
  private kasten: { nr: PaneelNr; box: THREE.Box3; voor: THREE.Vector3 }[] = [];
  private toetsen = new Set<string>(); readonly stick = { x: 0, y: 0 }; private doel: PaneelNr | null = null;
  private id = 0; private vorige = 0; private t = 0; private loop = 0; private schaal = Math.min(devicePixelRatio, 1.5); private traag = 0; private klaar = false; private weg = false;
  private rust = matchMedia("(prefers-reduced-motion: reduce)"); private af = new AbortController(); private ro: ResizeObserver;
  private stelSchermen: (() => void)[] = []; private naald!: THREE.Mesh; private luik!: THREE.Group; private spoelen: THREE.Mesh[] = []; private ray = new THREE.Raycaster();

  constructor(private el: HTMLCanvasElement, private o: ZaalOpties) {
    this.r = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: "high-performance" });
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05; this.s.background = new THREE.Color(0x0a0906); this.cam.rotation.order = "YXZ";
    this.ro = new ResizeObserver(() => this.maat()); this.ro.observe(el); this.maat(); this.invoer();
  }

  async laad() {
    const [{ delen, kaarten, lichtkaart }] = await Promise.all([laadKamer(), document.fonts.load("20px VT323"), document.fonts.load("700 20px 'Barlow Condensed'")]);
    if (this.weg) return;
    const P = PANELEN.map((p) => KAMER.panelen[p.nr]);
    // zwaartepunt van elke zone ligt vóór het paneel
    const voor = P.map((p) => new THREE.Vector3(p.x + Math.sin(p.rot * rad) * .9, 0, -p.y + Math.cos(p.rot * rad) * .9));
    this.u = gedeeld(lichtkaart, KAMER.licht, voor.map((v) => new THREE.Vector2(v.x, v.z)));
    for (const d of delen) { const m = new THREE.Mesh(d.g, maakMateriaal(d.mat, d.klein, this.u, kaarten)); m.matrixAutoUpdate = false; this.s.add(m); }
    PANELEN.forEach(({ nr }, i) => {
      const [x, y, z] = KAMER.vuur[nr], v = maakVuur(new THREE.Vector3(x, z, -y), i); this.vuren.push(v); this.s.add(v.g);
      const g = new THREE.Group(); g.position.set(P[i].x, 0, -P[i].y); g.rotation.y = P[i].rot * rad; this.s.add(g); g.updateMatrixWorld();
      this.kasten.push({ nr, voor: voor[i], box: new THREE.Box3(new THREE.Vector3(-.8, 0, 0), new THREE.Vector3(.8, 3.3, 1.34)).applyMatrix4(g.matrixWorld) });
      this.inrichten(nr, g, kaarten);
    });
    this.s.add(this.nevel.g); this.klaar = true; this.u.kalm.value = PANELEN.map((p) => (p.nr <= this.opgelost ? 1 : 0)); this.ververs();
    await this.r.compileAsync(this.s, this.cam).catch(() => {}); this.id = requestAnimationFrame(this.lus);
  }

  private los(geo: THREE.BufferGeometry, naam: string, kaarten: Record<string, THREE.Texture>) {
    const n = geo.attributes.position.count, l = new Float32Array(n * 3); for (let i = 0; i < n; i++) l.set([.62, .3, .3], i * 3); geo.setAttribute("licht", new THREE.BufferAttribute(l, 3)); return new THREE.Mesh(geo, maakMateriaal(naam, true, this.u, kaarten));
  }

  /** Beeldschermen, borden en bewegende onderdelen. Maten sluiten aan op paneel() in tools/scene/hal.py. */
  private inrichten(nr: PaneelNr, g: THREE.Group, k: Record<string, THREE.Texture>) {
    const scherm = (x: number, y0: number, y1: number, z: number) => { const b = new Bord(x * 2, y1 - y0, nr === 6 ? 420 : 600); b.mesh.position.set(0, (y0 + y1) / 2, z); g.add(b.mesh); return b; };
    const A = "#ffb640", R = "#ff5a3a", G = "#8fe08a", af = () => this.opgelost >= nr;
    if (nr === 1) { const b = scherm(.26, 1.25, 1.41, .6325); this.stelSchermen.push(() => b.tekst([af() ? "02" : "05"], af() ? A : R, .17)); }
    if (nr === 2) { const b = scherm(.47, 1.49, 2.04, .757); this.stelSchermen.push(() => b.tekst(af() ? ["CONSOLE C-02", "ALARM  A-17", "STATUS OPEN"] : this.opgelost === 1 ? ["CONSOLE C-02", "1 BERICHT", "STATUS _"] : ["CONSOLE C-02", "_"], af() ? G : A, .13, true)); }
    if (nr === 3) { const b = scherm(.17, 1.29, 1.43, .6225); this.stelSchermen.push(() => b.tekst([af() ? "POMP OK" : "GEEN DATA"], af() ? G : R, .09)); }
    if (nr === 4) { const b = scherm(.36, 1.25, 1.41, .6325); this.stelSchermen.push(() => b.tekst([af() ? "PATCH VRIJ" : "GATE ROOD"], af() ? G : R, .15));
      for (const s of [-1, 1]) { const m = this.los(new THREE.CircleGeometry(.255, 40), "t_reel", k); m.position.set(s * .31, 1.86, .675); g.add(m); this.spoelen.push(m); } }
    if (nr === 5) { const v = new THREE.Shape([[-.012, -.09], [.012, -.09], [.004, .33], [-.004, .33]].map(([x, y]) => new THREE.Vector2(x, y))); this.naald = this.los(new THREE.ShapeGeometry(v), "rood", k); this.naald.position.set(0, 1.74, .665); const d = this.los(new THREE.CircleGeometry(.035, 24), "bakeliet", k); d.position.set(0, 1.74, .668); g.add(this.naald, d); }
    if (nr === 6) { const b = scherm(.56, 1.52, 2.1, .642); this.stelSchermen.push(() => b.tekst(af() ? ["NOODWEERGAVE ACTIEF", "", "DRUK      46", "POMP-2    OK", "ALARMEN   02"] : [""], A, .1, true));
      this.luik = new THREE.Group(); for (let i = 0; i < 10; i++) { const m = this.los(new THREE.BoxGeometry(1.12, .054, .012), i % 2 ? "groen" : "staal", k); m.position.set(0, -.029 - i * .058, .652); this.luik.add(m); } this.luik.position.y = 2.1; g.add(this.luik); }
    // hangbord met nummer, naam en status, aan beide kanten leesbaar
    const b = new Bord(1.32, .36, 500), achter = new THREE.Mesh(b.mesh.geometry, b.mesh.material), p = PANELEN[nr - 1];
    b.mesh.position.set(0, 3.06, .4925); achter.position.set(0, 3.06, .4075); achter.rotation.y = Math.PI; g.add(b.mesh, achter);
    this.stelSchermen.push(() => { const s = statusVanPaneel(nr, this.opgelost); b.teken(s, (c, w, h) => {
      const [vlak, inkt] = { geblokkeerd: ["#3a382d", "#a59f88"], beschikbaar: ["#ffb640", "#1c1200"], opgelost: ["#2f7a40", "#f1ffe9"] }[s];
      c.fillStyle = "#1a1c14"; c.fillRect(0, 0, w, h); c.fillStyle = vlak; c.fillRect(8, 8, w - 16, h - 16); c.fillStyle = inkt; c.textBaseline = "middle"; c.textAlign = "left";
      c.font = "700 150px 'Barlow Condensed'"; c.fillText(p.code, 28, h / 2 + 6); c.font = "700 72px 'Barlow Condensed'"; c.fillText(p.onderwerp, 190, h * .33, w - 215); c.font = "600 52px 'Barlow Condensed'"; c.fillText(STATUS_TEKST[s], 190, h * .72);
    }); });
  }

  /** Werk schermen en borden bij na een wijziging in voortgang. */
  ververs() { if (this.klaar) this.stelSchermen.forEach((f) => f()); }
  naarStart() { Object.assign(this.plek, START); }

  // ---------- invoer ----------
  private invoer() {
    const { signal } = this.af, el = this.el, vrij = () => this.actief && !this.pauze;
    const TOETS: Record<string, string> = { KeyW: "voor", ArrowUp: "voor", KeyS: "achter", ArrowDown: "achter", KeyA: "links", KeyD: "rechts", ArrowLeft: "draaiL", ArrowRight: "draaiR", ShiftLeft: "snel", ShiftRight: "snel" };
    addEventListener("keydown", (e) => {
      if (!vrij() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "KeyE" && !e.repeat && this.doel) { e.preventDefault(); this.kies(this.doel); }
      const k = TOETS[e.code]; if (!k) return; this.toetsen.add(k); if (e.code.startsWith("Arrow")) e.preventDefault(); if (k !== "snel") this.o.opLoop();
    }, { signal });
    addEventListener("keyup", (e) => { const k = TOETS[e.code]; if (k) this.toetsen.delete(k); }, { signal }); addEventListener("blur", () => this.toetsen.clear(), { signal });
    const kijk = (dx: number, dy: number, f: number) => { this.plek.yaw -= dx * f; this.plek.pitch = Math.max(-1.1, Math.min(1.1, this.plek.pitch - dy * f)); };
    let sleep: { id: number; x: number; y: number; ver: number } | null = null; const vast = () => document.pointerLockElement === el;
    el.addEventListener("pointerdown", (e) => { if (!vrij() || vast() || sleep) return; sleep = { id: e.pointerId, x: e.clientX, y: e.clientY, ver: 0 }; try { el.setPointerCapture(e.pointerId); } catch { /* geen probleem */ } }, { signal });
    el.addEventListener("pointermove", (e) => { if (!vrij()) return; if (vast()) kijk(e.movementX, e.movementY, .0022); else if (sleep?.id === e.pointerId) { const dx = e.clientX - sleep.x, dy = e.clientY - sleep.y; sleep.ver += Math.abs(dx) + Math.abs(dy); sleep.x = e.clientX; sleep.y = e.clientY; kijk(-dx, -dy, e.pointerType === "touch" ? .0058 : .0042); } }, { signal });
    const los = (e: PointerEvent) => { if (sleep?.id !== e.pointerId) return; const klik = sleep.ver < 6 && e.type === "pointerup"; sleep = null; if (!klik || !vrij()) return;
      const r = el.getBoundingClientRect(), raak = this.raak(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2));
      if (raak) raak.af <= BEREIK ? this.kies(raak.nr) : this.o.opVer(raak.nr);
      else if (e.pointerType === "mouse") try { void Promise.resolve(el.requestPointerLock()).catch(() => {}); } catch { /* slepen blijft werken */ } };
    el.addEventListener("pointerup", los, { signal }); el.addEventListener("pointercancel", los, { signal });
    el.addEventListener("click", () => { if (vast() && vrij() && this.doel) this.kies(this.doel); }, { signal });
  }
  private kies(nr: PaneelNr) { this.toetsen.clear(); if (statusVanPaneel(nr, this.opgelost) !== "geblokkeerd" && document.pointerLockElement === this.el) document.exitPointerLock(); this.o.opKies(nr); }

  private raak(p: THREE.Vector2) {
    this.ray.setFromCamera(p, this.cam); let best: { nr: PaneelNr; af: number } | null = null; const q = new THREE.Vector3();
    for (const k of this.kasten) if (this.ray.ray.intersectBox(k.box, q)) { const af = q.distanceTo(this.cam.position); if (!best || af < best.af) best = { nr: k.nr, af }; }
    return best;
  }

  // ---------- beweging ----------
  private bots(x: number, z: number) { const [rx, ry] = KAMER.ruimte; return Math.abs(x) > rx - STRAAL || Math.abs(z) > ry - STRAAL || this.vakken.some((v) => x > v.x0 - STRAAL && x < v.x1 + STRAAL && z > v.z0 - STRAAL && z < v.z1 + STRAAL); }
  private stap(dt: number) {
    const h = (k: string) => (this.toetsen.has(k) ? 1 : 0), p = this.plek; p.yaw += (h("draaiL") - h("draaiR")) * 1.9 * dt;
    let v = h("voor") - h("achter") - this.stick.y, z = h("rechts") - h("links") + this.stick.x; const l = Math.hypot(v, z); if (l < .05) return; if (l > 1) { v /= l; z /= l; }
    const f = (h("snel") ? 4.4 : 2.9) * dt, s = Math.sin(p.yaw), c = Math.cos(p.yaw), dx = (-s * v + c * z) * f, dz = (-c * v - s * z) * f;
    if (!this.bots(p.x + dx, p.z)) p.x += dx; if (!this.bots(p.x, p.z + dz)) p.z += dz; this.loop += f;
  }

  private lus = (ms: number) => {
    this.id = requestAnimationFrame(this.lus); const dt = Math.min(.1, (ms - this.vorige) / 1000); if (this.pauze && dt < .09) return; this.vorige = ms;
    const stil = this.rust.matches; if (!stil) this.t += dt;
    if (this.actief && !this.pauze) { for (let i = 0; i < 4; i++) this.stap(dt / 4); }
    // beeldscherpte aanpassen als de laptop het niet bijhoudt
    if (!this.pauze) { this.traag = this.traag * .95 + dt * .05; if (this.traag > .034 && this.schaal > .5 && this.t > 1.5) { this.schaal *= .8; this.traag = .016; this.maat(); } }
    this.teken(dt, stil);
  };

  private teken(dt: number, stil: boolean) {
    const u = this.u, k = u.kalm.value as number[], t = this.t, p = this.plek; let som = 0;
    k.forEach((v, i) => { const d = i < this.opgelost ? 1 : 0; k[i] = stil ? d : v + Math.sign(d - v) * Math.min(Math.abs(d - v), dt / 2.6); som += k[i]; });
    const alg = u.algemeen.value = som / 6; u.puls.value = stil ? .8 : .62 + .38 * Math.sin(t * 1.5); u.flakker.value = stil ? 1 : .9 + .07 * Math.sin(t * 5.1) + .05 * Math.sin(t * 8.3 + 1);
    u.mist.value.setRGB(.05, .022, .010).lerp(new THREE.Color().setRGB(.035, .045, .032), alg); u.dicht.value = .04 - .032 * alg;
    this.vuren.forEach((v, i) => v.zet(stil ? 4.2 + i : t, 1 - k[i])); this.nevel.zet(stil ? 3 : t, 1 - alg);
    this.luik.scale.y = Math.max(.02, 1 - k[5]); this.spoelen.forEach((m) => { if (k[3] > .9 && !stil) m.rotation.z -= dt * 1.4; });
    const w = this.opgelost >= 5 ? 46 : stil ? 42 : 44 + 2.2 * Math.max(-1, Math.min(1, 2.4 * Math.sin(t * 1.1))); this.naald.rotation.z = -METER.hoek(w) * rad;
    if (this.actief) this.cam.position.set(p.x, OOG + (stil ? 0 : Math.sin(this.loop * 4.2) * .018), p.z), this.cam.rotation.set(p.pitch, p.yaw, 0);
    else { const a = stil ? .1 : Math.sin(t * .12) * .32; this.cam.position.set(1.2, 1.75, 5); this.cam.rotation.set(-.01, a + .28, 0); }
    this.cam.updateMatrixWorld();
    let d: PaneelNr | null = null;
    if (this.actief) { const r = this.raak(new THREE.Vector2(0, 0)); if (r && r.af <= BEREIK) d = r.nr; else { let best = 1.5; const kijk = new THREE.Vector2(-Math.sin(p.yaw), -Math.cos(p.yaw)); for (const q of this.kasten) { const m = q.box.getCenter(new THREE.Vector3()), n = new THREE.Vector2(m.x - p.x, m.z - p.z).normalize(), a = Math.hypot(q.voor.x - p.x, q.voor.z - p.z); if (a < best && n.dot(kijk) > .5) { best = a; d = q.nr; } } } }
    if (d !== this.doel) { this.doel = d; this.o.opDoel(d); }
    this.r.render(this.s, this.cam);
  }
  private maat() { const b = this.el.clientWidth || 1, h = this.el.clientHeight || 1; this.r.setPixelRatio(this.schaal); this.r.setSize(b, h, false); this.cam.aspect = b / h; this.cam.fov = b / h < 1.1 ? 78 : 66; this.cam.updateProjectionMatrix(); }

  stop() { this.weg = true; cancelAnimationFrame(this.id); this.af.abort(); this.ro.disconnect(); this.s.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); this.r.dispose(); }
}
