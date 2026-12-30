export interface Ploeg { id: string; naam: string; spreuk: string; kleur: string; /** Lijntekening in een vak van 48 bij 48. */ teken: string }

const cirkel = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;
export const PLOEGEN: Ploeg[] = [
  { id: "kernsplijters", naam: "De Kernsplijters", spreuk: "Wij delen alles.", kleur: "#c8412c", teken: `${cirkel(15, 24, 8)}${cirkel(35, 13, 5)}${cirkel(35, 35, 5)}M23 20l6-4M23 28l6 4` },
  { id: "halfwaardetijd", naam: "Halfwaardetijd", spreuk: "Half werk, dubbel zo snel.", kleur: "#b7791f", teken: "M12 6h24M12 42h24M15 6c0 10 18 12 18 18s-18 8-18 18M33 6c0 10-18 12-18 18s18 8 18 18" },
  { id: "kritieke-massa", naam: "Kritieke Massa", spreuk: "Met z'n allen gaat het vanzelf.", kleur: "#7a3b8f", teken: `${cirkel(24, 14, 7)}${cirkel(15, 30, 7)}${cirkel(33, 30, 7)}M24 42v3M8 42l-2 2M40 42l2 2` },
  { id: "kernel-paniek", naam: "Kernel Paniek", spreuk: "Geen paniek. Nou ja.", kleur: "#1f5fa8", teken: "M6 9h36v24H6zM18 41h12M24 33v8M14 17l5 5M19 17l-5 5M29 17l5 5M34 17l-5 5M17 28h14" },
  { id: "koude-herstart", naam: "De Koude Herstart", spreuk: "Al uit en weer aan gezet?", kleur: "#2487a0", teken: "M24 5v17M15 11a16 16 0 1 0 18 0M24 30v8M20.5 32l7 4M27.5 32l-7 4" },
  { id: "tsjerenkov", naam: "Team Tsjerenkov", spreuk: "Sneller dan het licht, onder water.", kleur: "#1746b8", teken: `${cirkel(38, 24, 4)}M31 24H5M30 18L10 8M30 30L10 40M20 24l-9-6M20 24l-9 6` },
  { id: "regelstaven", naam: "De Regelstaven", spreuk: "Rustig aan met die kern.", kleur: "#3f6b3a", teken: "M8 42h32M12 6v22M20 6v30M28 6v16M36 6v26M9 6h30" },
  { id: "nul-becquerel", naam: "Nul Becquerel", spreuk: "Stralen doen wij niet.", kleur: "#4c5560", teken: `${cirkel(24, 24, 18)}M11 37L37 11${cirkel(24, 24, 4)}` },
  { id: "stack-overstroom", naam: "Stack Overstroom", spreuk: "Dit is vast eerder gevraagd.", kleur: "#c2611a", teken: "M8 28v14h32V28M14 36h20M14 30h20M15 23l19 3M18 15l18 6M23 7l15 10" },
  { id: "geigertikkers", naam: "De Geigertikkers", spreuk: "Tik. Tik. Tiktiktik.", kleur: "#8c6d10", teken: "M7 20h26v20H7zM12 20v-8h16v8M12 33a8 8 0 0 1 16 0M20 33l4-6M38 12c4 4 4 12 0 16M42 8c6 7 6 17 0 24" },
];
export const ploegVan = (id: string | undefined) => PLOEGEN.find((p) => p.id === id);
