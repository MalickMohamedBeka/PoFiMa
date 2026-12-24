// POST /api/article { lien } : renvoie le PDF. L'article n'est jamais conservé.
import { trouverArticle } from "../../src/trouver-article.mjs";
const non = (code, status, plus) => Response.json({ code }, { status, headers: { "cache-control": "no-store", ...plus } });

// Limite par adresse, généreuse : toute une université peut partager la même.
// Le compte vit en mémoire et dans le cache du centre Cloudflare le plus proche ; il s'efface tout seul en dix minutes
const LIMITE = 60, DUREE = 600, comptes = new Map(); let periode = 0;
// En IPv6, un seul abonné reçoit des milliards d'adresses : on compte par réseau (/64)
const reseau = (ip) => {
  if (!ip.includes(":")) return ip;
  const [g, d] = ip.split("::"), a = g ? g.split(":") : [], b = d ? d.split(":") : [];
  return (d === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b]).slice(0, 4).join(":");
};
// Secondes à attendre, ou 0 si la demande passe
async function attente(request, apres) {
  const ip = request.headers.get("cf-connecting-ip"); if (!ip) return 0;
  const t = Date.now() / 1000, p = Math.floor(t / DUREE), reste = Math.ceil((p + 1) * DUREE - t), qui = reseau(ip.toLowerCase());
  if (p !== periode || comptes.size > 5000) { comptes.clear(); periode = p; }
  if (comptes.get(qui) >= LIMITE) return reste;
  let cache, cle, vu = 0;
  try { cache = caches.default; cle = new URL(`/_frequence/${p}/${encodeURIComponent(qui)}`, request.url).href; vu = +(await (await cache.match(cle))?.text()) || 0; } catch {} // sans cache, la mémoire suffit
  const n = Math.max(comptes.get(qui) || 0, vu) + 1; comptes.set(qui, n);
  if (n > LIMITE) return reste;
  try { apres(cache.put(cle, new Response(String(n), { headers: { "cache-control": `max-age=${reste}` } })).catch(() => {})); } catch {}
  return 0;
}
// La taille annoncée peut manquer ou mentir : on compte ce qui arrive vraiment
async function lireCorps(request, max) {
  const r = request.body.getReader(), d = new TextDecoder(); let t = "", n = 0;
  for (;;) {
    const { done, value } = await r.read(); if (done) return t + d.decode();
    if ((n += value.length) > max) { r.cancel().catch(() => {}); throw new Error("trop long"); }
    t += d.decode(value, { stream: true });
  }
}
// Le PDF part bloc par bloc, chaque bloc étant libéré dès qu'il est envoyé
async function envoyer(blocs, sortie) {
  const w = sortie.getWriter();
  try { while (blocs.length) await w.write(blocs.shift()); await w.close(); } catch {} // le lecteur a fermé la page
}
export async function onRequestPost(contexte) {
  const { request } = contexte;
  // Réservé aux pages de PoFiMa : ce n'est pas un relais ouvert. Les vieux Safari n'envoient que « origin »
  if ((request.headers.get("sec-fetch-site") || "same-origin") !== "same-origin" || request.headers.get("origin") !== new URL(request.url).origin) return non("refuse", 403);
  const apres = (p) => contexte.waitUntil(p), secondes = await attente(request, apres);
  if (secondes) return non("trop", 429, { "retry-after": String(secondes) });
  if (+request.headers.get("content-length") > 4000) return non("lien", 400);
  let lien; try { ({ lien } = JSON.parse(await lireCorps(request, 4000))); } catch { return non("lien", 400); }
  try {
    const a = await trouverArticle(lien), { readable, writable } = new TransformStream();
    apres(envoyer(a.blocs, writable));
    return new Response(readable, { headers: { "content-type": "application/pdf", "content-disposition": "attachment", "x-nom": encodeURIComponent(a.nom), "cache-control": "no-store", "x-content-type-options": "nosniff", "content-security-policy": "sandbox; default-src 'none'", "cross-origin-resource-policy": "same-origin" } });
  } catch (e) { return non(e.code || "absent", { lien: 400, adresse: 400, lourd: 413 }[e.code] || 404); }
}
