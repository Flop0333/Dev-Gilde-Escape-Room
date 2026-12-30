import { useEffect, useRef, useState, type RefObject } from "react";

const rustig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
type P = [number, number];
/** Grillige lijn van a naar b: telkens het midden een stukje opzij. */
function boog(a: P, b: P, uitslag: number): P[] {
  let l: P[] = [a, b]; for (let k = 0, u = uitslag; k < 5; k++, u *= .55) l = l.flatMap((p, i) => { const q = l[i + 1]; if (!q) return [p]; const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, s = (Math.random() - .5) * u; return [p, [(p[0] + q[0]) / 2 - dy / d * s, (p[1] + q[1]) / 2 + dx / d * s] as P]; }); return l;
}

/**
 * De knop waarmee de dienst begint: een gietijzeren plaat onder hoogspanning, met een oog dat je volgt.
 * Rode Ruis kijkt mee. Van de twee spoelen slaan bogen over op de plaat, en feller zodra je in de buurt komt.
 */
export function Dienstknop({ knop, weg, druk }: { knop: RefObject<HTMLButtonElement | null>; weg: boolean; druk: () => void }) {
  const doek = useRef<HTMLCanvasElement>(null), iris = useRef<SVGGElement>(null), [dichtbij, zetDichtbij] = useState(false), wild = useRef(0); wild.current = weg ? 2 : dichtbij ? 1 : 0;
  useEffect(() => {
    const c = doek.current!, g = c.getContext("2d"), muis = { x: 0, y: 0, t: -1e9 }, oog = { x: 0, y: 0 }; let id = 0, hertek = 0, vorig = 0, bogen: { l: P[]; b: number }[] = [];
    const volg = (e: PointerEvent) => { const r = iris.current?.ownerSVGElement?.getBoundingClientRect(); if (!r) return; const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, d = Math.hypot(x, y), f = Math.min(1, d / 160) / (d || 1); muis.x = x * f; muis.y = y * f; muis.t = performance.now(); };
    addEventListener("pointermove", volg);
    const teken = (nu: number) => {
      const dt = Math.min(50, nu - vorig); vorig = nu; const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio);
      // zonder muis dwaalt de blik rond
      const s = Math.floor(nu / 1400), vrij = nu - muis.t > 2600, dx = vrij ? Math.sin(s * 5.3) * .8 : muis.x, dy = vrij ? Math.cos(s * 3.1) * .45 : muis.y, k = 1 - Math.exp(-dt / 60);
      oog.x += (dx - oog.x) * k; oog.y += (dy - oog.y) * k; iris.current?.setAttribute("transform", `translate(${(oog.x * 13).toFixed(2)} ${(oog.y * 11).toFixed(2)})`);
      if (g && nu > hertek && w) {
        hertek = nu + 95; if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
        const b = knop.current, x0 = b ? b.offsetLeft : w * .2, x1 = b ? x0 + b.offsetWidth : w * .8, y0 = b ? b.offsetTop : 20, y1 = b ? y0 + b.offsetHeight : h - 20, n = [2, 3, 5][wild.current], bol = 27;
        bogen = [0, 1].flatMap((z) => Array.from({ length: n }, (_, i) => { const van: P = [z ? w - bol : bol, h * .29], boven = Math.random(), naar: P = i % 2 ? [x0 + (z ? .55 + boven * .45 : boven * .45) * (x1 - x0), Math.random() < .5 ? y0 : y1] : [z ? x1 : x0, y0 + 14 + boven * (y1 - y0 - 28)]; return { l: boog(van, naar, 34), b: i ? .6 : 1 }; }));
        if (wild.current) bogen.push({ l: boog([bol, h * .29], [w - bol, h * .29], 46), b: .7 });
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.lineJoin = "round"; g.globalCompositeOperation = "lighter";
        for (const q of bogen) for (const [d, kl] of [[11, "#1c5dff30"], [4.5, "#5aa6ff80"], [1.6, "#f0f9ff"]] as const) { g.lineWidth = d * q.b; g.strokeStyle = kl; g.beginPath(); q.l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
        for (const x of [bol, w - bol]) { const v = g.createRadialGradient(x, h * .29, 0, x, h * .29, 34); v.addColorStop(0, "#cfe8ffc0"); v.addColorStop(.3, "#4f9bff66"); v.addColorStop(1, "#0000"); g.fillStyle = v; g.fillRect(x - 34, h * .29 - 34, 68, 68); }
      }
      if (!rustig()) id = requestAnimationFrame(teken);
    };
    id = requestAnimationFrame(teken); return () => { cancelAnimationFrame(id); removeEventListener("pointermove", volg); };
  }, [knop]);
  return <>
    <i className="spoelpaal" aria-hidden="true" /><i className="spoelpaal" aria-hidden="true" />
    <canvas ref={doek} className="schokken" data-weg={weg} aria-hidden="true" />
    <button ref={knop} className="dienstknop" disabled={weg} onClick={druk} onPointerEnter={() => zetDichtbij(true)} onPointerLeave={() => zetDichtbij(false)}>
      <svg className="oog" viewBox="-50 -50 100 100" aria-hidden="true">
        <defs><radialGradient id="oogbol"><stop offset="0" stopColor="#fff3d6" /><stop offset=".62" stopColor="#e9c795" /><stop offset="1" stopColor="#6b2f16" /></radialGradient><radialGradient id="iris"><stop offset=".25" stopColor="#ffb42e" /><stop offset=".6" stopColor="#f0341a" /><stop offset="1" stopColor="#5c0903" /></radialGradient><linearGradient id="lid" x2="0" y2="1"><stop stopColor="#8b9691" /><stop offset="1" stopColor="#3c4642" /></linearGradient><clipPath id="kas"><circle r="40" /></clipPath></defs>
        <circle r="48" fill="#171c1b" /><circle r="44" fill="none" stroke="#b9873a" strokeWidth="5" />{Array.from({ length: 8 }, (_, i) => <circle key={i} r="2.2" cx="44" transform={`rotate(${i * 45 + 22})`} fill="#3a2508" />)}
        <g clipPath="url(#kas)"><circle r="40" fill="url(#oogbol)" />{[-160, -128, -52, -18, 24, 62, 118, 152].map((a) => <path key={a} d="M40 0C33 3 31-3 24 1l-4 4M31-1l-5-5" transform={`rotate(${a})`} fill="none" stroke="#c2301b" strokeWidth="1.3" />)}
          <g ref={iris}><circle r="21" fill="url(#iris)" />{Array.from({ length: 18 }, (_, i) => <path key={i} d="M10 0H19.5" transform={`rotate(${i * 20})`} stroke="#5c0903" strokeWidth="1.1" />)}<ellipse className="oog__pupil" rx="6.5" ry="13" fill="#0a0302" /></g>
          <ellipse cx="-13" cy="-18" rx="11" ry="6" fill="#fff" opacity=".6" transform="rotate(-28 -13 -18)" /><rect className="oog__lid" x="-42" y="-84" width="84" height="44" fill="url(#lid)" /><rect className="oog__lid oog__lid--onder" x="-42" y="40" width="84" height="44" fill="url(#lid)" /></g>
      </svg>
      <span className="dienstknop__tekst"><small aria-hidden="true">Осторожно, 10 000 В</small>Neem de<br />dienst over</span>
    </button>
  </>;
}
