export interface WorkshopConfig { kennisbankUrl: string; bijdrageUrl: string }
export type ConfigStatus = "ingesteld" | "ontbreekt" | "ongeldig";

declare global { interface Window { WORKSHOP_CONFIG?: Partial<WorkshopConfig> } }

export function statusVan(url: string | undefined): ConfigStatus {
  const waarde = url?.trim();
  if (!waarde) return "ontbreekt";
  try { return new URL(waarde).protocol === "https:" ? "ingesteld" : "ongeldig"; } catch { return "ongeldig"; }
}

/** Geeft de link alleen terug als die bruikbaar is; anders null. */
export function link(sleutel: keyof WorkshopConfig): string | null {
  const url = window.WORKSHOP_CONFIG?.[sleutel];
  return statusVan(url) === "ingesteld" ? url!.trim() : null;
}
export const configStatus = (sleutel: keyof WorkshopConfig) => statusVan(window.WORKSHOP_CONFIG?.[sleutel]);
