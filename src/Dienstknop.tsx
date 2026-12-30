import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

const rustig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
type P = [number, number];
/** Grillige lijn van a naar b: telkens het midden een stukje opzij. */
function boog(a: P, b: P, uitslag: number): P[] {
  let l: P[] = [a, b]; for (let k = 0, u = uitslag; k < 5; k++, u *= .55) l = l.flatMap((p, i) => { const q = l[i + 1]; if (!q) return [p]; const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, s = (Math.random() - .5) * u; return [p, [(p[0] + q[0]) / 2 - dy / d * s, (p[1] + q[1]) / 2 + dx / d * s] as P]; }); return l;
}

/**
 * De knop waarmee de dienst begint: een gietijzeren plaat onder hoogspanning, met achter glas een klein reactorkerntje.
 * Hoe dichter je bij komt, hoe verder de regelstaven omhoog gaan: de kern slaat rood uit en Rode Ruis dringt tegen het glas. Van de twee spoelen slaan bogen over op de plaat.
 */
export function Dienstknop({ knop, weg, druk }: { knop: RefObject<HTMLButtonElement | null>; weg: boolean; druk: () => void }) {
  const doek = useRef<HTMLCanvasElement>(null), [dichtbij, zetDichtbij] = useState(false), wild = useRef(0); wild.current = weg ? 2 : dichtbij ? 1 : 0;
  useEffect(() => {
    const c = doek.current!, g = c.getContext("2d"), muis = { d: 1e4, t: -1e9 }; let uit = 0, id = 0, hertek = 0, vorig = 0, bogen: { l: P[]; b: number }[] = [];
    const volg = (e: PointerEvent) => { const r = knop.current?.getBoundingClientRect(); if (!r) return; muis.d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); muis.t = performance.now(); };
    addEventListener("pointermove", volg);
    const teken = (nu: number) => {
      const dt = Math.min(50, nu - vorig); vorig = nu; const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio);
      // stand van de regelstaven: 0 is in de kern, 1 is eruit; zonder muis ademt de kern langzaam
      const doel = wild.current === 2 ? 1 : Math.max(.16 + .12 * Math.sin(nu / 900), nu - muis.t < 1e5 ? 1 - Math.min(1, muis.d / 260) : 0); uit += (doel - uit) * (1 - Math.exp(-dt / 140)); knop.current?.style.setProperty("--uit", uit.toFixed(3));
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
      <svg className="kern" viewBox="-50 -50 100 100" aria-hidden="true">
        <defs><radialGradient id="kernblauw" cy=".56"><stop offset="0" stopColor="#e6fcff" /><stop offset=".3" stopColor="#5fd0ff" /><stop offset=".68" stopColor="#0f5fd6" /><stop offset="1" stopColor="#03102e" /></radialGradient><radialGradient id="kernrood" cy=".56"><stop offset="0" stopColor="#fff0c8" /><stop offset=".28" stopColor="#ff8a3a" /><stop offset=".66" stopColor="#d61f0b" /><stop offset="1" stopColor="#2a0301" /></radialGradient><linearGradient id="staaf"><stop stopColor="#0d1213" /><stop offset=".35" stopColor="#7d8a8a" /><stop offset="1" stopColor="#111718" /></linearGradient><clipPath id="glas"><circle r="37" /></clipPath></defs>
        <circle r="48" fill="#171c1b" /><circle r="43" fill="none" stroke="#a87a35" strokeWidth="9" /><circle r="38.5" fill="none" stroke="#4a3210" strokeWidth="1.5" />{Array.from({ length: 8 }, (_, i) => <path key={i} d="M40.6 0l1.3-2.4h2.8l1.3 2.4-1.3 2.4h-2.8z" transform={`rotate(${i * 45 + 22})`} fill="#e2bd74" stroke="#3a2508" strokeWidth=".8" />)}
        <g clipPath="url(#glas)"><circle r="38" fill="url(#kernblauw)" /><circle className="kern__rood" r="38" fill="url(#kernrood)" />
          <g className="kern__ruis">{[..."ЖЯФЩЮДБЭ"].map((t, i) => <text key={i} x={[-23, -8, 9, 22, -16, 2, 17, -27][i]} y={[-4, 9, -8, 6, 24, 29, 22, 14][i]} fontSize={[15, 19, 16, 14, 13, 16, 12, 11][i]} style={{ animationDelay: `${-i * .7}s` }}>{t}</text>)}</g>
          <g className="kern__staven">{[-28, -14, 0, 14, 28].map((x, i) => <g key={x} style={{ "--s": 1 - Math.abs(i - 2) * .12 } as CSSProperties}><rect x={x - 4} y="-64" width="8" height="84" rx="2" fill="url(#staaf)" /><rect x={x - 4} y="11" width="8" height="5" fill="#e8ad12" /></g>)}</g>
          <path d="M-29-13A32 32 0 0 1 4-31" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".5" /></g>
      </svg>
      <span className="dienstknop__tekst"><small aria-hidden="true">Осторожно, 10 000 В</small>Neem de<br />dienst over</span>
    </button>
  </>;
}
