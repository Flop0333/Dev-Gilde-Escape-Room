/** Eén scherm dat door Rode Ruis wordt aangetast: vanuit de inslag vreten Russische tekens zich naar buiten, tot over de rand van het paneel. */
const B = 1000, H = 472, KOL = 36, RIJ = 16, CB = B / KOL, CH = H / RIJ, RAND = 1 / 1.16;   // het doek steekt aan alle kanten 8% uit
const TEKENS = "ЖДЯФЩЮБГЛПЦЧШЫЭИ01З7#%&{};/<>=ЪЁЙ";
interface Vak { x: number; y: number; begin: number; h: number; g: number; buiten: boolean }

export function maakInfectie(nr: number) {
  let z = 1977 * nr; const w = () => (z = (z * 16807) % 2147483647) / 2147483647; w();
  const el = document.createElement("canvas"); el.width = B; el.height = H; el.className = "gijzel"; el.ariaHidden = "true"; el.dataset.nr = String(nr);
  const golf = Array.from({ length: 5 }, () => [w() * 6.3, 1 + Math.floor(w() * 7), w()]), vakken: Vak[] = [];
  const voeg = (k: number, r: number, g: number) => { const x = (k + .5) * CB, y = (r + .5) * CH, dx = x / B * 2 - 1, dy = (y / H * 2 - 1) * .62, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), tand = golf.reduce((s, [f, n, k2]) => s + Math.sin(a * n + f) * k2, 0) * .07, buiten = Math.abs(dx) > RAND || Math.abs(dy) > RAND * .62; if (buiten && w() > .34) return; vakken.push({ x, y, begin: Math.max(0, .02 + (d + tand) * .3 + w() * .12), h: w(), g, buiten }); };
  for (let r = 0; r < RIJ; r++) for (let k = 0; k < KOL; k++) voeg(k, r, 1); for (let i = 0; i < 13; i++) voeg(3 + Math.floor(w() * (KOL - 6)), 2 + Math.floor(w() * (RIJ - 4)), 1.8 + w() * 1.7);
  const g = el.getContext("2d")!, klein = document.createElement("canvas"); klein.width = B / 10; klein.height = H / 10; const kg = klein.getContext("2d")!; let vorig = -1;
  /** Tekent de aantasting `na` seconden na de inslag. */
  const teken = (na: number) => {
    const slag = Math.floor(na * (na < 1.2 ? 18 : 7)); if (slag === vorig) return; vorig = slag; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, B, H); if (na < 0) return;
    for (const v of vakken) if (v.g === 1 && na > v.begin) { g.fillStyle = v.buiten ? "#12020099" : "#0c0100e0"; g.fillRect(v.x - CB / 2 - .5, v.y - CH / 2 - .5, CB + 1, CH + 1); }
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const v of vakken) {
      const oud = na - v.begin; if (oud < 0) continue; const tempo = oud < .3 ? 16 : v.h > .7 ? 5 : .6, t = TEKENS[Math.floor(v.h * 997 + Math.floor(na * tempo + v.h * 9) * 7) % TEKENS.length], flauw = v.h * 13 % 1;
      g.fillStyle = oud < .07 ? "#fffbe8" : oud < .16 ? "#ffd27a" : oud < .3 ? "#ff8a35" : v.g > 1 ? "#ff4a2c" : `rgba(255,${40 + flauw * 30 | 0},${24 + flauw * 14 | 0},${(.36 + flauw * .5).toFixed(2)})`;
      const px = Math.round(CH * .86 * v.g * (oud < .12 ? 1.35 : 1)); g.font = `500 ${px}px 'IBM Plex Mono', monospace`; g.fillText(t, v.x, v.y);
    }
    // brandrand die voor de aantasting uit loopt, en gloed over het geheel
    g.globalCompositeOperation = "lighter"; const f = na / .44; if (f < 1.15) { const q = g.createRadialGradient(B / 2, H / 2, Math.max(0, f - .3) * B * .56, B / 2, H / 2, (f + .06) * B * .56); q.addColorStop(0, "#0000"); q.addColorStop(.72, `rgba(255,70,16,${(.6 * (1.15 - f)).toFixed(2)})`); q.addColorStop(.92, `rgba(255,190,90,${(.75 * (1.15 - f)).toFixed(2)})`); q.addColorStop(1, "#0000"); g.fillStyle = q; g.fillRect(0, 0, B, H); }
    kg.clearRect(0, 0, B, H); kg.drawImage(el, 0, 0, B / 10, H / 10); g.globalAlpha = .55; g.drawImage(klein, 0, 0, B, H); g.globalAlpha = 1;
  };
  return { el, teken };
}
