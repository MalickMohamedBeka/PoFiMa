// Recherche sans se soucier des accents, des majuscules, des ligatures ni des traits d'union
const plat = (c) => c.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
export const simple = (t) => plat(String(t || "")).replace(/[-\u00ad\u2010-\u2015]/g, "").replace(/\s+/g, " ").trim();
export { plat };
