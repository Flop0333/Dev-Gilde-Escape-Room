import * as THREE from "three";
import { CSS3DObject, CSS3DRenderer } from "three/addons/renderers/CSS3DRenderer.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { PANELEN, STATUS_TEKST, statusVanPaneel, type PaneelNr } from "../spel/panelen";
import { Bediening, PB, PLAAT_PX, PMID, PY, PZ0, PZ1 } from "./bediening";
import { KAMER, laadKamer } from "./laad";
import { camera, gewichten, GROET, inslag, INTRO, isRaak, kleur, lampen, maakKomeet, vlakLicht } from "./intro";
import { gedeeld, maakMateriaal } from "./materiaal";
import { maakReactor } from "./reactor";
import { FEEST, maakEffecten, maakFeest, meng, SFEREN, VLOERVUUR } from "./sfeer";
import { maakNevel, maakVuur } from "./vuur";

const OOG = 1.68, rad = Math.PI / 180, [STRAAL] = KAMER.ruimte;
/** Kijkrichting naar een paneel, vanuit het midden van de kamer. */
const richting = (nr: PaneelNr) => { const p = KAMER.panelen[nr]; return Math.atan2(-p.x, p.y); };
const hoek = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const START = { x: 0, z: 0, yaw: richting(1), pitch: 0 };
export type Kant = "links" | "rechts" | null;

export interface ZaalOpties { opDoel: (nr: PaneelNr | null) => void; opKies: (nr: PaneelNr) => void; opKant: (k: Kant) => void; opLoop: () => void; /** Uitgezoomd en uitgedraaid: de speler mag weer. */ opRust: () => void }

/** De ronde controlekamer. De bedieningsvlakken zijn gewone webpagina-elementen die met de 3D-consoles meebewegen. React stuurt `opgelost`, `actief`, `pauze` en `zoom`. */
export class Zaal {
  opgelost = 0; actief = false; pauze = false; zoom: PaneelNr | null = null; bezet = false;
  readonly plek = { ...START };
  private r: THREE.WebGLRenderer; private css: CSS3DRenderer; private s = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(68, 1, .05, 20);
  private u!: ReturnType<typeof gedeeld>; private vuren: ReturnType<typeof maakVuur>[] = []; private nevel = maakNevel();
  private kasten: { nr: PaneelNr; box: THREE.Box3; g: THREE.Group; pijlen: THREE.Mesh[]; vloer: THREE.Mesh[]; b: Bediening }[] = [];
  private toetsen = new Set<string>(); readonly stick = { x: 0, y: 0 }; private doel: PaneelNr | null = null; private kant: Kant = null; private draai: number | null = null;
  private id = 0; private vorige = 0; private t = 0; private loop = 0; private klaar = false; private weg = false; private dicht = 0; private zoomNr: PaneelNr = 1;
  private rust = matchMedia("(prefers-reduced-motion: reduce)"); private af = new AbortController(); private ro: ResizeObserver;
  private reactor!: ReturnType<typeof maakReactor>; private hemel = new THREE.HemisphereLight(0xffffff, 0x556058, 1); private lampen = new THREE.SpotLight(0xfff2dc, 30, 7, .62, .55, 1.6); private lampNr = 0; private wakker = 0; private ver = 1.7; private scherpte = Math.min(devicePixelRatio, 1.5); private tel = 0; private meting = 0;
  private gewicht = SFEREN.map(() => 0); private sfeer = -1; private sinds = 9; private fx!: ReturnType<typeof maakEffecten>; private feestje!: ReturnType<typeof maakFeest>; private komeet!: ReturnType<typeof maakKomeet>; private introT = 99; private letters: HTMLElement[] = []; private feestNr: PaneelNr | null = null; private feestT = 9; private rustig = 0;
  private borden: (() => void)[] = []; private bordlicht: THREE.MeshBasicMaterial[] = []; private ray = new THREE.Raycaster();

