import React, { useEffect, useRef, useState } from "react";

// Visite guidée : éclaire une zone de l'interface et l'explique
export default function Guide({ etapes, fermer }) {
  const [i, setI] = useState(0), [r, setR] = useState(null), carte = useRef(null), e = etapes[i], fini = useRef(false);
  const finir = (v) => { if (fini.current) return; fini.current = true; e.apres?.(); fermer(v); };
  const aller = (n) => { if (n < 0) return; e.apres?.(); if (n >= etapes.length) return finir(true); setI(n); };
  useEffect(() => {
    let mort = false; setR(null);
    const mesurer = () => {
      const c = e.cible && [...document.querySelectorAll(e.cible)].map((x) => x.getBoundingClientRect()).filter((x) => x.width > 2 && x.height > 2);
      if (mort) return; if (!c?.length) return setR((x) => (x ? null : x));
      const l = Math.max(6, Math.min(...c.map((x) => x.left)) - 8), t = Math.max(6, Math.min(...c.map((x) => x.top)) - 8), n = { l, t, w: Math.min(innerWidth - 6, Math.max(...c.map((x) => x.right)) + 8) - l, h: Math.min(innerHeight - 6, Math.max(...c.map((x) => x.bottom)) + 8) - t };
      setR((x) => (x && ["l", "t", "w", "h"].every((k) => Math.abs(x[k] - n[k]) < 1) ? x : n));
    };
    Promise.resolve(e.avant?.()).catch(() => {}).then(mesurer);
    const id = setInterval(mesurer, 160); carte.current?.querySelector(".principal").focus({ preventScroll: true });
    return () => { mort = true; clearInterval(id); };
  }, [i]);
  useEffect(() => {
    const k = (x) => { if (x.key === "Escape") finir(false); else if (x.key === "ArrowRight") aller(i + 1); else if (x.key === "ArrowLeft") aller(i - 1);
      else if (x.key === "Tab") { const b = [...carte.current.querySelectorAll("button")], k = b.indexOf(document.activeElement); b[(k + (x.shiftKey ? -1 : 1) + b.length) % b.length].focus(); } // la page derrière reste hors d'atteinte
      else return; x.preventDefault(); x.stopPropagation(); };
    addEventListener("keydown", k, true); return () => removeEventListener("keydown", k, true);
  });
  // La carte se place du côté où il reste de la place
  const L = Math.min(380, innerWidth - 24), H = carte.current?.offsetHeight || 230; let style = { left: (innerWidth - L) / 2, top: Math.max(12, (innerHeight - H) / 2), width: L };
  if (r) {
    const bx = (x) => Math.max(12, Math.min(innerWidth - L - 12, x)), by = (y) => Math.max(12, Math.min(innerHeight - H - 12, y));
    if (r.t + r.h + H + 28 < innerHeight) style = { ...style, left: bx(r.l + r.w / 2 - L / 2), top: r.t + r.h + 16 };
    else if (r.t - H - 28 > 0) style = { ...style, left: bx(r.l + r.w / 2 - L / 2), top: r.t - H - 16 };
    else if (r.l - L - 28 > 0) style = { ...style, left: r.l - L - 16, top: by(r.t + r.h / 2 - H / 2) };
    else if (r.l + r.w + L + 28 < innerWidth) style = { ...style, left: r.l + r.w + 16, top: by(r.t + r.h / 2 - H / 2) };
    else style = { ...style, top: r.t > innerHeight / 2 ? 12 : innerHeight - H - 12 };
  }
  return (
    <div className="guide" role="dialog" aria-modal="true" aria-label="Visite guidée">
      <div className={`lumiere ${r ? "" : "large"}`} style={r ? { left: r.l, top: r.t, width: r.w, height: r.h } : undefined} />
      <div className="carte-guide" ref={carte} style={style} aria-live="polite">
        <h2>{e.titre}</h2><p>{e.texte}</p>
        <div className="pied-guide"><button className="passer" onClick={() => finir(false)}>{i === 0 ? "Non merci" : "Passer"}</button><span>{i > 0 && `${i} / ${etapes.length - 1}`}</span>
          {i > 0 && <button className="retour" onClick={() => aller(i - 1)}>Retour</button>}<button className="principal" onClick={() => aller(i + 1)}>{i === 0 ? "Faire le tour" : i === etapes.length - 1 ? "Terminer" : "Suivant"}</button></div>
      </div>
    </div>
  );
}
