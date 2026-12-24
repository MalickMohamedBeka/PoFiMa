import React, { useEffect, useRef, useState } from "react";
import { lancer } from "./scenes.js";

// Trois pauses, trois ambiances : un café, une respiration, un regard au loin
export const DECORS = [
  { id: "cafe", nom: "Café", fond: "#FFC79E", sombre: "#4A1A2C", but: "Servez-vous à boire et quittez l'écran des yeux." },
  { id: "souffle", nom: "Respirer", fond: "#2C1F6B", sombre: "#1D1145", but: "Suivez la lumière : inspirez quand elle grandit, expirez quand elle rétrécit." },
  { id: "loin", nom: "Au loin", fond: "#8FE3DA", sombre: "#0E3B43", but: "Levez-vous et laissez vos yeux se poser au loin." },
];

const Sujet = ({ children }) => <svg className="sujet" viewBox="0 0 600 600" aria-hidden="true">{children}</svg>;

function Cafe({ avance }) {
  const y = 268 + 186 * Math.min(1, avance), d = (y - 240) / 200 * 16, bouchees = Math.floor(avance * 4);
  return <>
    <div className="fenetre"><i /><i /><i /></div>
    <Sujet>
      <defs>
        <linearGradient id="dc-cafe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B4683C" /><stop offset="1" stopColor="#4B1F1A" /></linearGradient>
        <clipPath id="dc-verre"><path d="M188 240 H412 L396 440 Q392 482 350 482 H250 Q208 482 204 440 Z" /></clipPath>
      </defs>
      <rect x="-3000" y="506" width="6600" height="120" fill="#C9473F" /><rect x="-3000" y="506" width="6600" height="9" fill="#E8705A" />
      <g transform="translate(-26 0)">
        <g transform="translate(440 372)"><path d="M46 64 C10 30 6 -30 26 -78 C54 -40 62 20 46 64Z" fill="#1F7A6D" /><path d="M54 66 C54 20 84 -20 128 -36 C128 14 100 54 54 66Z" fill="#2E9C86" /><path d="M42 66 C36 34 8 8 -26 4 C-20 40 6 62 42 66Z" fill="#15594F" /><path d="M6 60 H92 L82 134 H16 Z" fill="#7A2B52" /><rect x="0" y="56" width="98" height="18" rx="4" fill="#97386A" /></g>
        <g className="vapeur" style={{ opacity: Math.max(0.12, 1 - avance * 1.1) }}>{[250, 300, 350].map((x, i) => <path key={x} style={{ animationDelay: `${-i * 1.3}s` }} d={`M${x} 214 C${x - 26} 186 ${x + 26} 162 ${x} 132 C${x - 24} 106 ${x + 20} 86 ${x + 4} 58`} />)}</g>
        <ellipse cx="300" cy="506" rx="168" ry="20" fill="#7A1F2B" opacity=".35" /><path d="M142 488 H458 C446 508 420 512 300 512 C180 512 154 508 142 488Z" fill="#FFF6EA" /><path d="M142 488 H458" stroke="#F0D5BC" strokeWidth="4" />
        <path d="M404 284 C486 270 494 400 394 404" fill="none" stroke="#FFF6EA" strokeWidth="20" strokeLinecap="round" opacity=".85" />
        <path d="M188 240 H412 L396 440 Q392 482 350 482 H250 Q208 482 204 440 Z" fill="#FFF6EA" opacity=".55" />
        <g clipPath="url(#dc-verre)"><rect x="180" y={y} width="240" height="260" fill="url(#dc-cafe)" /><rect x="180" y={y - 2} width="240" height="24" fill="#FFE3BF" /></g>
        <ellipse cx="300" cy={y} rx={Math.max(0, 110 - d)} ry="9" fill="#FFF0DA" />
        <ellipse cx="300" cy="240" rx="112" ry="10" fill="none" stroke="#fff" strokeWidth="5" /><path d="M214 268 L226 430" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".6" />
        <g transform="translate(88 474)"><mask id="dc-biscuit"><rect x="-60" y="-60" width="120" height="120" fill="#fff" />{[[34, -26], [40, 0], [22, -42], [30, 26]].slice(0, bouchees).map(([a, b]) => <circle key={b} cx={a} cy={b} r="19" fill="#000" />)}</mask><g mask="url(#dc-biscuit)"><circle r="40" fill="#D98B45" /><circle r="40" fill="none" stroke="#B96C2C" strokeWidth="4" />{[[-16, -12], [10, -20], [16, 8], [-8, 14], [-24, 8]].map(([a, b]) => <circle key={a} cx={a} cy={b} r="5.5" fill="#5B2417" />)}</g></g>
      </g>
    </Sujet></>;
}

