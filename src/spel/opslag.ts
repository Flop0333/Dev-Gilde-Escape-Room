import type { Sessie } from "./sessie";

/**
 * Elke ploeg krijgt een willekeurige sessiecode. Voortgang staat per code in localStorage;
 * het tabblad onthoudt in sessionStorage welke sessie erbij hoort, zodat twee tabbladen
 * op één laptop twee ploegen kunnen zijn. Zonder opslag speelt het spel door in het geheugen.
 */
const PRE = "ck77.sessie.", TAB = "ck77.tab";
export const geheugen = new Map<string, string>();

function lees(st: () => Storage, k: string) { try { return st().getItem(k); } catch { return null; } }
function schrijf(st: () => Storage, k: string, v: string | null) { try { v === null ? st().removeItem(k) : st().setItem(k, v); } catch { /* alleen geheugen */ } }
const lokaal = () => window.localStorage, tab = () => window.sessionStorage;

function ontleed(tekst: string | null | undefined): Sessie | null {
  if (!tekst) return null;
  try { const s = JSON.parse(tekst) as Sessie; return s?.versie === 1 && typeof s.start === "number" && s.invoer ? { ...s, geopend: s.geopend ?? {}, hints: s.hints ?? {}, wachtTot: s.wachtTot ?? 0 } : null; } catch { return null; }
}

export const sleutel = (id: string) => PRE + id;
export const laad = (id: string) => ontleed(lees(lokaal, PRE + id) ?? geheugen.get(PRE + id));
export function bewaar(s: Sessie) { const t = JSON.stringify(s); geheugen.set(PRE + s.id, t); schrijf(lokaal, PRE + s.id, t); }
export function verwijder(id: string) { geheugen.delete(PRE + id); schrijf(lokaal, PRE + id, null); koppel(null); }
export function koppel(id: string | null) { id ? geheugen.set(TAB, id) : geheugen.delete(TAB); schrijf(tab, TAB, id); }
export function huidige(): Sessie | null { const id = lees(tab, TAB) ?? geheugen.get(TAB); return id ? laad(id) : null; }

/** Onafgemaakte sessies in deze browser, nieuwste eerst. */
export function openSessies(): Sessie[] {
  const sleutels = new Set([...geheugen.keys()].filter((k) => k.startsWith(PRE)));
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(PRE)) sleutels.add(k); } } catch { /* geen opslag */ }
  return [...sleutels].map((k) => laad(k.slice(PRE.length))).filter((s): s is Sessie => !!s && s.eind === null).sort((a, b) => b.start - a.start);
}

export function nieuweCode(): string {
  const tekens = "ABCDEFGHJKLMNPRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => tekens[n % tekens.length]).join("");
}