  constructor(private el: HTMLCanvasElement, laag: HTMLElement, private houders: Record<PaneelNr, HTMLElement>, private hosts: Record<PaneelNr, HTMLElement>, private o: ZaalOpties) {
    this.r = new THREE.WebGLRenderer({ canvas: el, antialias: true }); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.15; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false; this.css = new CSS3DRenderer({ element: laag });
    this.s.background = new THREE.Color(0x050403); this.cam.rotation.order = "YXZ";
    this.ro = new ResizeObserver(() => this.maat()); this.ro.observe(el); this.maat(); this.invoer();
  }

  async laad() {
    const [{ delen, kaarten, lichtkaart }] = await Promise.all([laadKamer(), document.fonts.load("700 20px 'Barlow Condensed'")]);
    if (this.weg) return;
    const P = PANELEN.map((p) => KAMER.panelen[p.nr]), l = Math.hypot(P[0].x, P[0].y), voor = P.map((p) => new THREE.Vector2(p.x, -p.y).multiplyScalar((l - .9) / l));
    this.u = gedeeld(lichtkaart, KAMER.licht, voor); this.reactor = maakReactor(this.s); this.fx = maakEffecten(this.s, this.u.ruis.value); this.feestje = maakFeest(this.s); this.komeet = maakKomeet(this.s, this.u.tekens.value);
    VLOERVUUR.forEach((p, i) => { const v = maakVuur(p, i, 1.25); this.vuren.push(v); this.s.add(v.g); });
    // echte lampen, alleen voor de fysieke onderdelen op de consoles
    const pm = new THREE.PMREMGenerator(this.r); this.s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose(); this.s.environmentIntensity = .38;
    this.lampen.castShadow = true; this.lampen.shadow.mapSize.set(2048, 1024); this.lampen.shadow.bias = -.0006; this.lampen.shadow.normalBias = .004; this.lampen.shadow.radius = 2; this.s.add(this.hemel, this.lampen, this.lampen.target);
    for (const d of delen) { const m = new THREE.Mesh(d.g, maakMateriaal(d.mat, d.klein, this.u, kaarten)); m.matrixAutoUpdate = false; this.s.add(m); }
    PANELEN.forEach(({ nr }, i) => {
      const [x, y, z] = KAMER.vuur[nr], v = maakVuur(new THREE.Vector3(x, z, -y), i); this.vuren.push(v); this.s.add(v.g);
      const g = new THREE.Group(); g.position.set(P[i].x, 0, -P[i].y); g.rotation.y = P[i].rot * rad; this.s.add(g); g.updateMatrixWorld();
      // wegwijzers: twee wenkende pijlen naast het bord en drie pijlen op de vloer
      const punt = (b: number, h: number) => new THREE.Shape([[0, -h / 2], [b / 2, h / 6], [b / 5, h / 6], [b / 5, h / 2], [-b / 5, h / 2], [-b / 5, h / 6], [-b / 2, h / 6]].map(([a, c]) => new THREE.Vector2(a, c)));
      const amber = () => new THREE.MeshBasicMaterial({ color: 0xffb02e, toneMapped: false, side: THREE.DoubleSide, transparent: true });
      const pijlen = [-1, 1].map((k) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(punt(.3, .32)), amber()); m.rotation.z = k < 0 ? Math.PI / 2 : -Math.PI / 2; m.position.set(k * 1.02, 2.88, .5); g.add(m); return m; });
      const vloer = [0, 1, 2].map((k) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(punt(.42, .3)), amber()); m.rotation.x = Math.PI / 2; m.rotation.z = 0; m.scale.y = 1; m.position.set(0, .012, 2.95 - k * .4); g.add(m); return m; });
      this.inrichten(nr, g); const b = new Bediening(g, this.houders[nr], this.hosts[nr], nr);
      this.kasten.push({ nr, g, pijlen, vloer, b, box: new THREE.Box3(new THREE.Vector3(-1.3, 0, 0), new THREE.Vector3(1.3, 3.12, 1.34)) });
    });
    this.s.add(this.nevel.g); this.klaar = true; this.u.kalm.value = PANELEN.map((p) => (p.nr <= this.opgelost ? 1 : 0)); this.ververs();
    this.id = requestAnimationFrame(this.lus);
  }

  /** Bedieningsvlak en verlicht bord op een console. */
  private inrichten(nr: PaneelNr, g: THREE.Group) {
    const houder = this.houders[nr]; houder.style.width = `${PLAAT_PX[0]}px`; houder.style.height = `${PLAAT_PX[1]}px`;
    const v = new CSS3DObject(houder); houder.style.pointerEvents = "none"; v.position.set(0, PMID, PY); v.scale.setScalar(PB / PLAAT_PX[0]); g.add(v);
    const c = document.createElement("canvas"), p = PANELEN[nr - 1], k = c.getContext("2d")!; c.width = 740; c.height = 220;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.48, .44), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(0, 2.88, .464); g.add(m); this.bordlicht.push(m.material);
    this.borden.push(() => {
      const s = statusVanPaneel(nr, this.opgelost), [vlak, inkt] = { geblokkeerd: ["#39423d", "#c3ccc4"], beschikbaar: ["#ffb02e", "#17201c"], opgelost: ["#2f8f5b", "#ffffff"] }[s];
      k.fillStyle = vlak; k.fillRect(0, 0, 740, 220); k.fillStyle = inkt; k.textBaseline = "alphabetic"; k.font = "700 200px 'Barlow Condensed'"; k.fillText(p.code, 26, 178); k.font = "700 92px 'Barlow Condensed'"; k.fillText(p.onderwerp, 224, 106, 490); k.font = "700 62px 'Barlow Condensed'"; k.fillText(STATUS_TEKST[s], 226, 180, 490); t.needsUpdate = true;
    });
  }

  ververs() { if (!this.klaar) return; this.borden.forEach((f) => f()); for (const q of this.kasten) q.b.status = this.zoom === this.opgelost && q.nr === this.opgelost + 1 ? "geblokkeerd" : statusVanPaneel(q.nr, this.opgelost);   /* het volgende luik gaat pas open als je kijkt */ this.wakker = 1; }
  /** Speelt de succesanimatie op een console. */
  feest(nr: PaneelNr) { if (!this.klaar) return; this.feestNr = nr; this.feestT = 0; const k = this.kasten[nr - 1], v = k.b.hendelPlek(); k.g.localToWorld(v); this.feestje.p.position.copy(v); this.feestje.p.rotation.y = k.g.rotation.y; this.toetsen.clear(); }
  /** Speelt de binnenkomst, zodra de kamer geladen is. Daarna meldt `opRust` dat de speler aan de beurt is. */
  intro() {
    this.introT = 0; this.toetsen.clear(); this.letters.forEach((e) => e.remove());
    this.letters = PANELEN.map(({ nr }, i) => { const e = document.createElement("b"); e.className = "gijzel"; e.ariaHidden = "true"; e.textContent = GROET[i]; this.houders[nr].append(e); return e; });
  }
  /** Breekt de binnenkomst af; de lampen komen dan rustig op. */
  stopIntro() { if (this.introT >= INTRO.eind) return; this.introT = 99; this.letters.forEach((e) => e.remove()); this.letters = []; this.kasten.forEach((q) => q.b.rammel(9)); this.naarStart(); }
  naarStart() { Object.assign(this.plek, START); }
  /** Draait de speler rustig naar een paneel. */
  draaiNaar(nr: PaneelNr) { const p = this.plek, q = KAMER.panelen[nr]; this.draai = Math.atan2(-(q.x - p.x), -(-q.y - p.z)); this.o.opLoop(); }

  // ---------- invoer ----------
  private invoer() {
    addEventListener("pointermove", () => { if (this.zoom) this.wakker = .4; }, { signal: this.af.signal }); addEventListener("pointerdown", () => { this.wakker = .5; }, { signal: this.af.signal });
    const { signal } = this.af, el = this.el, vrij = () => this.actief && !this.pauze && !this.zoom && !this.bezet;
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
    const f = 2.5 * dt, s = Math.sin(p.yaw), c = Math.cos(p.yaw); p.x += (-s * v + c * z) * f; p.z += (-c * v - s * z) * f; this.loop += f;
    const r = Math.hypot(p.x, p.z); if (r > STRAAL) { p.x *= STRAAL / r; p.z *= STRAAL / r; }   // langs de lessenaars glijden
  }

  private lus = (ms: number) => {
    this.id = requestAnimationFrame(this.lus); const echt = (ms - this.vorige) / 1000, dt = Math.min(.1, echt), traag = this.pauze || (this.zoom && this.dicht >= 1 && this.wakker <= 0); if (dt < (traag ? .09 : .015)) return; this.vorige = ms;
    // trage videokaart: stapsgewijs in een lagere resolutie tekenen
    if (!traag && ++this.tel >= 24) { const g = (ms - this.meting) / this.tel; this.tel = 0; this.meting = ms; if (g > 34 && g < 1500 && this.scherpte > .5) { this.scherpte = Math.max(.5, this.scherpte * .75); this.r.setPixelRatio(this.scherpte); this.r.setSize(this.el.clientWidth || 1, this.el.clientHeight || 1, false); } } else if (traag) { this.tel = 0; this.meting = ms; }
    const stil = this.rust.matches; if (!stil) this.t += dt;
    if (this.actief && !this.pauze && !this.zoom) this.stap(dt);
    // de binnenkomst volgt de echte klok, zodat hij ook op een trage computer niet langer duurt
    if (this.introT < INTRO.eind) { this.introT = stil ? 99 : this.introT + Math.min(.4, echt); if (this.introT >= INTRO.eind) { this.naarStart(); this.letters.forEach((e) => e.remove()); this.letters = []; } }
    this.teken(dt, stil);
  };

  private teken(dt: number, stil: boolean) {
    const u = this.u, k = u.kalm.value as number[], t = this.t, p = this.plek, it = this.introT, film = it < INTRO.eind;
    // succesanimatie; op paneel 06 kijkt de camera eerst de hele kamer rond terwijl alle consoles weer aanspringen
    this.feestT += dt; const ft = this.feestT, zes = this.feestNr === 6 && !stil, begin = FEEST.leeft + 1.15, ronde = zes && ft > begin && ft < begin + 3.15, zicht = ronde ? null : this.zoom, rf = Math.max(0, Math.min(1, (ft - begin - .35) / 2.6)), draaid = rf * rf * (3 - 2 * rf) * Math.PI * 2;
    const DR = Math.sign(hoek(richting(1) - richting(6))); if (ronde) { p.yaw = richting(6) + DR * draaid; p.pitch = 0; }
    k.forEach((v, i) => { const d = i < this.opgelost ? 1 : 0; k[i] = stil ? d : v + Math.sign(d - v) * Math.min(Math.abs(d - v), dt / 1.6); });
    // sfeer: blijft staan zolang je op een paneel kijkt en verandert zodra je uitzoomt
    const wil = this.zoom && this.sfeer >= 0 && (this.opgelost < 6 || (zes && ft < begin)) ? this.sfeer : this.actief ? this.opgelost : 0; this.sinds += dt; if (wil !== this.sfeer) { if (this.sfeer < 0 || stil) this.gewicht = SFEREN.map((_, i) => (i === wil ? 1 : 0)); this.sfeer = wil; this.sinds = 0; }
    const uitval = wil === 1 && !stil, stap = uitval && this.sinds < .75 ? 0 : dt / (uitval ? .18 : ronde ? 2.6 : 1.5); let rest = 1; this.gewicht = this.gewicht.map((w, i) => (i === wil ? w : Math.max(0, w - stap))); this.gewicht.forEach((w, i) => { if (i !== wil) rest -= w; }); this.gewicht[wil] = Math.max(0, rest);
    if (film) { this.gewicht = gewichten(it); this.sfeer = 0; this.sinds = 9; }
    const m = meng(this.gewicht); if (film) kleur(m, it); const dip = uitval && this.sinds < .75 && ((this.sinds > .2 && this.sinds < .32) || this.sinds > .6) ? .15 : 1;   // de lampen haperen even voordat de stroom wegvalt
    this.fx.zet(stil ? 3 : t, dt, stil, m, p.yaw);
    u.tlK.value.set(...m.tl).multiplyScalar(dip); u.amb.value.set(...m.amb); u.alarmK.value = m.alarm; u.vuurK.value = m.vuur; u.stroom.value = m.stroom * dip; u.ziek.value = m.ziek; u.bundel.value = m.bundel; u.water.value = m.water; u.code.value = m.code; this.komeet.zet(it);
    if (film && it > .55 && it < INTRO.donker) { u.flitsPlek.value.copy(this.komeet.kop); u.flitsKleur.value.set(1.9, .16, .07); u.flits.value = .8; } else { u.flitsPlek.value.copy(this.fx.flits.plek); u.flitsKleur.value.set(.40, .75, 1.7); u.flits.value = this.fx.flits.kracht; }
    u.puls.value = stil ? .8 : .66 + .34 * Math.sin(t * 3.4); u.flakker.value = stil ? 1 : .9 + .07 * Math.sin(t * 5.1) + .05 * Math.sin(t * 8.3 + 1);
    u.mist.value.setRGB(...m.mist); u.dicht.value = m.dicht; u.tijd.value = stil ? 3 : t; this.reactor.zet(t, m.onrust, m.kern, m.bundel, stil); u.reactor.value.setRGB(...m.kern).multiplyScalar(1.4 * (stil ? 1 : 1 + m.onrust * .16 * Math.sin(t * 7.3)));
    this.vuren.forEach((v, i) => v.zet(stil ? 4.2 + i : t, Math.min(1, m.vuur))); this.nevel.zet(stil ? 3 : t, m.nevel, m.nevelKleur);

    // wegwijzers bij het paneel dat aan de beurt is
    const nu = this.actief && !film && this.opgelost < 6 ? this.opgelost + 1 : 0;
    for (const q of this.kasten) { const aan = q.nr === nu; q.pijlen.forEach((m, i) => { m.visible = aan && !this.zoom; m.position.x = (i ? 1 : -1) * (1.02 + (stil ? 0 : Math.sin(t * 4) * .06)); });
      q.vloer.forEach((m, i) => { m.visible = aan; (m.material as THREE.MeshBasicMaterial).opacity = stil ? .8 : .25 + .75 * Math.max(0, Math.sin(t * 3.2 - i * .9)); });
      if (aan) { const a = q.g.localToWorld(new THREE.Vector3(0, 0, 1)); u.spot.value.copy(a); } }
    u.spotAan.value = nu && !this.zoom ? (stil ? .8 : .72 + .22 * Math.sin(t * 2)) : 0;

    // camera: rondkijken of ingezoomd op een console
    const vorig = this.dicht; if (this.zoom) { this.zoomNr = this.zoom; } this.dicht = Math.max(0, Math.min(1, stil ? (zicht ? 1 : 0) : this.dicht + (zicht ? dt : -dt) / .7));
    if (this.actief) this.cam.position.set(p.x, OOG + (stil ? 0 : Math.sin(this.loop * 5) * .015), p.z), this.cam.rotation.set(p.pitch, p.yaw, 0);
    else { this.cam.position.set(.4, 1.66, 1.9); this.cam.rotation.set(0, (stil ? 0 : Math.sin(t * .12) * .4) - .12, 0); }
    const e = this.dicht * this.dicht * (3 - 2 * this.dicht), wijd = this.cam.aspect < 1.1 ? 78 : 64; this.cam.fov = wijd + (40 - wijd) * e;
    if (e > 0) {   // recht voor het bedieningsvlak, zo dichtbij dat het net past
      const g = this.kasten[this.zoomNr - 1].g, ver = this.ver;
      this.cam.position.lerp(g.localToWorld(new THREE.Vector3(0, PMID, PY + ver)), e); this.cam.rotation.set(p.pitch * (1 - e), p.yaw + hoek(g.rotation.y - p.yaw) * e, 0);
    }
    if (film) { const c = camera(it); this.cam.position.set(c.x, c.y, c.z); this.cam.rotation.set(c.pitch, c.yaw, c.rol); this.cam.fov = wijd + c.fov; }
    this.cam.updateProjectionMatrix();
    // werklamp met schaduw op de console waar je mee bezig bent
    const raakNr = film && it < INTRO.licht ? Math.max(1, Math.min(6, Math.floor((it - inslag(0)) / INTRO.stap) + 1)) as PaneelNr : null, bij = raakNr ?? zicht ?? (this.dicht > 0 ? this.zoomNr : nu || this.doel || 1); let beweegt = vorig !== this.dicht;
    if (bij !== this.lampNr) { this.lampNr = bij; const g = this.kasten[bij - 1].g; this.lampen.position.copy(g.localToWorld(new THREE.Vector3(-.75, 3.25, 2.5))); this.lampen.target.position.copy(g.localToWorld(new THREE.Vector3(.1, PMID - .1, PY))); this.lampen.target.updateMatrixWorld(); beweegt = true; }
    for (const q of this.kasten) if (q.b.zet(dt, stil, this.zoom === q.nr, this.ver) && q.nr === bij) beweegt = true;
    this.wakker = beweegt ? .4 : this.wakker - dt; if (beweegt) this.r.shadowMap.needsUpdate = true;
    // ingezoomd blijft het paneel in elke sfeer goed leesbaar
    this.hemel.color.setRGB(...m.hemel).lerp(new THREE.Color(.92, 1, .95), e * .6); this.hemel.intensity = m.hemelKracht + (Math.max(.55, m.hemelKracht) - m.hemelKracht) * e + this.fx.flits.kracht * .5; this.s.environmentIntensity = m.weerschijn + (Math.max(.3, m.weerschijn) - m.weerschijn) * e; this.lampen.color.setRGB(...m.werkKleur).lerp(new THREE.Color(1, .95, .86), e * .6); this.lampen.intensity = m.werk + (17 - m.werk) * e;
    for (const q of this.kasten) { const f = q.nr === Math.min(6, this.sfeer + 1) || q.nr === this.zoom ? 1 : q.nr === this.zoomNr ? m.schim + (1 - m.schim) * e : zes && ft < begin + 3.2 ? (q.nr === 6 ? 1 : Math.max(.12, Math.min(1, (draaid - Math.abs(hoek(richting(q.nr) - richting(6)) * DR < 0 ? hoek(richting(q.nr) - richting(6)) * DR + Math.PI * 2 : hoek(richting(q.nr) - richting(6)) * DR) + .35) * 5))) : m.schim; this.bordlicht[q.nr - 1].color.setScalar(f); const o = f.toFixed(2), st = this.houders[q.nr].style; if (st.opacity !== o) st.opacity = o; }
    if (film) { const s = lampen(it), aan = raakNr && isRaak(it, raakNr - 1); if (it < INTRO.licht) { this.lampen.color.setRGB(1, .22, .14); this.lampen.intensity = aan ? 12 + 26 * Math.exp(-(it - inslag(raakNr! - 1)) * 7) : 0; } else this.lampen.intensity *= s;
      PANELEN.forEach(({ nr }, i) => { const f = vlakLicht(it, i), r = isRaak(it, i); this.houders[nr].style.opacity = f.toFixed(2); this.letters[i]?.toggleAttribute("data-raak", r); this.bordlicht[i].color.setRGB(r ? f * 1.5 : f, r ? f * .55 : f, r ? f * .45 : f); this.kasten[i].b.rammel(r ? it - inslag(i) : 9); }); }
    // succesanimatie: golf door de knoppen, groen licht en vonken
    const duur = FEEST.eind + (this.feestNr === 6 ? FEEST.rondje : 0), klap = FEEST.klap + (this.feestNr === 6 ? FEEST.rondje : 0), fk = this.feestNr && ft < duur && !stil ? this.kasten[this.feestNr - 1] : null, L = this.feestje.licht, na = ft - FEEST.vonk; this.feestje.zet(fk ? na : 9);
    if (fk) {
      if (ft < FEEST.vonk) { L.color.setRGB(1, .06, .02); L.intensity = 4 * Math.min(1, ft * 5) * (.75 + .25 * Math.sin(ft * 14)); L.position.copy(fk.g.localToWorld(new THREE.Vector3(0, PMID, PY + .7))); }
      else if (ft < FEEST.leeft + .25) { L.color.setRGB(.75, .88, 1); L.intensity = 9 * Math.exp(-na * 6); L.position.copy(this.feestje.p.position); }
      else { L.color.setRGB(1, .82, .5); L.intensity = 2.6 * Math.max(0, 1 - (ft - FEEST.leeft) / 2); L.position.copy(fk.g.localToWorld(new THREE.Vector3(Math.sin(ft * 3) * .8, PMID + .1, PY + .55))); }
      fk.b.golf(ft - FEEST.leeft, ft - FEEST.leeft); if (ft > klap && ft < klap + .6) { const q = ft - klap, a = .022 * Math.exp(-q * 8); this.cam.position.y += Math.sin(q * 62) * a; this.cam.rotation.z = Math.sin(q * 48) * a * .35; }
      beweegt = true; this.wakker = .4; this.r.shadowMap.needsUpdate = true;
    } else { L.intensity = 0; if (this.feestNr) { this.kasten[this.feestNr - 1].b.golf(9); this.feestNr = null; } }
    this.feestje.stoom.forEach((q, i) => { const st = ft - FEEST.leeft - i * .14; q.visible = !!fk && this.feestNr === 5 && st > 0 && st < 2; if (q.visible && fk) { q.position.copy(fk.g.localToWorld(new THREE.Vector3([-.18, .35, .98][i], PMID - .22, PY + .22))); q.material.uniforms.t.value = t * 3.2; q.material.uniforms.k.value = Math.sin(st / 2 * Math.PI) * 1.8; } });
    if (this.bezet && !film && !this.zoom && this.dicht <= 0 && this.draai === null) { if (++this.rustig === 6) this.o.opRust(); } else this.rustig = 0;
    this.cam.updateMatrixWorld();
    let d: PaneelNr | null = null, kant: Kant = null;
    if (this.actief && !film && !this.zoom) { d = this.raak(new THREE.Vector2(0, 0)); if (nu) { const q = KAMER.panelen[nu], h = hoek(Math.atan2(-(q.x - p.x), q.y + p.z) - p.yaw), rand = Math.atan(Math.tan(this.cam.fov * rad / 2) * this.cam.aspect) - .12; if (Math.abs(h) > rand) kant = h > 0 ? "links" : "rechts"; } }
    if (d !== this.doel) { this.doel = d; this.o.opDoel(d); } if (kant !== this.kant) { this.kant = kant; this.o.opKant(kant); }
    this.r.render(this.s, this.cam); this.css.render(this.s, this.cam);
  }
  private maat() { const b = this.el.clientWidth || 1, h = this.el.clientHeight || 1; this.r.setPixelRatio(this.scherpte); this.r.setSize(b, h, false); this.css.setSize(b, h); this.cam.aspect = b / h;
    const f = Math.tan(20 * rad) * 2; this.ver = Math.max((PZ1 - PZ0) * 1.05 / f, PB * 1.03 / (f * this.cam.aspect)); this.wakker = 1; for (const q of this.kasten) q.b.hermeet();
    if (this.klaar) { this.cam.updateProjectionMatrix(); this.r.render(this.s, this.cam); this.css.render(this.s, this.cam); } }   // een nieuwe maat wist het beeld, dus meteen opnieuw tekenen

  stop() { this.weg = true; this.letters.forEach((e) => e.remove()); cancelAnimationFrame(this.id); this.af.abort(); this.ro.disconnect(); for (const q of this.kasten) q.b.stop(); this.s.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); this.r.dispose(); }
}
