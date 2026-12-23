// POST /api/article { lien } : renvoie le PDF. Rien n'est conservé.
import { trouverArticle } from "../../src/trouver-article.mjs";
const non = (code, status) => Response.json({ code }, { status, headers: { "cache-control": "no-store" } });
export async function onRequestPost({ request }) {
  // Réservé aux pages de PoFiMa : ce n'est pas un relais ouvert. Les vieux Safari n'envoient que « origin »
  if ((request.headers.get("sec-fetch-site") || "same-origin") !== "same-origin" || request.headers.get("origin") !== new URL(request.url).origin) return non("refuse", 403);
  if (+request.headers.get("content-length") > 4000) return non("lien", 400);
  let lien; try { ({ lien } = await request.json()); } catch { return non("lien", 400); }
  try {
    const a = await trouverArticle(lien);
    return new Response(a.octets, { headers: { "content-type": "application/pdf", "content-disposition": "attachment", "x-nom": encodeURIComponent(a.nom), "cache-control": "no-store", "x-content-type-options": "nosniff", "content-security-policy": "sandbox; default-src 'none'", "cross-origin-resource-policy": "same-origin" } });
  } catch (e) { return non(e.code || "absent", { lien: 400, adresse: 400, lourd: 413 }[e.code] || 404); }
}
