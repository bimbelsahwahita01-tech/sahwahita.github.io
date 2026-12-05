// Menyisipkan tag Open Graph (judul, deskripsi, foto sampul) untuk link /berita/ID
// supaya WhatsApp, Facebook, Telegram, dll dapat menampilkan pratinjau berita.
const SUPABASE_URL = "https://mzrblchaoezhrawbmkdk.supabase.co";
const SUPABASE_KEY = "sb_publishable_do1eWtuMBu6t8WmYql4hkg_or2Tmuo1";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export default async (request, context) => {
  const url = new URL(request.url);
  const m = url.pathname.match(/^\/berita\/([^/]+)\/?$/);
  if (!m) return context.next();
  const id = decodeURIComponent(m[1]);

  // ambil halaman utama (index.html)
  const page = await fetch(new URL("/", url.origin));
  let html = await page.text();

  try {
    const api =
      `${SUPABASE_URL}/rest/v1/items?kind=eq.articles&id=eq.${encodeURIComponent(id)}&select=data&limit=1`;
    const r = await fetch(api, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
    const rows = await r.json();
    const a = rows && rows[0] && rows[0].data;
    if (a) {
      const title = esc(a.title || "Berita");
      const plain = String(a.body || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      const desc = esc(plain.length > 160 ? plain.slice(0, 157) + "..." : plain || "Berita SAHWAHITA - BIMBEL - CAT");
      const image = a.image && /^https?:\/\//.test(a.image) ? a.image : "";
      const canonical = `${url.origin}/berita/${encodeURIComponent(id)}`;

      // hapus tag og bawaan, lalu pasang yang khusus berita ini
      html = html.replace(/<meta property="og:[^>]*>\s*/g, "");
      const tags = [
        `<meta property="og:type" content="article">`,
        `<meta property="og:site_name" content="SAHWAHITA - BIMBEL - CAT">`,
        `<meta property="og:title" content="${title}">`,
        `<meta property="og:description" content="${desc}">`,
        `<meta property="og:url" content="${esc(canonical)}">`,
        image ? `<meta property="og:image" content="${esc(image)}">` : "",
        `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
      ].join("\n");
      html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>\n${tags}`);
    }
  } catch (e) {
    // jika gagal, tetap tampilkan halaman biasa
  }

  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
  });
};

// pengaturan rute (menggantikan netlify.toml)
export const config = { path: "/berita/*" };
