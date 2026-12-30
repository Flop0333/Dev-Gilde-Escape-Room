import * as THREE from "three";
import pak from "../assets/hal/kamer.pak?url";
import licht from "../assets/hal/licht.webp";
import data from "../assets/hal/kamer.json";

const beelden = import.meta.glob<string>("../assets/hal/*.webp", { eager: true, import: "default", query: "?url" });
type Plek = { x: number; y: number; rot: number };
interface Deel { mat: string; klein: boolean; n: number; i: number; pos: number; nor: number; uv0: number | null; uv1: number | null; licht: number | null; idx: number; idx32: boolean }
export const KAMER = data as unknown as { schaal: number; licht: number[]; delen: Deel[]; panelen: Record<string, Plek>; vuur: Record<string, number[]>; zwaai: number[][]; ruimte: number[] };

async function bytes(url: string): Promise<ArrayBuffer> {
  // In een los HTML-bestand is de geometrie een data-adres; fetch daarop kan geblokkeerd zijn.
  const ruw = url.startsWith("data:") ? Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0)) : new Uint8Array(await (await fetch(url)).arrayBuffer());
  if (ruw[0] !== 0x1f || ruw[1] !== 0x8b) return ruw.buffer as ArrayBuffer;   // webserver heeft al uitgepakt
  return new Response(new Blob([ruw]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
function textuur(url: string, kleur = true): Promise<THREE.Texture> {
  return new Promise((ok, fout) => { const i = new Image(); i.onload = () => { const t = new THREE.Texture(i); if (kleur) { t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; } else { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } t.needsUpdate = true; ok(t); }; i.onerror = () => fout(new Error("Beeld laadt niet")); i.src = url; });
}

export async function laadKamer() {
  const namen = Object.entries(beelden).filter(([p]) => !p.endsWith("/licht.webp"));
  const [buf, lichtkaart, ...t] = await Promise.all([bytes(pak), textuur(licht, false), ...namen.map(([, u]) => textuur(u))]);
  const kaarten = Object.fromEntries(namen.map(([p], i) => [p.split("/").pop()!.replace(".webp", ""), t[i]]));
  const delen = KAMER.delen.map((d) => {
    const g = new THREE.BufferGeometry(), bron = new Int16Array(buf, d.pos, d.n * 4), pos = new Float32Array(d.n * 3), nb = new Int8Array(buf, d.nor, d.n * 4), nor = new Float32Array(d.n * 3);
    // Blender heeft z omhoog, three.js heeft y omhoog.
    for (let i = 0; i < d.n; i++) { pos[i * 3] = bron[i * 4] / KAMER.schaal; pos[i * 3 + 1] = bron[i * 4 + 2] / KAMER.schaal; pos[i * 3 + 2] = -bron[i * 4 + 1] / KAMER.schaal; nor[i * 3] = nb[i * 4] / 127; nor[i * 3 + 1] = nb[i * 4 + 2] / 127; nor[i * 3 + 2] = -nb[i * 4 + 1] / 127; }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    if (d.uv0 !== null) g.setAttribute("uv", new THREE.BufferAttribute(new Uint16Array(buf, d.uv0, d.n * 2), 2, true));
    if (d.uv1 !== null) g.setAttribute("uv1", new THREE.BufferAttribute(new Uint16Array(buf, d.uv1, d.n * 2), 2, true));
    if (d.licht !== null) g.setAttribute("licht", new THREE.BufferAttribute(new Uint8Array(buf, d.licht, d.n * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(d.idx32 ? new Uint32Array(buf, d.idx, d.i) : new Uint16Array(buf, d.idx, d.i), 1));
    return { mat: d.mat, klein: d.klein, g };
  });
  return { delen, kaarten, lichtkaart };
}