function Souffle() {
  return <>
    <div className="etoiles-ciel">{[[8, 12], [21, 7], [37, 16], [52, 6], [66, 13], [79, 5], [91, 17], [45, 24], [14, 27]].map(([x, y], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 0.7}s` }} />)}</div>
    <div className="mer"><i /><i /><i /><i /></div>
    <Sujet>
      <defs><linearGradient id="ds-soleil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFE89A" /><stop offset="1" stopColor="#FF6F7D" /></linearGradient><clipPath id="ds-horizon"><rect x="-300" y="-300" width="1200" height="730" /></clipPath></defs>
      <g clipPath="url(#ds-horizon)"><g className="souffle"><circle cx="300" cy="280" r="262" fill="#FFB38A" opacity=".16" /><circle cx="300" cy="280" r="226" fill="#FFB38A" opacity=".24" /><circle cx="300" cy="280" r="186" fill="url(#ds-soleil)" /></g></g>
      <path d="M60 600 C70 556 130 536 300 536 C470 536 530 556 540 600Z" fill="#1D1145" />
      {/* Silhouette volontairement neutre : ni coiffure, ni peau, ni genre */}
      <g className="buste">
        <path d="M240 312 C214 326 194 402 168 498" fill="none" stroke="#8E7BE0" strokeWidth="38" strokeLinecap="round" /><path d="M360 312 C386 326 406 402 432 498" fill="none" stroke="#8E7BE0" strokeWidth="38" strokeLinecap="round" />
        <path d="M230 306 C250 288 276 284 300 284 C324 284 350 288 370 306 C392 332 378 424 382 524 H218 C222 424 208 332 230 306Z" fill="#A694F2" /><path d="M300 322 C298 380 300 440 300 506" stroke="#8E7BE0" strokeWidth="5" strokeLinecap="round" fill="none" />
        <rect x="280" y="244" width="40" height="54" rx="18" fill="#C6BAFA" /><circle cx="300" cy="214" r="52" fill="#DCD4FF" />
      </g>
      <path d="M104 536 C96 494 168 478 300 500 C432 478 504 494 496 536 C490 566 392 566 300 552 C208 566 110 566 104 536Z" fill="#5A45B8" /><path d="M300 502 C250 512 200 530 176 552 M300 502 C350 512 400 530 424 552" stroke="#402F92" strokeWidth="6" fill="none" strokeLinecap="round" />
      <circle cx="168" cy="500" r="17" fill="#DCD4FF" /><circle cx="432" cy="500" r="17" fill="#DCD4FF" />
    </Sujet>
    <p className="consigne" aria-hidden="true"><span>Inspirez</span><span>Expirez</span></p></>;
}

function Loin({ avance }) {
  return <>
    <div className="astre" style={{ transform: `translateY(${avance * 90}%)` }} />
    <div className="nuage n1" /><div className="nuage n2" />
    <svg className="monts" viewBox="0 0 1600 500" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 330 L170 260 L330 320 L560 210 L760 300 L980 90 L1130 210 L1290 60 L1440 190 L1600 110 V500 H0Z" fill="#A5E0D9" /><path d="M980 90 L1040 138 L1000 150 L962 132 L930 138Z M1290 60 L1352 118 L1304 130 L1270 112 L1226 126Z" fill="#F4FFFB" />
      <path d="M0 390 C200 330 380 400 620 340 S1000 250 1240 300 S1500 250 1600 270 V500 H0Z" fill="#78CDC7" />
    </svg>
    <Sujet>
      <g className="oiseaux" fill="none" stroke="#0E3B43" strokeWidth="6" strokeLinecap="round"><path d="M60 120 q16 -18 30 0 q16 -18 30 0" /><path d="M132 74 q12 -14 23 0 q12 -14 23 0" /><path d="M150 150 q10 -12 19 0 q10 -12 19 0" /></g>
      <path d="M-3000 640 V592 C-900 590 -300 560 20 520 C200 496 420 494 620 520 C900 556 1400 580 3600 590 V640Z" fill="#17646A" /><path d="M60 520 l8 -24 l8 22 M108 514 l6 -18 l8 17 M506 508 l8 -26 l8 27 M548 512 l6 -18 l8 20" stroke="#17646A" strokeWidth="6" fill="none" />
      <g className="debout">
        <path d="M272 380 L266 500 M328 380 L334 500" stroke="#23305E" strokeWidth="40" strokeLinecap="round" /><path d="M246 492 h40 v18 h-46 q0 -14 6 -18Z M314 492 h40 q6 4 6 18 h-46Z" fill="#7A2B3C" />
        <path d="M246 262 C222 290 214 340 218 382" fill="none" stroke="#D93F4C" strokeWidth="34" strokeLinecap="round" /><circle cx="218" cy="396" r="15" fill="#B87350" />
        <path d="M240 252 C262 232 338 232 360 252 C378 300 376 366 382 414 H218 C224 366 222 300 240 252Z" fill="#F2555A" /><path d="M300 262 V414" stroke="#D93F4C" strokeWidth="5" />
        <path d="M356 268 C408 268 414 214 352 188" fill="none" stroke="#D93F4C" strokeWidth="32" strokeLinecap="round" /><path d="M356 190 L336 178" stroke="#B87350" strokeWidth="22" strokeLinecap="round" />
        <circle cx="300" cy="184" r="46" fill="#3B1E22" /><path d="M252 176 C252 112 348 112 348 176 Q300 160 252 176Z" fill="#23305E" /><path d="M250 180 Q300 160 350 180" stroke="#36478A" strokeWidth="14" fill="none" strokeLinecap="round" /><circle cx="300" cy="118" r="14" fill="#FFD05E" />
        <path className="echarpe" d="M262 250 C200 236 168 268 112 244 C130 262 128 276 118 288 C172 300 214 276 268 276Z" fill="#FFD05E" /><path d="M256 236 Q300 262 344 236 L346 262 Q300 288 254 262Z" fill="#FFC23A" />
      </g>
      <g transform="translate(424 398)" fill="#23305E"><path className="queue" d="M66 98 C112 104 112 60 92 52" fill="none" stroke="#23305E" strokeWidth="12" strokeLinecap="round" /><path d="M16 112 C10 60 22 34 44 34 C68 34 80 62 74 112Z" /><circle cx="44" cy="24" r="23" /><path d="M23 18 L24 -14 L42 4 L46 4 L64 -14 L65 18Z" /></g>
    </Sujet></>;
}

// La scène réaliste remplace le dessin dès qu'elle est prête. Sans carte graphique ou avec les mouvements réduits, le dessin reste.
export default function Decor({ id, avance }) {
  const toile = useRef(null), ou = useRef(avance), [reel, setReel] = useState(false); ou.current = avance;
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    let stop; try { stop = lancer(toile.current, id, () => ou.current, () => setReel(true), () => setReel(false)); } catch (e) { console.warn(e); }
    return () => stop?.();
  }, []);
  return <div className={`horizon decor-${id} ${reel ? "reel" : ""}`} aria-hidden="true">
    {!reel && (id === "cafe" ? <Cafe avance={avance} /> : id === "souffle" ? <Souffle /> : <Loin avance={avance} />)}
    <canvas ref={toile} />{reel && <div className="voile" />}{reel && id === "souffle" && <p className="consigne"><span>Inspirez</span><span>Expirez</span></p>}</div>;
}
