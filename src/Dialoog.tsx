import { useEffect, useId, useRef, type ReactNode } from "react";

/** Native modale dialoog: focus blijft binnen, Escape sluit, en de focus keert terug naar de opener. */
export function Dialoog({ titel, kop, klasse = "", sluit, children }: { titel: string; kop?: ReactNode; klasse?: string; sluit: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), kopRef = useRef<HTMLHeadingElement>(null), id = useId();
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null, d = ref.current!;
    if (!d.open) d.showModal();
    kopRef.current?.focus();
    return () => { d.close(); if (opener?.isConnected) opener.focus(); };
  }, []);
  return (
    <dialog ref={ref} className={`dialoog ${klasse}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); sluit(); }}>
      <header className="dialoog__kop">
        {kop}
        <h2 id={id} ref={kopRef} tabIndex={-1}>{titel}</h2>
        <button className="knop dialoog__sluit" onClick={sluit}>Sluiten</button>
      </header>
      <div className="dialoog__inhoud">{children}</div>
    </dialog>
  );
}
