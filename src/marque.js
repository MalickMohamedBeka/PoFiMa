// Logo PoFiMa, tracé vectoriel (repère du dessin d'origine, 1024 x 1024)
export const MARINE = "#1E2B3D", CORAIL = "#FD5051", NOM = "PoFiMa";
export const PAGE = "M544 528.7V438.4C465.5 385.4 383.5 350 273 350V678.6C378.6 678.6 467.1 712.7 544 766.8V669.3";
export const CERCLE = { cx: 577.8, cy: 430.1, r: 172.4, de: 173.6, a: 223.7 };
export const point = (t) => [CERCLE.cx + CERCLE.r * Math.cos((t * Math.PI) / 180), CERCLE.cy + CERCLE.r * Math.sin((t * Math.PI) / 180)];
const n = (v) => v.toFixed(1);
export const ARC = `M${point(CERCLE.de).map(n).join(" ")}A${CERCLE.r} ${CERCLE.r} 0 1 0 ${point(CERCLE.a).map(n).join(" ")}`;
export const SIGNATURE = `${NOM} © 2026 Malick MOHAMED BEKA`;
