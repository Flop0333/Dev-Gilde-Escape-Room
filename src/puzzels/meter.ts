/** Schaal van de grote drukmeter: 30 tot 60 over 270 graden, nul graden is recht omhoog. */
export const METER = { hoek: (waarde: number) => -135 + ((waarde - 30) / 30) * 270 };
