import { useState } from "react";
import { link, type WorkshopConfig } from "./config";

export function KennisbankKnop({ soort = "kennisbankUrl", tekst = "Open de kennisbank", groot = false }: { soort?: keyof WorkshopConfig; tekst?: string; groot?: boolean }) {
  const url = link(soort), [melding, zet] = useState(false);
  const klasse = `knop knop--kennis ${groot ? "knop--groot" : ""}`;
  if (url) return <a className={klasse} href={url} target="_blank" rel="noopener noreferrer">{tekst}</a>;
  return <span className="kennis">
    <button className={klasse} onClick={() => zet(true)}>{tekst}</button>
    <span className="kennis__melding" role="status">{melding && "Deze link is nog niet ingesteld. Vraag de spelleider."}</span>
  </span>;
}
