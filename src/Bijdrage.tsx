import { useState } from "react";
import { link } from "./config";

/** Alleen op het eindscherm: tijdens het spel wordt de kennisbank bewust nergens genoemd. */
export function BijdrageKnop() {
  const url = link("bijdrageUrl"), [melding, zet] = useState(false), klasse = "knop knop--kennis knop--groot", tekst = "Voeg jullie tip toe";
  if (url) return <a className={klasse} href={url} target="_blank" rel="noopener noreferrer">{tekst}</a>;
  return <span className="kennis"><button className={klasse} onClick={() => zet(true)}>{tekst}</button><span className="kennis__melding" role="status">{melding && "Deze link is nog niet ingesteld. Vraag de spelleider."}</span></span>;
}
